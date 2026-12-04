package co.gomzo.tv;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

/**
 * Every permission Gomzo TV can use, whether it is granted, and the TV's own screen where the host grants it.
 * Nothing is ever granted silently: these only read status and open the system's permission screens.
 */
final class PermissionManager {
    private PermissionManager() {}

    /** "Display over other apps": lets the welcome screen open after power-on / wake on Android 10 and later. */
    static boolean overlay(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }

    static Intent overlayIntent(Context c) {
        if (Build.VERSION.SDK_INT < 23) return null;
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName()));
        if (c.getPackageManager().resolveActivity(i, 0) != null) return i;
        Intent any = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
        return c.getPackageManager().resolveActivity(any, 0) != null ? any : null;
    }

    /** Android 9 and older let a running service open the welcome screen; Android 10+ needs the overlay permission. */
    static boolean canOpenFromBackground(Context c) { return Build.VERSION.SDK_INT < 29 || overlay(c); }

    /** Idle detection (Compatibility mode). */
    static boolean accessibility(Context c) { return IdleWatchService.isEnabled(c); }
    static Intent accessibilityIntent(Context c) { return Screensaver.accessibilityIntent(c); }

    /** "Modify system settings": only used when the host changes the inactivity timeout. */
    static boolean writeSettings(Context c) { return Screensaver.canWriteTimeout(c); }
    static Intent writeSettingsIntent(Context c) {
        if (Build.VERSION.SDK_INT < 23) return null;
        Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        return c.getPackageManager().resolveActivity(i, 0) != null ? i : null;
    }

    /** Technician-only (ADB); never needed for normal use. */
    static boolean secureSettings(Context c) { return Screensaver.canWriteSecure(c); }
}
