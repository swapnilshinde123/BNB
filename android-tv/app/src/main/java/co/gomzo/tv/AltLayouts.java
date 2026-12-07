package co.gomzo.tv;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.ShapeDrawable;
import android.graphics.drawable.shapes.RectShape;
import android.os.Build;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Native versions of the web screen's other templates (Classic, Spotlight, Mirror, Full photo, Minimal), drawn with
 * plain Android views on the 1920x1080 design canvas, so every template the host picks shows on TVs without WebView.
 * Showcase stays in res/layout/native_showcase.xml. Sizes match components/stays/tv-welcome.tsx.
 */
final class AltLayouts {
    static boolean handles(String layout) {
        return "classic".equals(layout) || "spotlight".equals(layout) || "mirror".equals(layout) || "photo".equals(layout) || "minimal".equals(layout);
    }

    private final Context c;
    private final Typeface regular, semibold, bold;
    private final JSONObject s, p, stay, wifi, weather;
    private int bg, panel, text, muted, accent;
    private final String greeting, sub, tz;
    private final Bitmap photo;

    AltLayouts(Context c, JSONObject screen, Bitmap photo, Typeface regular, Typeface semibold, Typeface bold) throws Exception {
        this.c = c; this.s = screen; this.photo = photo; this.regular = regular; this.semibold = semibold; this.bold = bold;
        p = s.getJSONObject("property");
        stay = s.optJSONObject("stay");
        wifi = s.optJSONObject("wifi");
        weather = s.optJSONObject("weather");
        JSONObject th = s.optJSONObject("theme");
        bg = NativeScreen.color(th, "bg", 0xFF0B1730); panel = NativeScreen.color(th, "panel", 0xFF13244A); text = NativeScreen.color(th, "text", 0xFFF4F6FB);
        muted = NativeScreen.color(th, "muted", 0xFFA9B7D3); accent = NativeScreen.color(th, "accent", 0xFFF3C06B);
        tz = p.optString("timezone", "Asia/Kolkata");
        String guest = stay == null ? "" : stay.optString("guestName", "");
        if ("null".equals(guest)) guest = "";
        guest = guest.trim().split(" ")[0];
        String name = p.optString("name");
        greeting = stay != null ? (guest.length() > 0 ? "Welcome, " + guest + "!" : "Welcome!") : "Welcome to " + name;
        boolean checkoutDay = stay != null && stay.optBoolean("isCheckoutDay");
        String tagline = p.optString("tagline");
        sub = stay != null ? (checkoutDay ? "We hope you enjoyed your stay. Check-out is at " + NativeScreen.to12(p.optString("checkOutTime")) + " today." : "We're so glad you're here. Make yourself at home.")
            : (tagline.length() > 0 ? tagline : "We look forward to hosting you.");
    }

    View build(String layout) {
        switch (layout) {
            case "spotlight": return spotlight();
            case "mirror": return mirror();
            case "photo": return fullPhoto();
            case "minimal": return minimal();
            default: return classic();
        }
    }

