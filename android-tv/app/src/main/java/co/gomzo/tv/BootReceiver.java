package co.gomzo.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * At power-on: re-applies the saved screensaver choice where the TV allows it, and opens Gomzo TV only if the host
 * switched on "Auto start on boot". Idle detection needs nothing here: Android restarts enabled accessibility
 * services by itself after a restart.
 */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !"android.intent.action.QUICKBOOT_POWERON".equals(a)) return;
        if (SaverSettings.enabled(context) && SaverSettings.mode(context) != SaverSettings.Mode.IDLE) Screensaver.trySetAutomatically(context);
        if (!SaverSettings.autoStart(context)) return;
        try {
            context.startActivity(new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) { }
    }
}
