package co.gomzo.tv;

import android.service.dreams.DreamService;
import android.webkit.WebView;

/** Screensaver: when the TV is idle, show the guest welcome screen instead of the default screensaver. */
public class GomzoDream extends DreamService {
    private WebView web;

    @Override public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(false);   // any remote key press wakes the TV as usual
        setFullscreen(true);
        setScreenBright(true);
        web = Screen.create(this);
        setContentView(web);
    }

    @Override public void onDetachedFromWindow() {
        if (web != null) { web.destroy(); web = null; }
        super.onDetachedFromWindow();
    }
}
