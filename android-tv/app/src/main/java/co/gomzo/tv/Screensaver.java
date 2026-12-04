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

/**
 * Makes Gomzo TV the TV's screensaver as soon as the app is installed and opened:
 * 1. silently, if the app holds WRITE_SECURE_SETTINGS (granted once by adb, or by the TV maker);
 * 2. silently on rooted TVs (common on basic AOSP TVs), by granting that permission to itself with su;
 * 3. otherwise by opening the TV's screensaver settings once, where the host picks "Gomzo TV".
 * It also makes sure the TV actually goes idle: a screen timeout of "Never" would stop any screensaver from starting.
 */
final class Screensaver {
    private Screensaver() {}

    static boolean isActive(Context c) {
        String v = Settings.Secure.getString(c.getContentResolver(), "screensaver_components");
        return v != null && v.contains(c.getPackageName() + "/");
    }

    /** Works on any TV where "adb shell pm grant co.gomzo.tv android.permission.WRITE_SECURE_SETTINGS" was run once. */
    static boolean trySetAutomatically(Context c) {
        if (c.checkCallingOrSelfPermission("android.permission.WRITE_SECURE_SETTINGS") != PackageManager.PERMISSION_GRANTED) return false;
        try {
            Settings.Secure.putString(c.getContentResolver(), "screensaver_components", new ComponentName(c, GomzoDream.class).flattenToString());
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_enabled", 1);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_activate_on_sleep", 1);
            Settings.Secure.putInt(c.getContentResolver(), "screensaver_activate_on_dock", 1);
            ensureIdleTimeout(c);
            return true;
        } catch (SecurityException e) { return false; }
    }

    static final int IDLE_MS = 10 * 60 * 1000;

    /** If the TV never goes idle ("Never" or hours), start the screensaver after 10 minutes instead. Shorter timeouts are left alone. */
    static void ensureIdleTimeout(Context c) {
        try {
            int now = Settings.System.getInt(c.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT, IDLE_MS);
            if (now > 0 && now <= 60 * 60 * 1000) return;
            Settings.System.putInt(c.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT, IDLE_MS);
        } catch (Exception ignored) { }
    }

    /** Rooted TVs: grant WRITE_SECURE_SETTINGS to ourselves, then set the screensaver. Tried once, off the main thread. */
    static boolean tryRoot(Context c) {
        SharedPreferences p = c.getSharedPreferences("gomzo", Context.MODE_PRIVATE);
        if (p.getBoolean("root_tried", false)) return false;
        p.edit().putBoolean("root_tried", true).apply();
        String pkg = c.getPackageName();
        for (String su : new String[]{"/system/xbin/su", "/system/bin/su", "/sbin/su", "/su/bin/su", "su"}) {
            if (su.startsWith("/") && !new java.io.File(su).exists()) continue;
            try {
                Process pr = Runtime.getRuntime().exec(new String[]{su, "-c", "pm grant " + pkg + " android.permission.WRITE_SECURE_SETTINGS; "
                    + "settings put secure screensaver_components " + pkg + "/co.gomzo.tv.GomzoDream; settings put secure screensaver_enabled 1; "
                    + "settings put secure screensaver_activate_on_sleep 1"});
                long until = System.currentTimeMillis() + 15000;
                while (System.currentTimeMillis() < until) { try { pr.exitValue(); break; } catch (IllegalThreadStateException e) { Thread.sleep(200); } }
                pr.destroy();
                if (trySetAutomatically(c) || isActive(c)) { ensureIdleTimeout(c); return true; }
            } catch (Exception ignored) { }
        }
        return false;
    }

    /** Called when the app opens. Sets the screensaver silently when it can; otherwise asks at most once a day until it is set. */
    static void ensure(final Activity a) {
        if (isActive(a)) { trySetAutomatically(a); return; }
        if (trySetAutomatically(a)) return;
        new Thread(new Runnable() { @Override public void run() {
            if (tryRoot(a.getApplicationContext())) return;
            a.runOnUiThread(new Runnable() { @Override public void run() { if (!a.isFinishing()) ask(a); } });
        } }, "gomzo-screensaver").start();
    }

    private static void ask(final Activity a) {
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

    static void open(final Activity a) {
        for (String action : new String[]{Settings.ACTION_DREAM_SETTINGS, "android.settings.SCREENSAVER_SETTINGS", "com.android.tv.settings.DAYDREAM_SETTINGS"}) {
            try { a.startActivity(new Intent(action)); return; } catch (ActivityNotFoundException ignored) { }
        }
        // Some basic TVs have no screensaver menu at all. Say so plainly and keep the app on screen instead.
        new AlertDialog.Builder(a, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("This TV has no screensaver menu")
            .setMessage("Leave Gomzo TV open: it keeps the welcome screen on, and it opens by itself whenever the TV is switched on.")
            .setPositiveButton("OK", null)
            .setNeutralButton("Display settings", (d, w) -> { try { a.startActivity(new Intent(Settings.ACTION_DISPLAY_SETTINGS)); } catch (ActivityNotFoundException ignored) { } })
            .show();
    }
}
