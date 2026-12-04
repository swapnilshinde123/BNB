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
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                // No internet at boot: try again every 30 seconds until the page loads.
                if (r.isForMainFrame()) retry.postDelayed(() -> v.loadUrl(URL), 30000);
            }
            @Override public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) { h.cancel(); }
        });
        if (chromeVersion(s.getUserAgentString()) < 87) {
            // Old Android TVs (5.x/6.x) often ship a WebView that is years out of date and cannot run the page.
            web.loadDataWithBaseURL(null, "<html><body style='margin:0;background:#1c2b23;color:#f6f2e9;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center'><div><h1 style='font-size:5vw;margin:0 0 2vh'>Update needed</h1><p style='font-size:2.4vw;color:#b9c4b4;max-width:70vw'>Open the Play Store on this TV, search for <b style='color:#fff'>Android System WebView</b> and press Update. Then open Gomzo TV again.</p></div></body></html>", "text/html", "utf-8", null);
            return web;
        }
        web.loadUrl(URL);
        return web;
    }
}
