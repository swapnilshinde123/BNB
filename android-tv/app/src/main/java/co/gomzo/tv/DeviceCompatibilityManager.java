package co.gomzo.tv;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.ActivityManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Point;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.Display;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;

import java.util.List;
import java.util.Locale;

/**
 * What this TV is and what it allows, read at runtime (nothing is hard-coded to a brand, launcher or model).
 * Used by the settings screen, the activation-mode recommendation and the support report.
 */
final class DeviceCompatibilityManager {
    String manufacturer, brand, model, device, board, hardware, firmware, fingerprint, abis, launcher, launcherLabel;
    int api; String release;
    long ramMb, freeStorageMb; boolean lowRam;
    int width, height;
    boolean leanback, googleTv, fireTv;
    boolean dreamsSupported, dreamListed, dreamSelected, dreamEnabled, dreamOnIdle, dreamMenu;
    boolean accessibilityMenu, idleServiceEnabled, backgroundRestricted, canWriteSecure, canWriteTimeout;
    int screenTimeoutMs;
    OemAdapter adapter;

    static DeviceCompatibilityManager read(Context c) {
        DeviceCompatibilityManager d = new DeviceCompatibilityManager();
        PackageManager pm = c.getPackageManager();
        d.manufacturer = Build.MANUFACTURER; d.brand = Build.BRAND; d.model = Build.MODEL; d.device = Build.DEVICE;
        d.board = Build.BOARD; d.hardware = Build.HARDWARE; d.firmware = Build.DISPLAY; d.fingerprint = Build.FINGERPRINT;
        d.api = Build.VERSION.SDK_INT; d.release = Build.VERSION.RELEASE;
        d.abis = Build.VERSION.SDK_INT >= 21 ? TextUtils.join(", ", Build.SUPPORTED_ABIS) : Build.CPU_ABI;

        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        if (am != null) {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi);
            d.ramMb = mi.totalMem / (1024 * 1024);
            d.lowRam = am.isLowRamDevice() || d.ramMb < 1100;
            if (Build.VERSION.SDK_INT >= 28) d.backgroundRestricted = am.isBackgroundRestricted();
        }
        try { StatFs fs = new StatFs(Environment.getDataDirectory().getPath()); d.freeStorageMb = fs.getAvailableBytes() / (1024 * 1024); } catch (Exception ignored) { }
        try {
            Display disp = ((WindowManager) c.getSystemService(Context.WINDOW_SERVICE)).getDefaultDisplay();
            Point p = new Point(); disp.getRealSize(p); d.width = Math.max(p.x, p.y); d.height = Math.min(p.x, p.y);
        } catch (Exception ignored) { }

        d.leanback = pm.hasSystemFeature("android.software.leanback");
        d.googleTv = pm.hasSystemFeature("com.google.android.feature.GOOGLE_EXPERIENCE") && d.leanback && d.api >= 31;
        d.fireTv = pm.hasSystemFeature("amazon.hardware.fire_tv") || (d.manufacturer.equalsIgnoreCase("Amazon") && d.model.startsWith("AFT"));

        ResolveInfo home = pm.resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        if (home != null && home.activityInfo != null) {
            d.launcher = home.activityInfo.packageName;
            // "android" means a chooser: no default launcher picked yet.
            if ("android".equals(d.launcher)) d.launcher = null;
            try { d.launcherLabel = String.valueOf(home.loadLabel(pm)); } catch (Exception ignored) { }
        }

        Screensaver.Report r = Screensaver.check(c);
        d.dreamsSupported = r.dreamsSupported; d.dreamListed = r.listed; d.dreamSelected = r.selected; d.dreamEnabled = r.enabled;
        d.dreamOnIdle = r.onSleep; d.dreamMenu = r.hasMenu; d.screenTimeoutMs = r.timeoutMs;
        d.canWriteSecure = r.canWriteSecure; d.canWriteTimeout = r.canWriteTimeout;

        d.accessibilityMenu = Screensaver.accessibilityIntent(c) != null;
        d.idleServiceEnabled = IdleWatchService.isEnabled(c);
        d.adapter = OemAdapter.detect(c, d);
        return d;
    }

    /** "CVTE STARKOS", "Generic Android TV", … */
    String platform() { return adapter.name(); }

    /** The best way to start the screensaver automatically on this TV, from what it supports. */
    PersistentSettingsManager.Mode recommended(Context c) {
        if (nativeAutomatic(c)) return PersistentSettingsManager.Mode.SYSTEM;
        if (compatibilityPossible()) return PersistentSettingsManager.Mode.IDLE;
        return PersistentSettingsManager.Mode.MANUAL;
    }

    /** Android's own screensaver can be selected here and is expected to start by itself. */
    boolean nativeAutomatic(Context c) {
        return dreamsSupported && dreamListed && (dreamMenu || dreamSelected) && adapter.systemScreensaverStartsByItself() && !PersistentSettingsManager.systemAutoFailed(c);
    }

    /** Idle detection is already allowed, or the host can allow it on the TV itself (no computer needed). */
    boolean compatibilityPossible() { return adapter.idleDetectionAllowed() && (idleServiceEnabled || accessibilityMenu); }

    /** Whether this TV can show Gomzo by itself when idle, root-free and without a computer. */
    boolean automaticSupported(Context c) { return nativeAutomatic(c) || compatibilityPossible(); }

    /** Plain-text report for support and the compatibility screen. */
    String report(Context c) {
        StringBuilder b = new StringBuilder();
        b.append(manufacturer).append(' ').append(model).append(" · ").append(platform()).append('\n');
        b.append("Android ").append(release).append(" (API ").append(api).append(") · ").append(abis).append('\n');
        b.append(ramMb).append(" MB RAM").append(lowRam ? " (low-memory mode)" : "").append(" · ").append(freeStorageMb).append(" MB free · ").append(width).append('×').append(height).append('\n');
        b.append("Firmware: ").append(firmware).append('\n');
        b.append("Launcher: ").append(launcher == null ? "not set" : launcher).append('\n');
        b.append("Screensaver service: ").append(new ComponentName(c, GomzoDream.class).flattenToShortString());
        return b.toString();
    }

    static String lower(String s) { return s == null ? "" : s.toLowerCase(Locale.ROOT); }

    static boolean installed(Context c, String pkg) {
        try { c.getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Exception e) { return false; }
    }

    static boolean anyAccessibility(Context c) {
        AccessibilityManager am = (AccessibilityManager) c.getSystemService(Context.ACCESSIBILITY_SERVICE);
        if (am == null) return false;
        List<AccessibilityServiceInfo> l = am.getInstalledAccessibilityServiceList();
        return l != null && !l.isEmpty();
    }
}
