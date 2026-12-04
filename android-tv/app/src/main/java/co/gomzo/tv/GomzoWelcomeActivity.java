package co.gomzo.tv;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;

/**
 * The Gomzo screensaver as a full-screen page, for TVs whose firmware never starts screensavers by itself
 * (opened by idle detection) and for "Preview screensaver". Same screen and saved content as GomzoDream.
 * Any remote button closes it and returns to what was on screen. It does not keep the screen awake, so the
 * TV's own standby / energy-saving timer still applies.
 */
public class GomzoWelcomeActivity extends Activity {
    private NativeScreen screen;
    private android.webkit.WebView web;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        View v;
        if (BuildConfig.NATIVE_ONLY || Native.needsNative(this)) v = screen = new NativeScreen(this, true);
        else v = web = Screen.create(this);
        v.setKeepScreenOn(false);   // the TV's own standby timer stays in charge
        setContentView(v);
        hideBars(v);
    }

    private static void hideBars(View v) {
        if (Build.VERSION.SDK_INT >= 19) v.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    // Any key or touch ends the screensaver (the key is not passed on, like Android's own screensaver).
    @Override public boolean dispatchKeyEvent(KeyEvent e) { if (e.getAction() == KeyEvent.ACTION_UP) finish(); return true; }
    @Override public boolean dispatchTouchEvent(MotionEvent e) { if (e.getAction() == MotionEvent.ACTION_UP) finish(); return true; }

    /** True while the welcome screen is on screen, so a second wake / idle event doesn't open it again. */
    static volatile boolean showing;
    @Override protected void onResume() { super.onResume(); showing = true; }
    @Override protected void onPause() { showing = false; super.onPause(); }

    @Override protected void onStop() { super.onStop(); if (!isChangingConfigurations()) finish(); }

    @Override protected void onDestroy() {
        if (screen != null) { screen.destroy(); screen = null; }
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
