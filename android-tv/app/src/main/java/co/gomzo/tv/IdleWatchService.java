package co.gomzo.tv;

import android.accessibilityservice.AccessibilityService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Mode C, "Idle detection": for TVs whose firmware never starts a screensaver by itself.
 *
 * Runs only after the host switches it on in Accessibility settings (or authorises it once over ADB).
 * What it uses, and nothing more:
 *  - THAT a remote button was pressed (to reset the idle timer). The key itself is never stored, logged or consumed.
 *  - WHICH app is on screen (package name of the window that came to the front). It cannot read screen content.
 * It opens Gomzo TV's screensaver only when the TV is on, sits on its home screen (the launcher, looked up live) for
 * the chosen time, and no audio/video is playing, so it never covers a film, a stream, a game or an HDMI input.
 */
public class IdleWatchService extends AccessibilityService {
    private static final long CHECK_MS = 15000;
    private final Handler h = new Handler(Looper.getMainLooper());
    private long lastInput = SystemClock.elapsedRealtime();
    private String foreground = "";
    private DeviceCompatibilityManager info;
    private long infoAt;

    static boolean isEnabled(Context c) {
        try {
            if (Settings.Secure.getInt(c.getContentResolver(), Settings.Secure.ACCESSIBILITY_ENABLED, 0) != 1) return false;
            String list = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (list == null) return false;
            ComponentName me = new ComponentName(c, IdleWatchService.class);
            for (String s : list.split(":")) {
                ComponentName cn = ComponentName.unflattenFromString(s);
                if (me.equals(cn)) return true;
            }
        } catch (Exception ignored) { }
        return false;
    }

    /** The exact component to authorise, e.g. co.gomzo.tv.aosp/co.gomzo.tv.IdleWatchService */
    static String component(Context c) { return new ComponentName(c, IdleWatchService.class).flattenToString(); }

    @Override protected void onServiceConnected() {
        lastInput = SystemClock.elapsedRealtime();
        Native.prefs(this).registerOnSharedPreferenceChangeListener(settingsChanged);
        schedule();
    }

    /** The idle timer only runs while the screensaver is enabled; switching it off stops all of Gomzo's background work. */
    private void schedule() {
        h.removeCallbacks(check);
        if (PersistentSettingsManager.enabled(this) && PersistentSettingsManager.mode(this) != PersistentSettingsManager.Mode.MANUAL) h.postDelayed(check, CHECK_MS);
    }

    private final android.content.SharedPreferences.OnSharedPreferenceChangeListener settingsChanged = (sp, key) -> {
        if ("ss_enabled".equals(key) || "ss_mode".equals(key)) schedule();
    };

    /** Timing only: remember that something was pressed, let the key through unchanged. */
    @Override protected boolean onKeyEvent(KeyEvent event) {
        lastInput = SystemClock.elapsedRealtime();
        return false;
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || e.getPackageName() == null) return;
        String pkg = e.getPackageName().toString();
        if (pkg.equals("com.android.systemui")) return;   // volume bar, notifications: not a new app
        if (!pkg.equals(foreground)) { foreground = pkg; lastInput = SystemClock.elapsedRealtime(); }
    }

    @Override public void onInterrupt() { }

    @Override public boolean onUnbind(Intent intent) {
        h.removeCallbacksAndMessages(null);
        Native.prefs(this).unregisterOnSharedPreferenceChangeListener(settingsChanged);
        return super.onUnbind(intent);
    }

    private final Runnable check = new Runnable() {
        @Override public void run() {
            try { tick(); } catch (Throwable t) { Log.w(Native.TAG, "idle check", t); }
            schedule();
        }
    };

    private void tick() {
        long now = SystemClock.elapsedRealtime();
        if (info == null || now - infoAt > 10 * 60 * 1000) { info = DeviceCompatibilityManager.read(this); infoAt = now; }
        String launcher = launcher();
        boolean onHome = launcher != null && launcher.equals(foreground);
        if (!onHome) return;   // a film, stream, game, HDMI input or any other app: never interrupt
        long idle = now - lastInput;
        if (!screenOn() || mediaPlaying()) return;

        PersistentSettingsManager.Mode mode = PersistentSettingsManager.effective(this, info);
        // Recommended mode starts with Android's own screensaver; if the TV stays idle well past the system timeout and
        // Android never started it, this firmware doesn't start screensavers by itself, so switch to idle detection.
        if (mode == PersistentSettingsManager.Mode.SYSTEM && PersistentSettingsManager.mode(this) == PersistentSettingsManager.Mode.AUTO) {
            int sys = Screensaver.idleTimeout(this);
            boolean dreamSinceIdle = PersistentSettingsManager.lastDreamStart(this) > System.currentTimeMillis() - idle;
            if (sys > 0 && sys <= 60 * 60 * 1000 && idle > sys + 120000 && !dreamSinceIdle) {
                PersistentSettingsManager.setSystemAutoFailed(this, true);
                infoAt = 0;
                Log.i(Native.TAG, "system screensaver did not start by itself; using idle detection");
            }
            return;
        }
        if (mode != PersistentSettingsManager.Mode.IDLE) return;
        if (idle < PersistentSettingsManager.idleMinutes(this) * 60000L) return;
        if (GomzoWelcomeActivity.showing) return;
        lastInput = now;   // one launch per idle period; the next key press or app change starts a new one
        Intent i = new Intent(this, GomzoWelcomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        startActivity(i);
    }

    /** Current default home app, looked up live (the host may change launchers). */
    private String launcher() {
        ResolveInfo r = getPackageManager().resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        if (r == null || r.activityInfo == null || "android".equals(r.activityInfo.packageName)) return null;
        return r.activityInfo.packageName;
    }

    private boolean screenOn() {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        return pm == null || (android.os.Build.VERSION.SDK_INT >= 20 ? pm.isInteractive() : pm.isScreenOn());
    }

    private boolean mediaPlaying() {
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        return am != null && am.isMusicActive();
    }
}
