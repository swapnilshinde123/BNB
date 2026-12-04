package co.gomzo.tv;

import android.service.dreams.DreamService;
import android.view.View;
import android.webkit.WebView;

/**
 * The system screensaver. Android starts it by itself when the TV has been idle for the screen timeout, even when
 * Gomzo TV's own screen is closed or the TV has just restarted: it reads the paired TV, the last welcome screen and
 * the saved photo from the app's storage (no MainActivity needed) and refreshes from the internet when it can.
 * Not interactive, so any remote button ends it and returns to what the TV was showing.
 */
public class GomzoDream extends DreamService {
    private WebView web;
    private NativeScreen nativeScreen;

    @Override public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(false);   // any remote key press wakes the TV as usual
        setFullscreen(true);
        setScreenBright(true);
        PersistentSettingsManager.markDreamStarted(this);   // lets idle detection tell whether Android starts screensavers by itself
        View v;
        if (BuildConfig.NATIVE_ONLY || Native.needsNative(this)) v = nativeScreen = new NativeScreen(this, true);
        else v = web = Screen.create(this);
        setContentView(v);
    }

    @Override public void onDetachedFromWindow() {
        if (web != null) { web.destroy(); web = null; }
        if (nativeScreen != null) { nativeScreen.destroy(); nativeScreen = null; }
        super.onDetachedFromWindow();
    }
}
