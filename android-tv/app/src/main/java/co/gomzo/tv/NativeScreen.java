package co.gomzo.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.ShapeDrawable;
import android.graphics.drawable.shapes.RectShape;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.EnumMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The Gomzo TV welcome screen drawn with plain Android views (no WebView, no Google services).
 * Same flow as www.gomzo.co/tv: show a pairing code, then the guest's welcome screen, refreshed every minute,
 * with the last screen cached so the TV never goes black when the internet drops.
 *
 * Built for 512 MB TVs: one background thread, one photo decoded at reduced size in RGB_565, no animations.
 */
final class NativeScreen extends FrameLayout {
    private static final int W = 1920, H = 1080, REFRESH_MS = 60000, POLL_MS = 3000;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final SharedPreferences prefs;
    private final boolean dream;
    private View canvas;
    private String pollToken, photoUrl;
    private Bitmap photoBitmap;
    private boolean destroyed, offline, demo;
    private JSONObject current;
    private Typeface regular, semibold, bold;

    NativeScreen(Context c, boolean dream) {
        super(c);
        this.dream = dream;
        prefs = Native.prefs(c);
        setBackgroundColor(Color.BLACK);
        setKeepScreenOn(true);
        lowRam = lowMemory(c);
        if (dream) ui.postDelayed(shiftTask, 60000);
        loadFonts(c);
        // Everything below comes from this app's own storage, so the screensaver starts the same way after a
        // restart or a power cut, without MainActivity having run and without internet.
        if (prefs.getBoolean("demo", false)) { showDemo(); return; }
        String cached = prefs.getString("screen", null);
        if (token() != null && cached != null) {
            try { showScreen(new JSONObject(cached)); } catch (Exception e) { Log.w(Native.TAG, "bad cache", e); }
            io.execute(this::loadSavedPhoto);
        }
        if (token() != null) refresh(); else startPairing();
    }

    // ---------- saved photo (survives restarts and power cuts) ----------
    private java.io.File photoFile() { return new java.io.File(getContext().getFilesDir(), "screen-photo.bin"); }

    /** Decodes the saved photo from disk; called off the UI thread. */
    private void loadSavedPhoto() {
        String url = prefs.getString("photo_url", null);
        java.io.File f = photoFile();
        if (url == null || !f.isFile() || url.equals(photoUrl)) return;
        try {
            byte[] data = new byte[(int) Math.min(f.length(), 6 * 1024 * 1024)];
            java.io.DataInputStream in = new java.io.DataInputStream(new java.io.FileInputStream(f));
            try { in.readFully(data); } finally { in.close(); }
            showPhoto(data, url);
        } catch (Exception e) { Log.w(Native.TAG, "saved photo unreadable", e); }
    }

    /** Writes the photo next to the screen data; a temp file + rename means a power cut never leaves half a photo. */
    private void savePhoto(byte[] data, String url) {
        try {
            java.io.File tmp = new java.io.File(getContext().getFilesDir(), "screen-photo.tmp");
            java.io.FileOutputStream out = new java.io.FileOutputStream(tmp);
            try { out.write(data); out.getFD().sync(); } finally { out.close(); }
            if (tmp.renameTo(photoFile())) prefs.edit().putString("photo_url", url).commit();
        } catch (Exception e) { Log.w(Native.TAG, "photo not saved", e); }
    }

    // ---------- lifecycle ----------
    void destroy() {
        destroyed = true;
        ui.removeCallbacksAndMessages(null);
        io.shutdownNow();
        if (photoBitmap != null) { photoBitmap.recycle(); photoBitmap = null; }
    }

    private String token() { return prefs.getString("device_token", null); }

    private void openSetup() {
        if (dream) return;
        try { getContext().startActivity(new android.content.Intent(getContext(), ScreensaverSetupActivity.class)); } catch (Exception e) { Log.w(Native.TAG, "setup", e); }
    }