    // ---------- templates ----------
    private View classic() {
        LinearLayout root = col(); root.setPadding(72, 72, 72, 72); root.setBackgroundColor(bg);
        root.addView(topBar(), fill());
        LinearLayout row = row();
        LinearLayout left = col(); left.setGravity(Gravity.CENTER_VERTICAL);
        left.addView(greetingBlock(120, 1060, false), wrap());
        View card = stayCard(); if (card != null) left.addView(panel(card, false, 40), top(44));
        View am = amenities(); if (am != null) left.addView(am, top(44));
        View ct = contact(); if (ct != null) left.addView(ct, top(44));
        LinearLayout right = col();
        if (wifi != null) right.addView(panel(wifi(false), false, 40), fill());
        View r = rules(6); if (r == null) r = forecast();
        if (r != null) { LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); lp.topMargin = wifi != null ? 32 : 0; right.addView(panel(r, false, 40), lp); }
        row.addView(left, weight(1.25f, 0));
        row.addView(right, weight(1f, 48));
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); rp.topMargin = 48;
        root.addView(row, rp);
        return root;
    }

    private View spotlight() {
        LinearLayout root = col(); root.setPadding(72, 72, 72, 72); root.setBackgroundColor(bg);
        root.addView(topBar(), fill());
        LinearLayout mid = col(); mid.setGravity(Gravity.CENTER);
        mid.addView(greetingBlock(150, 1700, true), wrap());
        View card = stayCard(); if (card != null) { LinearLayout.LayoutParams cp = wrap(); cp.topMargin = 36; cp.gravity = Gravity.CENTER_HORIZONTAL; mid.addView(card, cp); }
        LinearLayout.LayoutParams mp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); mp.topMargin = 40; mp.bottomMargin = 40;
        root.addView(mid, mp);
        LinearLayout bottom = row();
        if (wifi != null) bottom.addView(panel(wifi(true), false, 32), weight(1.3f, 0));
        View r = rules(4); if (r == null) r = forecast();
        if (r != null) bottom.addView(panel(r, false, 32), weight(1f, wifi != null ? 32 : 0));
        root.addView(bottom, fill());
        return root;
    }

    private View mirror() {
        LinearLayout root = row(); root.setBackgroundColor(bg);
        FrameLayout pic = new FrameLayout(c);
        pic.addView(photoView(), match());
        View fade = new View(c); fade.setBackground(gradient(true, new int[]{Color.TRANSPARENT, Color.TRANSPARENT, bg}, new float[]{0f, 0.6f, 1f}));
        pic.addView(fade, match());
        root.addView(pic, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 44f));
        LinearLayout right = col(); right.setPadding(72, 64, 72, 64);
        right.addView(topBar(), fill());
        right.addView(greetingBlock(100, 920, false), top(36));
        View card = stayCard(); if (card != null) right.addView(card, top(36));
        LinearLayout pair = row();
        if (wifi != null) pair.addView(panel(wifiNarrow(), false, 28), weight(1.4f, 0));
        View r = rules(5); if (r != null) pair.addView(panel(r, false, 28), weight(1f, wifi != null ? 28 : 0));
        LinearLayout.LayoutParams pp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); pp.topMargin = 36;
        right.addView(pair, pp);
        View ct = contact(); if (ct != null) right.addView(ct, top(36));
        root.addView(right, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 56f));
        return root;
    }

    private View fullPhoto() {
        // White text over the photo, as on the web.
        text = Color.WHITE; muted = 0xD9FFFFFF;
        FrameLayout root = new FrameLayout(c); root.setBackgroundColor(bg);
        root.addView(photoView(), match());
        View shade = new View(c);
        shade.setBackground(gradient(false, new int[]{0x8C000000, 0x1A000000, 0xBF000000}, new float[]{0f, 0.4f, 1f}));
        root.addView(shade, match());
        LinearLayout content = col(); content.setPadding(72, 72, 72, 72);
        content.addView(topBar(), fill());
        content.addView(new View(c), new LinearLayout.LayoutParams(1, 0, 1f));
        LinearLayout bottom = row(); bottom.setGravity(Gravity.BOTTOM);
        LinearLayout hello = col();
        hello.addView(greetingBlock(104, 960, false), wrap());
        View card = stayCard(); if (card != null) hello.addView(card, top(32));
        bottom.addView(panel(hello, true, 40), weight(1.2f, 0));
        LinearLayout side = col();
        if (wifi != null) side.addView(panel(wifi(true), true, 28), fill());
        View ct = contact(); if (ct != null) side.addView(panel(ct, true, 24), top(wifi != null ? 28 : 0));
        bottom.addView(side, weight(1f, 40));
        content.addView(bottom, fill());
        root.addView(content, match());
        return root;
    }

    private View minimal() {
        LinearLayout root = col(); root.setPadding(96, 96, 96, 96); root.setBackgroundColor(bg);
        LinearLayout head = row();
        head.setGravity(Gravity.CENTER_VERTICAL);
        addBrand(head);
        head.addView(tv("  " + p.optString("name"), 30, muted, regular), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        head.addView(clock("h:mm a", 30, muted, regular), wrap());
        root.addView(head, fill());
        LinearLayout mid = row(); mid.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout left = col();
        left.addView(greetingBlock(140, wifi != null ? 1150 : 1700, false), wrap());
        View card = stayCard(); if (card != null) left.addView(card, top(48));
        mid.addView(left, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        if (wifi != null) { LinearLayout.LayoutParams wp = wrap(); wp.leftMargin = 80; mid.addView(wifi(false), wp); }
        root.addView(mid, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        View bar = new View(c); bar.setBackground(round(accent, 3));
        root.addView(bar, new LinearLayout.LayoutParams(160, 6));
        return root;
    }

    // ---------- shared pieces (same as the web screen) ----------
    private void addBrand(LinearLayout row) {
        ImageView logo = new ImageView(c);
        logo.setContentDescription("Gomzo");
        logo.setImageResource(R.drawable.gomzo_wordmark);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        row.addView(logo, new LinearLayout.LayoutParams(166, 48));
        View divider = new View(c);
        divider.setBackgroundColor(muted);
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(2, 48);
        size.leftMargin = 18;
        row.addView(divider, size);
    }

    private View topBar() {
        LinearLayout bar = row(); bar.setGravity(Gravity.CENTER_VERTICAL);
        String name = p.optString("name");
        addBrand(bar);
        LinearLayout who = col();
        TextView n = tv(name, 34, text, bold); n.setSingleLine(true); n.setEllipsize(android.text.TextUtils.TruncateAt.END);
        who.addView(n);
        String addr = p.optString("address");
        if (addr.length() > 0) who.addView(tv(addr, 22, muted, regular));
        LinearLayout.LayoutParams wl = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); wl.leftMargin = 20;
        bar.addView(who, wl);
        JSONObject now = weather == null ? null : weather.optJSONObject("now");
        if (now != null) {
            TextView w = tv(NativeScreen.weatherIcon(now.optString("symbol")) + "  " + now.optInt("temp") + "°", 40, text, semibold);
            LinearLayout.LayoutParams lp = wrap(); lp.rightMargin = 40; bar.addView(w, lp);
        }
        LinearLayout time = col(); time.setGravity(Gravity.RIGHT);
        time.addView(clock("h:mm a", 52, text, bold));
        LinearLayout.LayoutParams dp = wrap(); dp.topMargin = 6;
        time.addView(clock("EEEE, d MMMM", 22, muted, regular), dp);
        bar.addView(time, wrap());
        return bar;
    }

    /** Greeting + sub line; size shrinks for long home names so it never runs past its column. */
    private View greetingBlock(int size, int width, boolean centre) {
        LinearLayout b = col(); if (centre) b.setGravity(Gravity.CENTER_HORIZONTAL);
        int px = Math.round(Math.max(size * 0.5f, Math.min(size, width * 1.6f / Math.max(10, greeting.length()))));
        SpannableStringBuilder g = new SpannableStringBuilder(greeting);
        int comma = greeting.indexOf(", ");
        if (greeting.startsWith("Welcome to ")) g.setSpan(new ForegroundColorSpan(accent), 11, greeting.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        else if (comma > 0) g.setSpan(new ForegroundColorSpan(accent), comma + 2, greeting.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        TextView h = tv("", px, text, bold); h.setText(g); h.setLineSpacing(0, 1.02f); h.setMaxLines(2); h.setEllipsize(android.text.TextUtils.TruncateAt.END);
        if (centre) h.setGravity(Gravity.CENTER_HORIZONTAL);
        b.addView(h, centre ? wrap() : fill());
        TextView t = tv(sub, 34, muted, regular); if (centre) t.setGravity(Gravity.CENTER_HORIZONTAL);
        b.addView(t, top(24));
        return b;
    }

    private View stayCard() {
        if (stay == null) return null;
        LinearLayout r = row();
        String in = stay.optString("checkIn"), out = stay.optString("checkOut");
        r.addView(stayCell("CHECK-IN", NativeScreen.day(in), NativeScreen.to12(p.optString("checkInTime"))), wrap());
        LinearLayout.LayoutParams g = wrap(); g.leftMargin = 48;
        r.addView(stayCell("CHECK-OUT", NativeScreen.day(out), NativeScreen.to12(p.optString("checkOutTime"))), g);
        int n = NativeScreen.nights(in, out);
        LinearLayout.LayoutParams g2 = wrap(); g2.leftMargin = 48;
        r.addView(stayCell("STAY", n + (n == 1 ? " night" : " nights"), null), g2);
        return r;
    }

    private View stayCell(String label, String value, String time) {
        LinearLayout cell = col();
        cell.addView(spaced(tv(label, 22, muted, regular), 0.14f));
        cell.addView(tv(value, 40, text, bold), top(6));
        if (time != null) cell.addView(tv(time, 26, accent, regular));
        return cell;
    }

    private View wifi(boolean compact) {
        LinearLayout r = row(); r.setGravity(Gravity.CENTER_VERTICAL);
        int box = compact ? 200 : 250;
        FrameLayout q = new FrameLayout(c); q.setBackground(round(Color.WHITE, 20));
        ImageView code = new ImageView(c); code.setImageBitmap(NativeScreen.qr(wifi.optString("qr"), compact ? 172 : 222));
        q.addView(code, new FrameLayout.LayoutParams(compact ? 172 : 222, compact ? 172 : 222, Gravity.CENTER));
        r.addView(q, new LinearLayout.LayoutParams(box, box));
        LinearLayout info = col();
        info.addView(eyebrow("Wi-Fi · scan to join"));
        info.addView(tv("Network", 22, muted, regular));
        info.addView(tv(wifi.optString("ssid"), compact ? 32 : 38, text, bold));
        String pass = wifi.optString("password");
        if (pass.length() > 0 && !"null".equals(pass)) {
            info.addView(tv("Password", 22, muted, regular), top(14));
            info.addView(tv(pass, compact ? 32 : 38, text, Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)));
        }
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); ip.leftMargin = 32;
        r.addView(info, ip);
        return r;
    }

    /** Wi-Fi card for a half-width column: smaller QR, one-line values that shrink rather than break. */
    private View wifiNarrow() {
        LinearLayout r = row(); r.setGravity(Gravity.CENTER_VERTICAL);
        FrameLayout q = new FrameLayout(c); q.setBackground(round(Color.WHITE, 18));
        ImageView code = new ImageView(c); code.setImageBitmap(NativeScreen.qr(wifi.optString("qr"), 132));
        q.addView(code, new FrameLayout.LayoutParams(132, 132, Gravity.CENTER));
        r.addView(q, new LinearLayout.LayoutParams(156, 156));
        LinearLayout info = col();
        info.addView(eyebrow("Wi-Fi"));
        info.addView(tv("Network", 21, muted, regular));
        info.addView(fit(tv(wifi.optString("ssid"), 30, text, bold), 30));
        String pass = wifi.optString("password");
        if (pass.length() > 0 && !"null".equals(pass)) {
            info.addView(tv("Password", 21, muted, regular), top(10));
            info.addView(fit(tv(pass, 30, text, Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)), 30));
        }
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); ip.leftMargin = 24;
        r.addView(info, ip);
        return r;
    }

    /** One line; long values (a 20-character Wi-Fi name) get smaller instead of wrapping. */
    private static TextView fit(TextView t, int px) {
        int len = t.getText().length();
        if (len > 14) t.setTextSize(TypedValue.COMPLEX_UNIT_PX, Math.max(18, Math.round(px * 14f / len)));
        t.setSingleLine(true); t.setEllipsize(android.text.TextUtils.TruncateAt.END);
        return t;
    }

    private View rules(int max) {
        boolean checkoutDay = stay != null && stay.optBoolean("isCheckoutDay");
        JSONArray steps = p.optJSONArray("checkoutSteps");
        LinearLayout b = col();
        if (checkoutDay && steps != null && steps.length() > 0) {
            b.addView(eyebrow("Before you leave"));
            for (int i = 0; i < Math.min(max, steps.length()); i++) b.addView(line((i + 1) + ".", steps.optString(i)));
            return b;
        }
        List<String> list = new ArrayList<>();
        String quiet = p.optString("quietHours");
        if (quiet.length() > 0 && !"null".equals(quiet)) list.add("Quiet hours " + quiet);
        if (p.optInt("maxGuests") > 0) list.add("Max " + p.optInt("maxGuests") + " guests");
        JSONArray hr = p.optJSONArray("houseRules");
        for (int i = 0; hr != null && i < hr.length(); i++) list.add(hr.optString(i));
        if (list.isEmpty()) return null;
        b.addView(eyebrow("House rules"));
        for (int i = 0; i < Math.min(max, list.size()); i++) b.addView(line("•", list.get(i)));
        return b;
    }

    private View line(String mark, String value) {
        LinearLayout r = row();
        TextView m = tv(mark, 28, accent, semibold);
        r.addView(m, new LinearLayout.LayoutParams(36, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView t = tv(value, 28, text, regular); t.setLineSpacing(0, 1.15f);
        r.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        r.setPadding(0, 6, 0, 6);
        return r;
    }

    private View amenities() {
        JSONArray a = p.optJSONArray("amenities");
        if (a == null || a.length() == 0) return null;
        LinearLayout box = col();
        LinearLayout r = null;
        for (int i = 0; i < Math.min(6, a.length()); i++) {
            if (i % 3 == 0) { r = row(); box.addView(r, top(i == 0 ? 0 : 14)); }
            String name = a.optString(i);
            TextView pill = tv(NativeScreen.amenityIcon(name) + "  " + name, 22, text, regular);
            pill.setSingleLine(true); pill.setPadding(18, 8, 18, 8);
            pill.setBackground(round(NativeScreen.mix(bg, accent, 0.14f), 999));
            LinearLayout.LayoutParams lp = wrap(); lp.rightMargin = 14;
            r.addView(pill, lp);
        }
        return box;
    }

    private View contact() {
        String host = p.optString("hostName"), wa = p.optString("hostWhatsapp");
        if ("null".equals(host)) host = ""; if ("null".equals(wa)) wa = "";
        if (host.length() == 0 && wa.length() == 0) return null;
        SpannableStringBuilder b = new SpannableStringBuilder("Need anything? ");
        int a = b.length(); b.append(host.length() > 0 ? host : "Your host");
        b.setSpan(new ForegroundColorSpan(text), a, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        b.setSpan(new StyleSpan(Typeface.BOLD), a, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (wa.length() > 0) {
            b.append(" · "); int w = b.length();
            b.append("WhatsApp ").append(wa.matches("^91\\d{10}$") ? "+91 " + wa.substring(2) : wa);
            b.setSpan(new ForegroundColorSpan(accent), w, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        TextView t = tv("", 26, muted, regular); t.setText(b);
        return t;
    }

    private View forecast() {
        JSONArray days = weather == null ? null : weather.optJSONArray("days");
        if (days == null || days.length() == 0) return null;
        LinearLayout b = col();
        b.addView(eyebrow("Forecast"));
        LinearLayout r = row();
        for (int i = 0; i < days.length(); i++) {
            JSONObject d = days.optJSONObject(i); if (d == null) continue;
            LinearLayout cell = col(); cell.setGravity(Gravity.CENTER_HORIZONTAL);
            cell.addView(tv(i == 0 ? "Today" : weekday(d.optString("date")), 22, muted, regular));
            cell.addView(tv(NativeScreen.weatherIcon(d.optString("symbol")), 48, text, regular));
            SpannableStringBuilder t = new SpannableStringBuilder(d.optInt("max") + "° ");
            t.setSpan(new StyleSpan(Typeface.BOLD), 0, t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            int m = t.length(); t.append(String.valueOf(d.optInt("min"))).append("°");
            t.setSpan(new ForegroundColorSpan(muted), m, t.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            TextView tt = tv("", 26, text, regular); tt.setText(t); cell.addView(tt);
            LinearLayout.LayoutParams lp = wrap(); lp.rightMargin = 36; r.addView(cell, lp);
        }
        b.addView(r);
        return b;
    }

    private static String weekday(String iso) {
        try {
            java.text.SimpleDateFormat in = new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH), out = new java.text.SimpleDateFormat("EEE", Locale.ENGLISH);
            in.setTimeZone(java.util.TimeZone.getTimeZone("UTC")); out.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            return out.format(in.parse(iso));
        } catch (Exception e) { return ""; }
    }

    private ImageView photoView() {
        ImageView iv = new ImageView(c);
        iv.setId(R.id.photo);
        iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
        if (photo != null) iv.setImageBitmap(photo);
        else iv.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{panel, NativeScreen.mix(panel, accent, 0.5f)}));
        return iv;
    }

    private View panel(View child, boolean glass, int pad) {
        FrameLayout f = new FrameLayout(c);
        GradientDrawable g = new GradientDrawable();
        g.setColor(glass ? 0x73000000 : panel); g.setCornerRadius(32); g.setStroke(2, NativeScreen.mix(glass ? 0xFF000000 : panel, accent, 0.18f));
        f.setBackground(g); f.setPadding(pad, pad, pad, pad);
        f.addView(child, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return f;
    }

    private TextView eyebrow(String s) {
        TextView t = spaced(tv(s.toUpperCase(Locale.ENGLISH), 22, accent, semibold), 0.18f);
        t.setPadding(0, 0, 0, 16);
        return t;
    }

    private TextClock clock(String format, int px, int color, Typeface face) {
        TextClock t = new TextClock(c);
        t.setFormat12Hour(format); t.setFormat24Hour(format); t.setTimeZone(tz);
        t.setTextColor(color); t.setTypeface(face); t.setTextSize(TypedValue.COMPLEX_UNIT_PX, px); t.setIncludeFontPadding(false);
        t.setSingleLine(true); t.setGravity(Gravity.RIGHT);
        if (format.startsWith("h")) t.setMinWidth(Math.round(px * 4.3f));
        return t;
    }

    private TextView tv(String s, int px, int color, Typeface face) {
        TextView t = new TextView(c);
        t.setText(s); t.setTextColor(color); t.setTypeface(face); t.setTextSize(TypedValue.COMPLEX_UNIT_PX, px); t.setIncludeFontPadding(false);
        return t;
    }

    private static TextView spaced(TextView t, float em) { if (Build.VERSION.SDK_INT >= 21) t.setLetterSpacing(em); return t; }
    private static GradientDrawable round(int color, int r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(r); return g; }
    private static ShapeDrawable gradient(final boolean horizontal, final int[] colors, final float[] stops) {
        ShapeDrawable d = new ShapeDrawable(new RectShape());
        d.setShaderFactory(new ShapeDrawable.ShaderFactory() {
            @Override public Shader resize(int w, int h) { return new LinearGradient(0, 0, horizontal ? w : 0, horizontal ? 0 : h, colors, stops, Shader.TileMode.CLAMP); }
        });
        return d;
    }
    private LinearLayout col() { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row() { LinearLayout l = new LinearLayout(c); l.setOrientation(LinearLayout.HORIZONTAL); return l; }
    private static LinearLayout.LayoutParams wrap() { return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); }
    private static LinearLayout.LayoutParams fill() { return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); }
    private static LinearLayout.LayoutParams top(int m) { LinearLayout.LayoutParams l = fill(); l.topMargin = m; return l; }
    private static LinearLayout.LayoutParams weight(float w, int left) { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, w); l.leftMargin = left; return l; }
    private static FrameLayout.LayoutParams match() { return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT); }
}
