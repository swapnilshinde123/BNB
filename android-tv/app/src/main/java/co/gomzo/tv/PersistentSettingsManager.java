package co.gomzo.tv;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * The host's Gomzo TV choices (screensaver and welcome screen), saved in the app's own storage so they survive
 * restarts, power cuts and app updates. Welcome-screen activation (power on / wake) and idle screensaver activation
 * are configured independently.
 */
final class PersistentSettingsManager {
    private PersistentSettingsManager() {}

    enum Mode {
        AUTO("Recommended"), SYSTEM("Native"), IDLE("Compatibility"), MANUAL("Standalone");
        final String label;
        Mode(String label) { this.label = label; }
    }

    static final int[] TIMEOUTS = {1, 2, 5, 10, 15, 30};

    private static SharedPreferences p(Context c) { return Native.prefs(c); }

    static boolean enabled(Context c) { return p(c).getBoolean("ss_enabled", true); }
    static void setEnabled(Context c, boolean v) { p(c).edit().putBoolean("ss_enabled", v).commit(); }

    /**
     * Fire TV never lets a third-party app be the screensaver or watch for idle time, so there the welcome screen on
     * power on, on wake and after a restart is the only automatic option: it is on out of the box, no set-up needed.
     * Elsewhere it stays off until the host switches it on. A host's own choice always wins.
     */
    static boolean onByDefault(Context c) {
        try {
            return c.getPackageManager().hasSystemFeature("amazon.hardware.fire_tv")
                || ("Amazon".equalsIgnoreCase(android.os.Build.MANUFACTURER) && android.os.Build.MODEL != null && android.os.Build.MODEL.startsWith("AFT"));
        } catch (Exception e) { return false; }
    }

    static boolean autoStart(Context c) { return p(c).getBoolean("ss_autostart", onByDefault(c)); }
    static void setAutoStart(Context c, boolean v) { p(c).edit().putBoolean("ss_autostart", v).commit(); }

    static Mode mode(Context c) {
        try { return Mode.valueOf(p(c).getString("ss_mode", "AUTO")); } catch (Exception e) { return Mode.AUTO; }
    }
    static void setMode(Context c, Mode m) { p(c).edit().putString("ss_mode", m.name()).commit(); }

    /** The mode actually in use: the host's choice, or the device recommendation when set to Recommended. */
    static Mode effective(Context c, DeviceCompatibilityManager d) {
        if (!enabled(c)) return Mode.MANUAL;
        Mode m = mode(c);
        return m == Mode.AUTO ? d.recommended(c) : m;
    }

    /** App-managed (Compatibility mode) idle time; 2 minutes by default. Native mode follows the TV's own timeout. */
    static int idleMinutes(Context c) { return p(c).getInt("ss_idle_min", 2); }
    static void setIdleMinutes(Context c, int m) { p(c).edit().putInt("ss_idle_min", m).commit(); }

    /** Set when idle detection saw the TV idle past the system timeout without Android starting the screensaver. */
    static boolean systemAutoFailed(Context c) { return p(c).getBoolean("ss_system_failed", false); }
    static void setSystemAutoFailed(Context c, boolean v) { p(c).edit().putBoolean("ss_system_failed", v).commit(); }

    static void markDreamStarted(Context c) { p(c).edit().putLong("ss_dream_at", System.currentTimeMillis()).apply(); }
    static long lastDreamStart(Context c) { return p(c).getLong("ss_dream_at", 0); }

    /** Show the welcome screen when the TV is switched on (cold start). */
    static boolean welcomeOnPowerOn(Context c) { return p(c).getBoolean("wl_power_on", onByDefault(c)); }
    static void setWelcomeOnPowerOn(Context c, boolean v) { p(c).edit().putBoolean("wl_power_on", v).commit(); }

    /** Show the welcome screen when the TV wakes from standby (screen comes back on). */
    static boolean welcomeOnWake(Context c) { return p(c).getBoolean("wl_wake", onByDefault(c)); }
    static void setWelcomeOnWake(Context c, boolean v) { p(c).edit().putBoolean("wl_wake", v).commit(); }

    /** Boot-time actions run once per boot, even if the TV sends both BOOT_COMPLETED and QUICKBOOT_POWERON. */
    static boolean firstTimeThisBoot(Context c, String what) {
        long bootAt = System.currentTimeMillis() - android.os.SystemClock.elapsedRealtime();
        long last = p(c).getLong("boot_" + what, 0);
        if (Math.abs(last - bootAt) < 60000) return false;
        p(c).edit().putLong("boot_" + what, bootAt).commit();
        return true;
    }

    static void restoreDefaults(Context c) {
        p(c).edit().remove("ss_enabled").remove("ss_autostart").remove("ss_mode").remove("ss_idle_min").remove("ss_system_failed")
            .remove("wl_power_on").remove("wl_wake").commit();
    }
}
