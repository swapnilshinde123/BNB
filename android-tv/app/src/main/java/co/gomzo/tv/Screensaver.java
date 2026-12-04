package co.gomzo.tv;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.res.Resources;
import android.os.Build;
import android.provider.Settings;

import java.util.ArrayList;
import java.util.List;

/**
 * Gomzo TV as the TV's system screensaver (Android DreamService, see GomzoDream).
 *
 * Android decides when a screensaver runs: when the TV has been idle for the screen timeout, it starts the selected
 * DreamService, even if Gomzo TV's own screen is closed. This class only reads and (where the TV allows it) writes
 * the standard screensaver settings. It never starts activities in the background and never draws over other apps.
 *
 * Ways the screensaver gets selected, all standard Android:
 * 1. the host picks "Gomzo TV" in the TV's own screensaver menu (ACTION_DREAM_SETTINGS), opened from the app;
 * 2. silently, if WRITE_SECURE_SETTINGS was granted once over ADB (or by the TV maker);
 * 3. the ADB "settings put" commands shown in the app, for firmware without a screensaver menu.
 */
final class Screensaver {
    private Screensaver() {}

    static final int IDLE_MS = 10 * 60 * 1000;

    static ComponentName component(Context c) { return new ComponentName(c, GomzoDream.class); }

    static boolean isActive(Context c) {
        String v = Settings.Secure.getString(c.getContentResolver(), "screensaver_components");
        return v != null && v.contains(c.getPackageName() + "/");
    }

    static boolean canWriteSecure(Context c) {
        return c.checkCallingOrSelfPermission("android.permission.WRITE_SECURE_SETTINGS") == PackageManager.PERMISSION_GRANTED;
    }

    /** Can this app change the screen timeout? (granted by the host in "Modify system settings", or via ADB) */
    static boolean canWriteTimeout(Context c) {
        if (canWriteSecure(c)) return true;
        if (Build.VERSION.SDK_INT >= 23) return Settings.System.canWrite(c);
        return c.checkCallingOrSelfPermission("android.permission.WRITE_SETTINGS") == PackageManager.PERMISSION_GRANTED;
    }

