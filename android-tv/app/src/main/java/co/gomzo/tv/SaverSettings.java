package co.gomzo.tv;

import android.content.Context;
import android.content.SharedPreferences;

/** The host's screensaver choices, saved in the app's own storage so they survive restarts and power cuts. */
final class SaverSettings {
    private SaverSettings() {}

    enum Mode {
        AUTO("Recommended"), SYSTEM("System screensaver"), IDLE("Idle detection"), MANUAL("Manual only");
        final String label;
        Mode(String label) { this.label = label; }
    }

    static final int[] TIMEOUTS = {1, 2, 5, 10, 15, 30};

    private static SharedPreferences p(Context c) { return Native.prefs(c); }

    static boolean enabled(Context c) { return p(c).getBoolean("ss_enabled", true); }
    static void setEnabled(Context c, boolean v) { p(c).edit().putBoolean("ss_enabled", v).commit(); }

    static boolean autoStart(Context c) { return p(c).getBoolean("ss_autostart", false); }
    static void setAutoStart(Context c, boolean v) { p(c).edit().putBoolean("ss_autostart", v).commit(); }

    static Mode mode(Context c) {
        try { return Mode.valueOf(p(c).getString("ss_mode", "AUTO")); } catch (Exception e) { return Mode.AUTO; }
    }
    static void setMode(Context c, Mode m) { p(c).edit().putString("ss_mode", m.name()).commit(); }

    /** The mode actually in use: the host's choice, or the device recommendation when set to Recommended. */
    static Mode effective(Context c, DeviceInfo d) {
        if (!enabled(c)) return Mode.MANUAL;
        Mode m = mode(c);
        return m == Mode.AUTO ? d.recommended(c) : m;
    }

    static int idleMinutes(Context c) { return p(c).getInt("ss_idle_min", 10); }
    static void setIdleMinutes(Context c, int m) { p(c).edit().putInt("ss_idle_min", m).commit(); }

    /** Set when idle detection saw the TV idle past the system timeout without Android starting the screensaver. */
    static boolean systemAutoFailed(Context c) { return p(c).getBoolean("ss_system_failed", false); }
    static void setSystemAutoFailed(Context c, boolean v) { p(c).edit().putBoolean("ss_system_failed", v).commit(); }

    static void markDreamStarted(Context c) { p(c).edit().putLong("ss_dream_at", System.currentTimeMillis()).apply(); }
    static long lastDreamStart(Context c) { return p(c).getLong("ss_dream_at", 0); }

    static void restoreDefaults(Context c) {
        p(c).edit().remove("ss_enabled").remove("ss_autostart").remove("ss_mode").remove("ss_idle_min").remove("ss_system_failed").commit();
    }
}
