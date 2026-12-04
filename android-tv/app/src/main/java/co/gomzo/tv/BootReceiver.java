package co.gomzo.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** At power-on: re-applies the screensaver selection where permitted; only on TVs without screensaver support does it open Gomzo TV once. */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String a = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !"android.intent.action.QUICKBOOT_POWERON".equals(a)) return;
        // Once Gomzo TV is the system screensaver, Android shows it whenever the TV is idle, so the app is not opened:
        // an always-open app would keep the screen awake and the screensaver could never start.
        if (Screensaver.trySetAutomatically(context) || Screensaver.isActive(context)) return;
        // Firmware without screensaver support: open the welcome screen once at power-on instead (Android 9 allows this).
        try {
            Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(open);
        } catch (Exception ignored) { }
    }
}
