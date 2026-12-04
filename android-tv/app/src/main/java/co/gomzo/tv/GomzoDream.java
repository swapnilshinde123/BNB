package co.gomzo.tv;

import android.service.dreams.DreamService;
import android.view.View;
import android.webkit.WebView;

/** Screensaver: when the TV is idle, show the guest welcome screen instead of the default screensaver. */
public class GomzoDream extends DreamService {
    private WebView web;
    private NativeScreen nativeScreen;

    @Override public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(false);   // any remote key press wakes the TV as usual
        setFullscreen(true);
        setScreenBright(true);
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
