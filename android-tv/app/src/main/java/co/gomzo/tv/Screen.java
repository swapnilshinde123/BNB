package co.gomzo.tv;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.net.http.SslError;
import android.os.Handler;
import android.os.Looper;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** One full-screen WebView showing www.gomzo.co/tv, shared by the app and the screensaver. */
final class Screen {
    static final String URL = "https://www.gomzo.co/tv?app=1";
    static final String LITE_URL = "https://www.gomzo.co/tv/lite";
    private Screen() {}

    static int chromeVersion(String ua) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(ua == null ? "" : ua);
        return m.find() ? Integer.parseInt(m.group(1)) : 999;
    }

    @SuppressLint("SetJavaScriptEnabled")
    static WebView create(Context context) {
        final WebView web = new WebView(context);
        web.setBackgroundColor(Color.BLACK);
        web.setKeepScreenOn(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // keeps the TV's pairing token and last screen
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " GomzoTV/1.0");
        final Handler retry = new Handler(Looper.getMainLooper());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                // Stay on the Gomzo TV page; never navigate the TV elsewhere.
                return !"www.gomzo.co".equals(r.getUrl().getHost());
            }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {   // Android 4.4 and older
                return !"www.gomzo.co".equals(android.net.Uri.parse(url).getHost());
            }
            @SuppressWarnings("deprecation")
            @Override public void onReceivedError(WebView v, int code, String description, String url) {   // Android 4.4 and older
                retry.postDelayed(() -> v.loadUrl(LITE_URL), 30000);
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                // No internet at boot: try again every 30 seconds until the page loads.
                if (r.isForMainFrame()) retry.postDelayed(() -> v.loadUrl(chromeVersion(v.getSettings().getUserAgentString()) < 87 ? LITE_URL : URL), 30000);
            }
            @Override public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) { h.cancel(); }
        });
        android.webkit.CookieManager.getInstance().setAcceptCookie(true);
        if (android.os.Build.VERSION.SDK_INT < 21 || chromeVersion(s.getUserAgentString()) < 87) {
            // Basic AOSP TVs and old WebViews can't run the full page: use the no-JavaScript version.
            web.loadUrl(LITE_URL);
            return web;
        }
        web.loadUrl(URL);
        return web;
    }
}