    /** Canvas size in design pixels: 1920x1080 on a 16:9 TV, wider or taller on other screens so there are no black bars. */
    private int cw = W, ch = H;

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        super.onSizeChanged(w, h, ow, oh);
        if (w <= 0 || h <= 0) return;
        float s = Math.min(w / (float) W, h / (float) H);
        int nw = Math.round(Math.min(w / s, H * 2.4f)), nh = Math.round(Math.min(h / s, W * 0.75f));
        if (nw == cw && nh == ch) return;
        cw = nw; ch = nh;
        if (canvas != null) post(new Runnable() { @Override public void run() { if (canvas != null) { canvas.setLayoutParams(new LayoutParams(cw, ch)); requestLayout(); } } });
    }

    /** Scales the design canvas to any TV resolution (720p, 1080p, 4K) and shape, centred, without stretching. */
    @Override protected void onLayout(boolean changed, int l, int t, int r, int b) {
        super.onLayout(changed, l, t, r, b);
        if (canvas == null) return;
        float s = Math.min((r - l) / (float) W, (b - t) / (float) H);
        canvas.setPivotX(0); canvas.setPivotY(0);
        canvas.setScaleX(s); canvas.setScaleY(s);
        canvas.setTranslationX(((r - l) - cw * s) / 2f + shiftX);
        canvas.setTranslationY(((b - t) - ch * s) / 2f + shiftY);
    }

    // Screensaver only: move the picture a few pixels every minute so nothing stays in one place (OLED / burn-in care).
    private int shiftX, shiftY, shiftStep;
    private static final int[][] SHIFT = {{0, 0}, {4, 2}, {6, -3}, {2, -6}, {-4, -4}, {-6, 2}, {-2, 5}};
    private final Runnable shiftTask = new Runnable() { @Override public void run() {
        if (destroyed) return;
        shiftStep = (shiftStep + 1) % SHIFT.length; shiftX = SHIFT[shiftStep][0]; shiftY = SHIFT[shiftStep][1];
        requestLayout();
        ui.postDelayed(this, 60000);
    } };

    private void setCanvas(View v) {
        removeAllViews();
        canvas = v;
        addView(v, new LayoutParams(cw, ch));
        requestLayout();
    }

    // ---------- remote control ----------
    /** OK on the welcome screen refreshes it; Back is left to the activity (exits) or the screensaver (wakes). */
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (!dream && e.getAction() == KeyEvent.ACTION_UP && (e.getKeyCode() == KeyEvent.KEYCODE_MENU || e.getKeyCode() == KeyEvent.KEYCODE_SETTINGS)) { openSetup(); return true; }
        if (!dream && e.getAction() == KeyEvent.ACTION_UP && (e.getKeyCode() == KeyEvent.KEYCODE_DPAD_CENTER || e.getKeyCode() == KeyEvent.KEYCODE_ENTER)
                && token() != null && findFocus() == null) { refresh(); return true; }
        return super.dispatchKeyEvent(e);
    }

    // ---------- pairing ----------
    private void startPairing() {
        showPairing(null, "Getting a code…");
        io.execute(() -> {
            try {
                JSONObject r = Native.http("POST", "/api/tv/pair", null);
                if (r.optInt("_status") != 200) throw new Exception(r.optString("error", "Could not get a code"));
                pollToken = r.getString("pollToken");
                String code = r.getString("code");
                Log.i(Native.TAG, "pairing code " + code);
                ui.post(() -> { if (!destroyed) { showPairing(code, "Waiting for the host… the code refreshes automatically."); ui.postDelayed(this::poll, POLL_MS); } });
            } catch (Exception e) {
                Log.w(Native.TAG, "pair failed", e);
                ui.post(() -> { if (!destroyed) { showPairing(null, "No internet connection. Trying again…"); ui.postDelayed(this::startPairing, 15000); } });
            }
        });
    }

    private void poll() {
        if (destroyed || pollToken == null) return;
        io.execute(() -> {
            try {
                JSONObject r = Native.http("GET", "/api/tv/pair/status", pollToken);
                String status = r.optString("status");
                if ("paired".equals(status)) {
                    prefs.edit().putString("device_token", r.getString("deviceToken")).commit();
                    ui.post(this::refresh);
                } else if ("expired".equals(status)) ui.post(this::startPairing);
                else ui.postDelayed(this::poll, POLL_MS);
            } catch (Exception e) { ui.postDelayed(this::poll, POLL_MS * 3); }
        });
    }

    private void showPairing(String code, String status) {
        if (demo) return;
        View v = LayoutInflater.from(getContext()).inflate(R.layout.native_pair, this, false);
        int accent = 0xFFE98A62, text = 0xFFF6F2E9;
        GradientDrawable logoBg = new GradientDrawable(); logoBg.setColor(0xFFF6F2E9); logoBg.setCornerRadius(18);
        v.findViewById(R.id.pair_logo).setBackground(logoBg);
        TextView title = v.findViewById(R.id.pair_title); title.setTypeface(bold);
        TextView hint = v.findViewById(R.id.pair_hint); hint.setTypeface(regular);
        SpannableStringBuilder h = new SpannableStringBuilder("Open admin.gomzo.co → TV screen → Connect a TV and enter:");
        for (String bit : new String[]{"admin.gomzo.co", "TV screen", "Connect a TV"}) { int i = h.toString().indexOf(bit); h.setSpan(new ForegroundColorSpan(Color.WHITE), i, i + bit.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); }
        hint.setText(h);
        LinearLayout row = v.findViewById(R.id.pair_code);
        String chars = code == null ? "······" : code;
        for (int i = 0; i < chars.length(); i++) {
            TextView ch = new TextView(getContext());
            ch.setText(String.valueOf(chars.charAt(i)));
            ch.setTextColor(text); ch.setTextSize(TypedValue.COMPLEX_UNIT_PX, 110); ch.setGravity(Gravity.CENTER);
            ch.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            GradientDrawable box = new GradientDrawable(); box.setColor(0x12FFFFFF); box.setCornerRadius(20); box.setStroke(2, 0x73E98A62);
            ch.setBackground(box);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(130, 160); lp.leftMargin = lp.rightMargin = 11;
            row.addView(ch, lp);
        }
        TextView st = v.findViewById(R.id.pair_status); st.setText(status); st.setTypeface(regular);
        TextView retry = v.findViewById(R.id.pair_retry);
        retry.setTypeface(semibold);
        retry.setVisibility(dream ? GONE : VISIBLE);
        styleButton(retry, accent);
        retry.setOnClickListener(x -> { ui.removeCallbacksAndMessages(null); pollToken = null; startPairing(); });
        TextView ss = v.findViewById(R.id.pair_screensaver);
        ss.setTypeface(semibold);
        ss.setVisibility(dream ? GONE : VISIBLE);
        styleButton(ss, accent);
        ss.setText(Screensaver.isActive(getContext()) ? "Screensaver settings" : "Set as screensaver");
        ss.setOnClickListener(x -> openSetup());
        setCanvas(v);
        if (!dream) retry.requestFocus();
    }

    /** Clear focus ring for the TV remote: filled accent when focused, outline otherwise. */
    private static void styleButton(final TextView b, final int accent) {
        final GradientDrawable bg = new GradientDrawable(); bg.setCornerRadius(16);
        View.OnFocusChangeListener f = (v, has) -> {
            bg.setColor(has ? accent : 0x14FFFFFF);
            bg.setStroke(3, has ? Color.WHITE : 0x40FFFFFF);
            b.setTextColor(has ? 0xFF16223A : 0xFFF6F2E9);
            b.setScaleX(has ? 1.06f : 1f); b.setScaleY(has ? 1.06f : 1f);
        };
        b.setOnFocusChangeListener(f);
        f.onFocusChange(b, b.hasFocus());
        b.setBackground(bg);
    }

    // ---------- welcome screen ----------
    private void refresh() {
        if (demo) return;
        ui.removeCallbacks(refreshTask);
        lastAttempt = android.os.SystemClock.elapsedRealtime();
        ui.removeCallbacks(watchdog);
        ui.postDelayed(watchdog, WATCHDOG_MS);
        final String t = token();
        if (t == null) { startPairing(); return; }
        io.execute(() -> {
            try {
                JSONObject r = Native.http("GET", "/api/tv/screen", t);
                int status = r.optInt("_status");
                if (status == 401) {   // the host removed this TV
                    prefs.edit().remove("device_token").remove("screen").apply();
                    ui.post(this::startPairing);
                    return;
                }
                if (status != 200) throw new Exception("HTTP " + status);
                r.remove("_status");
                prefs.edit().putString("screen", r.toString()).commit();
                loadPhoto(r);
                ui.post(() -> { if (!destroyed) { offline = false; showScreen(r); } });
            } catch (Throwable e) {
                Log.w(Native.TAG, "refresh failed", e);
                ui.post(() -> { if (!destroyed) { offline = true; View dot = canvas == null ? null : canvas.findViewById(R.id.offline_dot); if (dot != null) dot.setVisibility(VISIBLE); else if (current == null) showPairing(null, "No internet connection. Showing the welcome screen as soon as it is back."); } });
            }
            ui.postDelayed(refreshTask, REFRESH_MS);
        });
    }
    private final Runnable refreshTask = this::refresh;

    // ---------- staying up to date ----------
    // The screen refreshes every minute. On a 512 MB TV the app can be paused, the TV can sleep or lose Wi-Fi,
    // so it also refreshes straight away when it comes back, and a watchdog restarts the loop if it ever stalls.
    private static final int WATCHDOG_MS = 5 * 60 * 1000;
    private long lastAttempt;
    private final Runnable watchdog = () -> {
        if (destroyed) return;
        if (android.os.SystemClock.elapsedRealtime() - lastAttempt > 2 * REFRESH_MS) wake();
        else { ui.removeCallbacks(this.watchdog); ui.postDelayed(this.watchdog, WATCHDOG_MS); }
    };

    /** Refresh now (app resumed, TV woke up, internet came back). Ignored if a refresh ran in the last 10 seconds. */
    void wake() {
        if (destroyed || demo || token() == null) return;
        if (android.os.SystemClock.elapsedRealtime() - lastAttempt < 10000) return;
        refresh();
    }

    private final android.content.BroadcastReceiver wakeReceiver = new android.content.BroadcastReceiver() {
        @Override public void onReceive(Context c, android.content.Intent i) {
            if (android.net.ConnectivityManager.CONNECTIVITY_ACTION.equals(i.getAction()) && i.getBooleanExtra(android.net.ConnectivityManager.EXTRA_NO_CONNECTIVITY, false)) return;
            ui.postDelayed(NativeScreen.this::wake, 3000);
        }
    };

    @Override protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        android.content.IntentFilter f = new android.content.IntentFilter();
        f.addAction(android.net.ConnectivityManager.CONNECTIVITY_ACTION);
        f.addAction(android.content.Intent.ACTION_SCREEN_ON);
        f.addAction(android.content.Intent.ACTION_USER_PRESENT);
        try { getContext().registerReceiver(wakeReceiver, f); } catch (Exception ignored) { }
    }

    @Override protected void onDetachedFromWindow() {
        try { getContext().unregisterReceiver(wakeReceiver); } catch (Exception ignored) { }
        super.onDetachedFromWindow();
    }

    /** Downloads and decodes the first photo once (it rarely changes), sized for a 540px strip, in RGB_565 to halve memory. */
    private void loadPhoto(JSONObject s) {
        JSONArray photos = s.optJSONObject("property") == null ? null : s.optJSONObject("property").optJSONArray("photoUrls");
        String url = photos != null && photos.length() > 0 ? photos.optString(0) : null;
        if (url == null || url.equals(photoUrl)) return;
        if (url.equals(prefs.getString("photo_url", null)) && photoFile().isFile()) { loadSavedPhoto(); return; }
        try {
            byte[] data = Native.bytes(url, 6 * 1024 * 1024);
            if (data == null) return;
            savePhoto(data, url);
            showPhoto(data, url);
        } catch (Exception e) { Log.w(Native.TAG, "photo failed", e); }
    }

    /** Decodes the photo at the size it is drawn at, in RGB_565 only on low-memory TVs (512 MB). */
    private void showPhoto(byte[] data, final String url) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, o);
            int sample = 1;
            // Never decode below the size the photo is drawn at on a 1080p TV, or it looks blurry: Full photo fills the screen,
            // Mirror ~845px wide, Showcase a 540px-wide strip the full 1080px tall (centre-cropped, so its height decides).
            int tw = "photo".equals(photoLayout) ? (lowRam ? 1280 : 1920) : "mirror".equals(photoLayout) ? 845 : 540, th = "photo".equals(photoLayout) ? (lowRam ? 720 : 1080) : 1080;
            while (o.outHeight / (sample * 2) >= th && o.outWidth / (sample * 2) >= tw) sample *= 2;
            BitmapFactory.Options d = new BitmapFactory.Options();
            d.inSampleSize = sample;
            // Full colour unless the TV is short of memory (RGB_565 shows banding in skies and walls).
            d.inPreferredConfig = lowRam ? Bitmap.Config.RGB_565 : Bitmap.Config.ARGB_8888;
            final Bitmap bmp = BitmapFactory.decodeByteArray(data, 0, data.length, d);
            if (bmp == null) return;
            ui.post(() -> {
                if (destroyed) { bmp.recycle(); return; }
                Bitmap old = photoBitmap;
                photoBitmap = bmp; photoUrl = url;
                ImageView iv = canvas == null ? null : canvas.findViewById(R.id.photo);
                if (iv != null) iv.setImageBitmap(bmp);
                if (old != null) old.recycle();
            });
        } catch (OutOfMemoryError oom) {
            Log.w(Native.TAG, "photo skipped (low memory)");
        } catch (Exception e) { Log.w(Native.TAG, "photo failed", e); }
    }

    private String photoLayout = "showcase";
    private boolean lowRam;

    /** 512 MB-class TVs get smaller photos; bigger TVs get sharper ones. */
    private static boolean lowMemory(Context c) {
        android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) return true;
        android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo(); am.getMemoryInfo(mi);
        return am.isLowRamDevice() || mi.totalMem < 1100L * 1024 * 1024;
    }

    private void showScreen(JSONObject s) {
        current = s;
        JSONObject pp = s.optJSONObject("property");
        String l = pp == null ? "showcase" : pp.optString("layout", "showcase");
        String need = "photo".equals(l) || "mirror".equals(l) ? l : "showcase";
        // A template that needs a sharper photo decodes the saved one again at the right size.
        if (!need.equals(photoLayout)) { photoLayout = need; if (photoUrl != null) { photoUrl = null; io.execute(this::loadSavedPhoto); } }
        try { bind(s); } catch (Exception e) { Log.e(Native.TAG, "render failed", e); }
    }

    private void bind(JSONObject s) throws Exception {
        JSONObject p = s.getJSONObject("property");
        // Every template the host picks: Showcase from XML, the others drawn by AltLayouts.
        String layout = p.optString("layout", "showcase");
        if (AltLayouts.handles(layout)) { setCanvas(decorate(new AltLayouts(getContext(), s, photoBitmap, regular, semibold, bold).build(layout), color(s.optJSONObject("theme"), "accent", 0xFFF3C06B))); return; }
        View v = LayoutInflater.from(getContext()).inflate(R.layout.native_showcase, this, false);
        JSONObject th = s.optJSONObject("theme");
        int bg = color(th, "bg", 0xFF0B1730), panel = color(th, "panel", 0xFF13244A), text = color(th, "text", 0xFFF4F6FB),
            muted = color(th, "muted", 0xFFA9B7D3), accent = color(th, "accent", 0xFFF3C06B);
        int line = mix(bg, text, 0.16f), glass = mix(bg, text, 0.06f);

        v.setBackground(new GradientDrawable(GradientDrawable.Orientation.TR_BL, new int[]{mix(bg, panel, 0.85f), bg, bg}));
        ImageView photo = v.findViewById(R.id.photo);
        if (photoBitmap != null) photo.setImageBitmap(photoBitmap); else photo.setBackgroundColor(panel);
        // Photo fades into the background from 40% of its width, like the web screen.
        ShapeDrawable fade = new ShapeDrawable(new RectShape());
        fade.setShaderFactory(new ShapeDrawable.ShaderFactory() {
            @Override public Shader resize(int w, int h) {
                return new LinearGradient(0, 0, w, 0, new int[]{Color.TRANSPARENT, Color.TRANSPARENT, (bg & 0x00FFFFFF) | 0x73000000, bg}, new float[]{0f, 0.4f, 0.68f, 1f}, Shader.TileMode.CLAMP);
            }
        });
        v.findViewById(R.id.photo_fade).setBackground(fade);

        String type = p.optString("type"), tag = p.optString("tag"), name = p.optString("name");
        text(v, R.id.name, name, text, bold);
        String sub = (type + (type.length() > 0 && tag.length() > 0 ? " · " : "") + tag).toUpperCase(Locale.ENGLISH);
        TextView subtitle = text(v, R.id.subtitle, sub, text, regular); subtitle.setVisibility(sub.length() > 0 ? VISIBLE : GONE);
        text(v, R.id.address, p.optString("address").toUpperCase(Locale.ENGLISH), accent, regular);

        JSONObject stay = s.optJSONObject("stay");
        String guestFull = stay == null ? "" : stay.optString("guestName", "");
        if ("null".equals(guestFull)) guestFull = "";
        String guest = guestFull.trim().split(" ")[0];
        SpannableStringBuilder w = new SpannableStringBuilder();
        if (stay != null) { w.append(guest.length() > 0 ? "Welcome, " : "Welcome"); int a = w.length(); w.append(guest.length() > 0 ? guest + "!" : "!"); w.setSpan(new ForegroundColorSpan(accent), a, w.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); }
        else { w.append("Welcome to "); int a = w.length(); w.append(name); w.setSpan(new ForegroundColorSpan(accent), a, w.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); }
        TextView welcome = v.findViewById(R.id.welcome); welcome.setText(w); welcome.setTextColor(text); welcome.setTypeface(bold);
        // Same rule as the web screen: short greetings stay big, a long home name still fits on one line.
        welcome.setTextSize(TypedValue.COMPLEX_UNIT_PX, Math.round(Math.max(58f, Math.min(86f, 1480f / Math.max(10, w.length())))));

        String hostName = p.optString("hostName"), wa = p.optString("hostWhatsapp");
        if (hostName.length() == 0) hostName = "your host";
        boolean checkoutDay = stay != null && stay.optBoolean("isCheckoutDay");
        String tagline = p.optString("tagline");
        String msg = checkoutDay ? "We hope you loved your stay. Check-out is at " + to12(p.optString("checkOutTime")) + " today."
            : tagline.length() > 0 ? tagline : "Make yourself at home. If you need anything, message " + hostName + (wa.length() > 0 ? " on WhatsApp." : " on Gomzo.");
        text(v, R.id.message, msg, text, regular).setAlpha(0.92f);

        View stayBox = v.findViewById(R.id.stay);
        if (stay != null) {
            stayBox.setBackground(card(glass, line, 28));
            for (int id : new int[]{R.id.stay_label, R.id.stay_nights, R.id.checkout_label}) style(v, id, muted, regular);
            String in = stay.optString("checkIn"), out = stay.optString("checkOut");
            text(v, R.id.stay_dates, day(in) + " → " + day(out), text, semibold);
            int n = nights(in, out);
            text(v, R.id.stay_nights, (n + (n == 1 ? " NIGHT" : " NIGHTS")), muted, regular);
            text(v, R.id.checkout_label, checkoutDay ? "CHECKOUT TODAY" : "CHECKOUT", muted, regular);
            text(v, R.id.checkout_value, day(out) + ", " + to12(p.optString("checkOutTime")), text, semibold);
        } else stayBox.setVisibility(GONE);
        JSONObject next = s.optJSONObject("nextStay");
        TextView nextView = text(v, R.id.next_stay, next != null ? "NEXT GUEST ARRIVES " + day(next.optString("checkIn")).toUpperCase(Locale.ENGLISH) : "", muted, regular);
        nextView.setVisibility(stay == null && next != null ? VISIBLE : GONE);

        // Amenities, or checkout steps on checkout day.
        LinearLayout am = v.findViewById(R.id.amenities);
        JSONArray steps = p.optJSONArray("checkoutSteps");
        if (checkoutDay && steps != null && steps.length() > 0) {
            am.setVisibility(GONE);
            text(v, R.id.steps_title, "BEFORE YOU LEAVE", accent, semibold);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < Math.min(5, steps.length()); i++) sb.append(i > 0 ? "     " : "").append(i + 1).append(". ").append(steps.optString(i));
            text(v, R.id.steps, sb.toString(), text, regular);
        } else {
            v.findViewById(R.id.steps_title).setVisibility(GONE);
            v.findViewById(R.id.steps).setVisibility(GONE);
            JSONArray a = p.optJSONArray("amenities");
            for (int i = 0; a != null && i < Math.min(5, a.length()); i++) am.addView(amenity(a.optString(i), text, muted, accent, panel), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }

        // One row of rule chips: house rules first, then guests and quiet hours.
        LinearLayout rules = v.findViewById(R.id.rules);
        JSONArray hr = p.optJSONArray("houseRules");
        java.util.List<String> list = new java.util.ArrayList<>();
        int maxGuests = p.optInt("maxGuests", 0);
        String quiet = p.optString("quietHours");
        java.util.List<String> fit = new java.util.ArrayList<>();
        for (int i = 0; hr != null && i < hr.length(); i++) if (hr.optString(i).length() <= 30) fit.add(hr.optString(i));
        for (int i = 0; i < Math.min(2, fit.size()); i++) list.add(fit.get(i));
        if (maxGuests > 0) list.add("Max " + maxGuests + " guests");
        if (quiet.length() > 0) list.add("Quiet " + quiet);
        for (int i = 2; i < Math.min(6, fit.size()); i++) list.add(fit.get(i));
        for (String r : list) rules.addView(chip(r, text, glass, line));
        // Show only whole chips: any chip that would not fit on the row is hidden instead of being cut.
        final LinearLayout row = rules;
        row.post(new Runnable() { @Override public void run() {
            int room = row.getWidth(), used = 0;
            for (int i = 0; i < row.getChildCount(); i++) {
                View c = row.getChildAt(i);
                c.measure(MeasureSpec.UNSPECIFIED, MeasureSpec.UNSPECIFIED);
                used += c.getMeasuredWidth() + 10;
                c.setVisibility(used - 10 <= room ? VISIBLE : GONE);
            }
        } });

        // Wi-Fi card with a QR code generated on the TV (ZXing, no network or Google services).
        JSONObject wifi = s.optJSONObject("wifi");
        View wifiBox = v.findViewById(R.id.wifi);
        if (wifi != null) {
            wifiBox.setBackground(card(glass, line, 36));
            text(v, R.id.wifi_title, "Connect to Wi-Fi", text, semibold);
            for (int id : new int[]{R.id.wifi_hint, R.id.net_label, R.id.pass_label}) style(v, id, muted, regular);
            GradientDrawable white = new GradientDrawable(); white.setColor(Color.WHITE); white.setCornerRadius(20);
            v.findViewById(R.id.qr_box).setBackground(white);
            ((ImageView) v.findViewById(R.id.qr)).setImageBitmap(qr(wifi.optString("qr"), 228));
            text(v, R.id.net_value, wifi.optString("ssid"), text, semibold);
            String pass = wifi.optString("password");
            if (pass.length() > 0 && !"null".equals(pass)) text(v, R.id.pass_value, pass, text, semibold);
            else { v.findViewById(R.id.pass_label).setVisibility(GONE); v.findViewById(R.id.pass_value).setVisibility(GONE); }
            v.findViewById(R.id.clock_box).setVisibility(GONE);
        } else {
            wifiBox.setVisibility(GONE);
            tickClock(v, text, muted);
            JSONObject weather = s.optJSONObject("weather");
            JSONObject now = weather == null ? null : weather.optJSONObject("now");
            text(v, R.id.weather, now == null ? "" : weatherIcon(now.optString("symbol")) + " " + now.optInt("temp") + "°", text, semibold);
        }

        v.findViewById(R.id.need_line).setBackgroundColor(mix(bg, text, 0.18f));
        text(v, R.id.need_title, "Need anything?", text, semibold);
        String waNice = wa.matches("^91\\d{10}$") ? "+91 " + wa.substring(2) : wa;
        text(v, R.id.need_text, wa.length() > 0 ? "WhatsApp " + hostName + " on " + waNice : "Message " + hostName + " on the Gomzo app", muted, regular);

        View dot = v.findViewById(R.id.offline_dot);
        GradientDrawable d = new GradientDrawable(); d.setShape(GradientDrawable.OVAL); d.setColor(0xCCF59F00); dot.setBackground(d);
        dot.setVisibility(offline ? VISIBLE : GONE);
        TextView ssb = v.findViewById(R.id.screensaver_button);
        if (!dream && !demo && !Screensaver.isActive(getContext())) {
            ssb.setVisibility(VISIBLE); ssb.setTypeface(semibold); styleButton(ssb, accent);
            ssb.setOnClickListener(x -> openSetup());
        }
        addLogo((FrameLayout) v);
        setCanvas(v);
    }


    /** Adds the offline dot and (in the app, until it is the screensaver) the "Set as screensaver" button to a template. */
    private void addLogo(FrameLayout frame) {
        ImageView logo = new ImageView(getContext());
        logo.setImageResource(R.drawable.gomzo_wordmark);
        logo.setContentDescription("Gomzo");
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        FrameLayout.LayoutParams position = new FrameLayout.LayoutParams(220, 64, Gravity.TOP | Gravity.LEFT);
        position.leftMargin = 72;
        position.topMargin = 82;
        frame.addView(logo, position);
    }

    private View decorate(View body, int accent) {
        FrameLayout f = new FrameLayout(getContext());
        f.addView(body, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        View dot = new View(getContext());
        dot.setId(R.id.offline_dot);
        GradientDrawable d = new GradientDrawable(); d.setShape(GradientDrawable.OVAL); d.setColor(0xFFF2B56B); dot.setBackground(d);
        FrameLayout.LayoutParams dp = new FrameLayout.LayoutParams(16, 16, Gravity.RIGHT | Gravity.BOTTOM); dp.rightMargin = 18; dp.bottomMargin = 18;
        dot.setVisibility(offline ? VISIBLE : GONE);
        f.addView(dot, dp);
        addLogo(f);
        if (!dream && !demo && !Screensaver.isActive(getContext())) {
            TextView b = new TextView(getContext());
            b.setText("Set as screensaver"); b.setTypeface(semibold); b.setTextSize(TypedValue.COMPLEX_UNIT_PX, 21); b.setTextColor(0xFFF6F2E9);
            b.setPadding(26, 12, 26, 12); b.setFocusable(true);
            styleButton(b, accent);
            b.setOnClickListener(x -> openSetup());
            FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.LEFT | Gravity.BOTTOM); bp.leftMargin = 36; bp.bottomMargin = 36;
            f.addView(b, bp);
        }
        return f;
    }

    private void tickClock(final View v, final int text, final int muted) {
        SimpleDateFormat t = new SimpleDateFormat("h:mm a", Locale.ENGLISH), d = new SimpleDateFormat("EEEE, d MMMM", Locale.ENGLISH);
        TimeZone ist = TimeZone.getTimeZone("Asia/Kolkata"); t.setTimeZone(ist); d.setTimeZone(ist);
        Date now = new Date();
        text(v, R.id.clock, t.format(now), text, bold);
        text(v, R.id.date, d.format(now), muted, regular);
        ui.postDelayed(() -> { if (!destroyed && canvas == v) tickClock(v, text, muted); }, 15000);
    }

    // ---------- small view helpers ----------
    private View amenity(String name, int text, int muted, int accent, int panel) {
        LinearLayout col = new LinearLayout(getContext());
        col.setOrientation(LinearLayout.VERTICAL);
        TextView icon = new TextView(getContext());
        icon.setText(amenityIcon(name)); icon.setGravity(Gravity.CENTER); icon.setTextSize(TypedValue.COMPLEX_UNIT_PX, 30);
        GradientDrawable tile = new GradientDrawable(); tile.setColor(mix(panel, accent, 0.22f)); tile.setCornerRadius(16);
        icon.setBackground(tile);
        col.addView(icon, new LinearLayout.LayoutParams(60, 60));
        TextView n = new TextView(getContext());
        n.setText(name.replace("Air conditioning", "AC").replace("Washing machine", "Washer").replace("Dedicated workspace", "Workspace").replaceAll("^Free parking.*$", "Parking")); n.setMaxLines(2); n.setEllipsize(android.text.TextUtils.TruncateAt.END); n.setTextColor(text); n.setTypeface(semibold); n.setTextSize(TypedValue.COMPLEX_UNIT_PX, 24);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); lp.topMargin = 14;
        col.addView(n, lp);
        TextView note = new TextView(getContext());
        note.setText(amenityNote(name)); note.setSingleLine(true); note.setTextColor(muted); note.setTypeface(regular); note.setTextSize(TypedValue.COMPLEX_UNIT_PX, 20);
        col.addView(note);
        return col;
    }

    private View chip(String label, int text, int glass, int line) {
        TextView c = new TextView(getContext());
        c.setText(ruleIcon(label) + "  " + label); c.setSingleLine(true); c.setTextColor(text); c.setTypeface(regular);
        c.setTextSize(TypedValue.COMPLEX_UNIT_PX, 19); c.setPadding(15, 8, 15, 8);
        c.setBackground(card(glass, line, 999));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); lp.rightMargin = 10;
        c.setLayoutParams(lp);
        return c;
    }

    private static GradientDrawable card(int fill, int stroke, int radius) {
        GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setStroke(2, stroke); g.setCornerRadius(radius); return g;
    }

    private TextView text(View root, int id, String value, int color, Typeface face) {
        TextView t = root.findViewById(id); t.setText(value); t.setTextColor(color); if (face != null) t.setTypeface(face); return t;
    }
    private void style(View root, int id, int color, Typeface face) { TextView t = root.findViewById(id); t.setTextColor(color); if (face != null) t.setTypeface(face); }

    static Bitmap qr(String data, int size) {
        try {
            Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
            hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M);
            hints.put(EncodeHintType.MARGIN, 0);
            hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
            BitMatrix m = new QRCodeWriter().encode(data, BarcodeFormat.QR_CODE, size, size, hints);
            int[] px = new int[size * size];
            for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) px[y * size + x] = m.get(x, y) ? Color.BLACK : Color.WHITE;
            return Bitmap.createBitmap(px, size, size, Bitmap.Config.RGB_565);
        } catch (Exception e) { Log.w(Native.TAG, "qr failed", e); return null; }
    }

    static int color(JSONObject th, String key, int fallback) {
        try { return th == null ? fallback : Color.parseColor(th.optString(key)); } catch (Exception e) { return fallback; }
    }
    /** Same idea as CSS color-mix: t = share of the second colour. */
    static int mix(int a, int b, float t) {
        return Color.rgb((int) (Color.red(a) + (Color.red(b) - Color.red(a)) * t), (int) (Color.green(a) + (Color.green(b) - Color.green(a)) * t), (int) (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t));
    }

    static String day(String iso) {
        try {
            SimpleDateFormat in = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH), out = new SimpleDateFormat("EEE, d MMM", Locale.ENGLISH);
            in.setTimeZone(TimeZone.getTimeZone("UTC")); out.setTimeZone(TimeZone.getTimeZone("UTC"));
            return out.format(in.parse(iso));
        } catch (Exception e) { return iso; }
    }
    static int nights(String a, String b) {
        try { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH); f.setTimeZone(TimeZone.getTimeZone("UTC")); return (int) Math.round((f.parse(b).getTime() - f.parse(a).getTime()) / 86400000.0); }
        catch (Exception e) { return 0; }
    }
    static String to12(String hhmm) {
        try { String[] p = hhmm.split(":"); int h = Integer.parseInt(p[0]); return ((h + 11) % 12 + 1) + ":" + p[1] + (h < 12 ? " AM" : " PM"); } catch (Exception e) { return hhmm; }
    }
    static String amenityIcon(String a) {
        String s = a.toLowerCase(Locale.ENGLISH);
        if (s.matches(".*wi-?fi.*")) return "📶"; if (s.contains("air con") || s.matches("ac\\b.*")) return "❄️";
        if (s.contains("tv")) return "📺"; if (s.contains("kitchen") || s.contains("cooking")) return "🍳";
        if (s.contains("wash") || s.contains("laundry")) return "🧺"; if (s.contains("parking")) return "🅿️";
        if (s.contains("workspace") || s.contains("desk")) return "💻"; if (s.contains("balcony")) return "🌇";
        if (s.contains("lift") || s.contains("elevator")) return "🛗"; if (s.contains("gym")) return "🏋️";
        if (s.contains("pool")) return "🏊"; if (s.contains("hot water") || s.contains("geyser")) return "🚿";
        if (s.contains("fridge")) return "🧊"; return "✓";
    }
    private static String amenityNote(String a) {
        String s = a.toLowerCase(Locale.ENGLISH);
        if (s.matches(".*wi-?fi.*")) return "Fast and free"; if (s.contains("air con") || s.matches("ac\\b.*")) return "Stay cool";
        if (s.contains("tv")) return "Streaming"; if (s.contains("kitchen") || s.contains("cooking")) return "Cook in";
        if (s.contains("parking")) return "Free"; if (s.contains("workspace") || s.contains("desk")) return "Desk & chair";
        if (s.contains("balcony")) return "Fresh air"; if (s.contains("lift") || s.contains("gym") || s.contains("pool")) return "In the building";
        if (s.contains("hot water") || s.contains("geyser")) return "All day"; if (s.contains("fridge")) return "Stay chilled"; return "Available";
    }
    static String ruleIcon(String r) {
        String s = r.toLowerCase(Locale.ENGLISH);
        if (s.contains("smok")) return "🚭"; if (s.contains("part") || s.contains("loud") || s.contains("music")) return "🔇";
        if (s.contains("pet")) return "🐾"; if (s.contains("guest")) return "👥"; if (s.contains("quiet")) return "🌙";
        if (s.contains("ac") || s.contains("light") || s.contains("switch")) return "💡"; return "•";
    }
    static String weatherIcon(String sym) {
        String s = sym.replaceAll("_(day|night|polartwilight)$", "");
        if (s.contains("thunder")) return "⛈️"; if (s.contains("rain")) return "🌧️"; if (s.equals("fog")) return "🌫️";
        if (s.equals("clearsky")) return "☀️"; if (s.equals("fair")) return "🌤️"; if (s.equals("partlycloudy")) return "⛅"; return "☁️";
    }

    // ---------- fonts: Plus Jakarta Sans (bundled at build time) with a safe fallback ----------
    private void loadFonts(Context c) {
        Typeface base = null;
        try { base = Typeface.createFromAsset(c.getAssets(), "jakarta.ttf"); } catch (Throwable ignored) { }
        if (base == null) { regular = Typeface.create("sans-serif", Typeface.NORMAL); semibold = Typeface.create("sans-serif-medium", Typeface.NORMAL); bold = Typeface.create("sans-serif", Typeface.BOLD); return; }
        if (Build.VERSION.SDK_INT >= 26) {
            regular = weight(c, 400); semibold = weight(c, 600); bold = weight(c, 700);
            if (regular == null) regular = base; if (semibold == null) semibold = Typeface.create(base, Typeface.BOLD); if (bold == null) bold = Typeface.create(base, Typeface.BOLD);
        } else { regular = base; semibold = Typeface.create(base, Typeface.BOLD); bold = semibold; }
    }
    @android.annotation.TargetApi(26)
    private static Typeface weight(Context c, int w) {
        try { return new Typeface.Builder(c.getAssets(), "jakarta.ttf").setFontVariationSettings("'wght' " + w).build(); } catch (Throwable e) { return null; }
    }

    /** Test hook: render a sample screen without pairing (used by the emulator test). */
    void showDemo() {
        try {
            java.io.InputStream in = getContext().getAssets().open("demo.json");
            byte[] b = new byte[in.available()]; int n = in.read(b); in.close();
            demo = true;
            ui.removeCallbacksAndMessages(null);
            JSONObject s = new JSONObject(new String(b, 0, n, "UTF-8"));
            // Optional template / colours for previews and tests: --es demo_layout photo --es demo_theme "#bg,#panel,#text,#muted,#accent"
            String dl = prefs.getString("demo_layout", null), dt = prefs.getString("demo_theme", null);
            if (dl != null) s.getJSONObject("property").put("layout", dl);
            if (dt != null) { String[] c = dt.split(","); if (c.length == 5) { JSONObject th = new JSONObject(); String[] k = {"bg", "panel", "text", "muted", "accent"}; for (int i = 0; i < 5; i++) th.put(k[i], c[i].trim()); s.put("theme", th); } }
            showScreen(s);
            io.execute(() -> { loadPhoto(s); });
        } catch (Exception e) { Log.e(Native.TAG, "demo failed", e); }
    }
}
