package co.gomzo.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import android.webkit.WebSettings;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Talks to the Gomzo TV API directly (no WebView): pairing, the welcome-screen data, and an offline cache. */
final class Native {
    static final String BASE = "https://www.gomzo.co";
    static final String TAG = "GomzoTV";
    private static final String PREFS = "gomzo_native";
    private Native() {}

    /**
     * True when the TV has no usable Android System WebView: missing, disabled, or too old (Chrome < 87) to run the page.
     * Checked without creating a WebView, so it costs no memory on 512 MB TVs.
     */
    static boolean needsNative(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (p.getBoolean("force_native", false)) return true;
        try {
            if (Build.VERSION.SDK_INT >= 26 && android.webkit.WebView.getCurrentWebViewPackage() == null) return true;
            String ua = WebSettings.getDefaultUserAgent(c);
            return Screen.chromeVersion(ua) < 87;
        } catch (Throwable noWebView) {
            Log.w(TAG, "WebView unavailable, using native screen: " + noWebView);
            return true;
        }
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    /** Small blocking HTTP helper; always called off the UI thread. */
    static JSONObject http(String method, String path, String bearer) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(BASE + path).openConnection();
        try {
            con.setRequestMethod(method);
            con.setConnectTimeout(10000);
            con.setReadTimeout(15000);
            con.setUseCaches(false);
            con.setRequestProperty("Accept", "application/json");
            con.setRequestProperty("User-Agent", "GomzoTV-Native/" + BuildConfig.VERSION_NAME + " (Android " + Build.VERSION.RELEASE + "; " + Build.MODEL + ")");
            if (bearer != null) con.setRequestProperty("Authorization", "Bearer " + bearer);
            if ("POST".equals(method)) { con.setDoOutput(true); OutputStream o = con.getOutputStream(); o.write(new byte[0]); o.close(); }
            int code = con.getResponseCode();
            InputStream in = code >= 400 ? con.getErrorStream() : con.getInputStream();
            String body = in == null ? "{}" : read(in);
            JSONObject json = body.trim().startsWith("{") ? new JSONObject(body) : new JSONObject();
            json.put("_status", code);
            return json;
        } finally { con.disconnect(); }
    }

    static byte[] bytes(String url, int max) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(url.startsWith("http") ? url : BASE + url).openConnection();
        try {
            con.setConnectTimeout(10000);
            con.setReadTimeout(20000);
            con.setRequestProperty("User-Agent", "GomzoTV-Native/" + BuildConfig.VERSION_NAME);
            if (con.getResponseCode() != 200) return null;
            InputStream in = con.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n, total = 0;
            while ((n = in.read(buf)) > 0) { total += n; if (total > max) return null; out.write(buf, 0, n); }
            in.close();
            return out.toByteArray();
        } finally { con.disconnect(); }
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString("UTF-8");
    }
}
