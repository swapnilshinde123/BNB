package co.gomzo.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/**
 * After a restart, a power cut, or an app update. Everything Gomzo TV needs is already saved in its own storage, and
 * Android itself keeps the selected screensaver and restarts an allowed idle-detection service, so this only:
 *  - starts the welcome-screen service if the host switched on "Welcome screen on TV power on / wake" (it opens the
 *    welcome screen once per boot, a few seconds after start-up), and
 *  - opens Gomzo TV once if "Auto start on boot" is on (and the welcome screen isn't already opening).
 * Both are off by default; each runs at most once per boot even if the TV sends several boot broadcasts.
 */
public class GomzoBootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        boolean boot = Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.QUICKBOOT_POWERON".equals(a);
        if (!boot && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        Log.i(Native.TAG, "start-up event " + a + ": welcome power-on=" + PersistentSettingsManager.welcomeOnPowerOn(context)
            + " wake=" + PersistentSettingsManager.welcomeOnWake(context) + " auto-start=" + PersistentSettingsManager.autoStart(context));
        try {
            if (GomzoWakeService.wanted(context)) {
                Intent s = new Intent(context, GomzoWakeService.class).putExtra(GomzoWakeService.EXTRA_BOOT, boot);
                if (android.os.Build.VERSION.SDK_INT >= 26) context.startForegroundService(s); else context.startService(s);
            }
            if (boot && PersistentSettingsManager.autoStart(context) && !PersistentSettingsManager.welcomeOnPowerOn(context)
                && PersistentSettingsManager.firstTimeThisBoot(context, "app") && PermissionManager.canOpenFromBackground(context)) {
                context.startActivity(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        } catch (Exception e) { Log.w(Native.TAG, "boot", e); }   // never crash at start-up
    }
}
