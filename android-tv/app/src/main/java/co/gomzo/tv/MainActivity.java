package co.gomzo.tv;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;

/**
 * Shows the guest welcome screen full screen.
 * - AOSP build (BuildConfig.NATIVE_ONLY): always the native screen; WebView is never touched.
 * - Standard build: the web screen in a WebView when the TV has a modern one, otherwise the same native screen.
 */
public class MainActivity extends Activity {
    private WebView web;
    private NativeScreen nativeScreen;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (getIntent().getBooleanExtra("force_native", false)) Native.prefs(this).edit().putBoolean("force_native", true).apply();
        // Demo mode (sample guest, no internet needed) is saved, so the screensaver shows it too: --ez demo true / false.
        GomzoWakeService.sync(this);   // welcome-on-wake service follows the saved settings (also after an update)
        if (getIntent().hasExtra("demo")) Native.prefs(this).edit().putBoolean("demo", getIntent().getBooleanExtra("demo", false))
            .putString("demo_layout", getIntent().getStringExtra("demo_layout")).putString("demo_theme", getIntent().getStringExtra("demo_theme")).commit();
        if (BuildConfig.NATIVE_ONLY || Native.needsNative(this)) {
            nativeScreen = new NativeScreen(this, false);
            setContentView(nativeScreen);
        } else {
            web = Screen.create(this);
            setContentView(web);
        }
        immersive();
        getWindow().getDecorView().postDelayed(() -> { if (!isFinishing()) Screensaver.ensure(this); }, 4000);
    }

    /** Remote MENU / SETTINGS opens the screensaver setup (the native screen handles it itself). */
    @Override public boolean onKeyUp(int code, android.view.KeyEvent e) {
        if (web != null && (code == android.view.KeyEvent.KEYCODE_MENU || code == android.view.KeyEvent.KEYCODE_SETTINGS)) { ScreensaverSetupActivity.open(this); return true; }
        return super.onKeyUp(code, e);
    }

    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) immersive(); }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 19) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override protected void onResume() { super.onResume(); if (web != null) { web.onResume(); web.reload(); } if (nativeScreen != null) nativeScreen.wake(); }
    @Override protected void onPause() {
        if (web != null) { web.onPause(); if (Build.VERSION.SDK_INT >= 21) android.webkit.CookieManager.getInstance().flush(); }
        super.onPause();
    }
    @Override protected void onDestroy() { if (web != null) web.destroy(); if (nativeScreen != null) nativeScreen.destroy(); super.onDestroy(); }

    /** 512 MB TVs: let go of the photo if Android asks for memory back; it is reloaded on the next refresh. */
    @Override public void onTrimMemory(int level) { super.onTrimMemory(level); if (web != null && level >= TRIM_MEMORY_RUNNING_LOW) web.freeMemory(); }
}
