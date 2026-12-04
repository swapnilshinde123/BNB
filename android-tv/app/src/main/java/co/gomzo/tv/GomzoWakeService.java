package co.gomzo.tv;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;

/**
 * Welcome screen on TV power-on / wake. Runs only while the host has "Welcome screen on TV power on" or
 * "Welcome screen on TV wake" switched on; otherwise it stops itself.
 *
 * No polling: it registers for the screen-on broadcast (which Android only delivers to running apps) and does
 * nothing until the TV wakes. It never opens over audio/video that is already playing, and on Android 10+ it opens
 * the welcome screen only if the host allowed "Display over other apps".
 */
public class GomzoWakeService extends Service {
    static final String EXTRA_BOOT = "boot";
    private static final String CHANNEL = "gomzo_welcome";
    private static final int NOTE_ID = 7;
    private static final long BOOT_DELAY_MS = 8000, WAKE_DELAY_MS = 1500;
    private final Handler h = new Handler(Looper.getMainLooper());

    /** Starts or stops the service to match the host's settings. Safe to call any time. */
    static void sync(Context c) {
        Intent i = new Intent(c, GomzoWakeService.class);
        Log.i(Native.TAG, "welcome service " + (wanted(c) ? "on" : "off"));
        if (wanted(c)) {
            try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); }
            catch (Exception e) { Log.w(Native.TAG, "wake service not started", e); }
        } else c.stopService(i);
    }

    static boolean wanted(Context c) { return PersistentSettingsManager.welcomeOnWake(c) || PersistentSettingsManager.welcomeOnPowerOn(c); }

    private final BroadcastReceiver screenOn = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (!Intent.ACTION_SCREEN_ON.equals(i.getAction()) || !PersistentSettingsManager.welcomeOnWake(c)) return;
            h.removeCallbacks(showWelcome);
            h.postDelayed(showWelcome, WAKE_DELAY_MS);   // let the TV finish waking (picture, launcher) first
        }
    };
    private boolean registered;

    private final Runnable showWelcome = () -> open("wake");

    @Override public void onCreate() {
        super.onCreate();
        goForeground();
        registerReceiver(screenOn, new IntentFilter(Intent.ACTION_SCREEN_ON));
        registered = true;
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (!wanted(this)) { stopSelf(); return START_NOT_STICKY; }
        boolean boot = intent != null && intent.getBooleanExtra(EXTRA_BOOT, false);
        Log.i(Native.TAG, "welcome service running (boot=" + boot + ")");
        if (boot && PersistentSettingsManager.welcomeOnPowerOn(this) && PersistentSettingsManager.firstTimeThisBoot(this, "welcome")) {
            h.postDelayed(() -> open("power-on"), BOOT_DELAY_MS);   // once per boot, after the launcher has settled
        }
        return START_STICKY;
    }

    private void open(String why) {
        if (GomzoWelcomeActivity.showing) return;
        if (!PermissionManager.canOpenFromBackground(this)) { Log.i(Native.TAG, "welcome (" + why + ") skipped: overlay permission not allowed"); return; }
        AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (am != null && am.isMusicActive()) { Log.i(Native.TAG, "welcome (" + why + ") skipped: media playing"); return; }
        try {
            startActivity(new Intent(this, GomzoWelcomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION));
            Log.i(Native.TAG, "welcome opened (" + why + ")");
        } catch (Exception e) { Log.w(Native.TAG, "welcome not opened", e); }
    }

    private void goForeground() {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Gomzo welcome screen", NotificationManager.IMPORTANCE_MIN);
            ch.setDescription("Shows the guest welcome screen when the TV is switched on or wakes up.");
            ch.setShowBadge(false);
            if (nm != null) nm.createNotificationChannel(ch);
            b = new Notification.Builder(this, CHANNEL);
        } else {
            b = new Notification.Builder(this).setPriority(Notification.PRIORITY_MIN);
        }
        Notification n = b.setSmallIcon(R.drawable.ic_stat_gomzo).setContentTitle("Gomzo TV").setContentText("Welcome screen on TV power-on / wake").setOngoing(true).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(NOTE_ID, n);
    }

    @Override public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (registered) { try { unregisterReceiver(screenOn); } catch (Exception ignored) { } registered = false; }
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