    /** Selects Gomzo TV as the screensaver and turns screensavers on. Only works where the TV has granted the permission. */
    static boolean trySetAutomatically(Context c) {
        if (!canWriteSecure(c)) return false;
        try {
            Settings.Secure.putString(c.getContentResolver(), "screensaver_components", component(c).flattenToString());
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_enabled", 1);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_activate_on_sleep", 1);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_activate_on_dock", 1);
            return true;
        } catch (SecurityException e) { return false; }
    }

    static int idleTimeout(Context c) {
        try { return Settings.System.getInt(c.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT); } catch (Exception e) { return -1; }
    }

    /** "Never" (or hours) means the TV never goes idle, so no screensaver could ever start: use 10 minutes then. */
    static void ensureIdleTimeout(Context c) {
        int now = idleTimeout(c);
        if (now > 0 && now <= 60 * 60 * 1000) return;
        setIdleTimeout(c, IDLE_MS);
    }

    static boolean setIdleTimeout(Context c, int ms) {
        try { return Settings.System.putInt(c.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT, ms); } catch (Exception e) { return false; }
    }

    /** First time the app opens (and not yet set up): show the screensaver settings once. Never changes anything itself. */
    static void ensure(Activity a) {
        SharedPreferences p = Native.prefs(a);
        if (p.getBoolean("setup_shown", false) || isActive(a) || IdleWatchService.isEnabled(a)) return;
        p.edit().putBoolean("setup_shown", true).apply();
        a.startActivity(new Intent(a, ScreensaverSetupActivity.class));
    }

    /** The TV's own screensaver picker, if this firmware has one. */
    static Intent settingsIntent(Context c) {
        return findSettingsScreen(c, new String[]{Settings.ACTION_DREAM_SETTINGS, "android.settings.SCREENSAVER_SETTINGS", "com.android.tv.settings.DAYDREAM_SETTINGS"},
            new String[]{"daydream", "screensaver", "dreamsettings", "dreamactivity"});
    }

    /** The TV's Accessibility screen (where the host allows idle detection), if this firmware has one. */
    static Intent accessibilityIntent(Context c) {
        return findSettingsScreen(c, new String[]{Settings.ACTION_ACCESSIBILITY_SETTINGS}, new String[]{"accessibilitysettings", "accessibilityactivity", "accessibility"});
    }

    /**
     * A screen of the TV's own Settings app: the standard shortcut if it exists, otherwise an exported Settings
     * screen whose name matches (Android TV Settings and many makers' copies of it have no shortcut).
     */
    static Intent findSettingsScreen(Context c, String[] actions, String[] names) {
        PackageManager pm = c.getPackageManager();
        for (String action : actions) {
            Intent i = new Intent(action);
            if (pm.resolveActivity(i, 0) != null) return i;
        }
        List<String> settingsApps = new ArrayList<>();
        settingsApps.add("com.android.tv.settings");
        settingsApps.add("com.android.settings");
        for (ResolveInfo ri : pm.queryIntentActivities(new Intent(Settings.ACTION_SETTINGS), 0)) if (ri.activityInfo != null && !settingsApps.contains(ri.activityInfo.packageName)) settingsApps.add(ri.activityInfo.packageName);
        for (String pkg : settingsApps) {
            try {
                android.content.pm.ActivityInfo[] acts = pm.getPackageInfo(pkg, PackageManager.GET_ACTIVITIES).activities;
                if (acts == null) continue;
                android.content.pm.ActivityInfo best = null;
                for (android.content.pm.ActivityInfo ai : acts) {
                    if (!ai.exported || !ai.enabled || ai.permission != null) continue;
                    String n = ai.name.toLowerCase(java.util.Locale.ROOT);
                    for (String k : names) if (n.contains(k)) { if (best == null || n.length() < best.name.length()) best = ai; break; }
                }
                if (best != null) return new Intent().setClassName(best.packageName, best.name);
            } catch (Exception ignored) { }
        }
        return null;
    }

    /** Starts the selected screensaver now, the same way the "Start now" item in Android's own menu does. */
    static boolean startNow(Activity a) {
        try {
            a.startActivity(new Intent(Intent.ACTION_MAIN).setClassName("com.android.systemui", "com.android.systemui.Somnambulator"));
            return true;
        } catch (Exception e) { return false; }
    }

    /** What this TV's firmware allows, for the setup screen and for support. */
    static final class Report {
        boolean dreamsSupported, dreamsEnabledByDefault, listed, selected, enabled, onSleep, hasMenu, canWriteSecure, canWriteTimeout;
        int timeoutMs, sleepAfterMs;
        String current, defaultDream;
        final List<String> others = new ArrayList<>();

        /** True when nothing in the firmware stops Gomzo TV from being the system screensaver. */
        boolean ready() { return dreamsSupported && listed && selected && enabled && onSleep && timeoutMs > 0 && timeoutMs <= 60 * 60 * 1000; }
    }

    static Report check(Context c) {
        Report r = new Report();
        r.dreamsSupported = systemBool("config_dreamsSupported", true);
        r.dreamsEnabledByDefault = systemBool("config_dreamsEnabledByDefault", true);
        r.defaultDream = systemString("config_dreamsDefaultComponent");
        PackageManager pm = c.getPackageManager();
        List<ResolveInfo> dreams = pm.queryIntentServices(new Intent("android.service.dreams.DreamService"), PackageManager.GET_META_DATA);
        for (ResolveInfo ri : dreams) {
            if (ri.serviceInfo == null) continue;
            if (c.getPackageName().equals(ri.serviceInfo.packageName)) r.listed = true;
            else r.others.add(ri.serviceInfo.packageName + "/" + ri.serviceInfo.name);
        }
        r.current = Settings.Secure.getString(c.getContentResolver(), "screensaver_components");
        r.selected = isActive(c);
        r.enabled = Settings.Secure.getInt(c.getContentResolver(), "screensaver_enabled", r.dreamsEnabledByDefault ? 1 : 0) == 1;
        r.onSleep = Settings.Secure.getInt(c.getContentResolver(), "screensaver_activate_on_sleep", systemBool("config_dreamsActivatedOnSleepByDefault", true) ? 1 : 0) == 1;
        r.timeoutMs = idleTimeout(c);
        r.sleepAfterMs = Settings.Secure.getInt(c.getContentResolver(), "sleep_timeout", -1);
        r.hasMenu = settingsIntent(c) != null;
        r.canWriteSecure = canWriteSecure(c);
        r.canWriteTimeout = canWriteTimeout(c);
        return r;
    }

    /** The exact ADB commands for this build (package and service names filled in). */
    static String adbCommands(Context c) {
        String pkg = c.getPackageName(), svc = component(c).flattenToShortString();
        return "adb connect <TV-IP-address>:5555\n"
            + "adb shell pm grant " + pkg + " android.permission.WRITE_SECURE_SETTINGS\n"
            + "adb shell settings put secure screensaver_components " + svc + "\n"
            + "adb shell settings put secure screensaver_enabled 1\n"
            + "adb shell settings put secure screensaver_activate_on_sleep 1\n"
            + "adb shell settings put system screen_off_timeout 600000\n"
            + "adb shell settings get secure screensaver_components";
    }

    private static boolean systemBool(String name, boolean fallback) {
        try { int id = Resources.getSystem().getIdentifier(name, "bool", "android"); return id == 0 ? fallback : Resources.getSystem().getBoolean(id); } catch (Exception e) { return fallback; }
    }

    private static String systemString(String name) {
        try { int id = Resources.getSystem().getIdentifier(name, "string", "android"); return id == 0 ? "" : Resources.getSystem().getString(id); } catch (Exception e) { return ""; }
    }
}
