package co.gomzo.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.provider.Settings;

/** Makes Gomzo TV the TV's screensaver: silently when allowed, otherwise by opening the screensaver settings once. */
final class Screensaver {
    private static final String COMPONENT = new ComponentName("co.gomzo.tv", "co.gomzo.tv.GomzoDream").flattenToString();
    private Screensaver() {}

    static boolean isActive(Context c) {
        String v = Settings.Secure.getString(c.getContentResolver(), "screensaver_components");
        return v != null && v.contains("co.gomzo.tv");
    }

    /** Works on any TV where "adb shell pm grant co.gomzo.tv android.permission.WRITE_SECURE_SETTINGS" was run once. */
    static boolean trySetAutomatically(Context c) {
        if (c.checkCallingOrSelfPermission("android.permission.WRITE_SECURE_SETTINGS") != PackageManager.PERMISSION_GRANTED) return false;
        try {
            Settings.Secure.putString(c.getContentResolver(), "screensaver_components", COMPONENT);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_enabled", 1);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_activate_on_sleep", 1);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_activate_on_dock", 1);
            return true;
        } catch (SecurityException e) { return false; }
    }

    /** Called when the app opens. Asks at most once a day, and never again once Gomzo TV is the screensaver. */
    static void ensure(final Activity a) {
        if (isActive(a) || trySetAutomatically(a)) return;
        final SharedPreferences p = a.getSharedPreferences("gomzo", Context.MODE_PRIVATE);
        long last = p.getLong("asked_at", 0);
        if (System.currentTimeMillis() - last < 24L * 3600 * 1000) return;
        p.edit().putLong("asked_at", System.currentTimeMillis()).apply();
        new AlertDialog.Builder(a, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Show the welcome screen when the TV is idle?")
            .setMessage("Choose \"Gomzo TV\" as the screen saver on the next screen. Guests will then see their welcome screen whenever the TV is not in use.")
            .setPositiveButton("Set screensaver", (d, w) -> open(a))
            .setNegativeButton("Later", null)
            .show();
    }

    static void open(Activity a) {
        String[] actions = {Settings.ACTION_DREAM_SETTINGS, "android.settings.SCREENSAVER_SETTINGS", Settings.ACTION_DISPLAY_SETTINGS, Settings.ACTION_SETTINGS};
        for (String action : actions) {
            try { a.startActivity(new Intent(action)); return; } catch (ActivityNotFoundException ignored) { }
        }
    }
}
