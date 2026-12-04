package co.gomzo.tv;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * "Set as default screensaver": shows what this TV's firmware allows, sets Gomzo TV as the system screensaver
 * (TV's own picker, or silently where permitted), sets the idle time, tests it, and lists the exact ADB commands
 * for firmware without a screensaver menu. Plain views on a 1920x1080 canvas, remote-control friendly, no WebView.
 */
public class ScreensaverSetupActivity extends Activity {
    private static final int W = 1920, H = 1080;
    private static final int BG = 0xFF1C2B23, CARD = 0x14FFFFFF, TEXT = 0xFFF6F2E9, MUTED = 0xFFB9C4B4, ACCENT = 0xFFE98A62, OK = 0xFF7FD69A, BAD = 0xFFF2B56B;
    private static final int[] TIMEOUTS = {5, 10, 15, 30};
    private Typeface regular, semibold, bold;
    private LinearLayout checks;
    private TextView message, setButton, testButton, timeoutButton, details;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        fonts();
        FrameLayout scaler = new FrameLayout(this) {
            @Override protected void onLayout(boolean changed, int l, int t, int r, int b) {
                super.onLayout(changed, l, t, r, b);
                if (getChildCount() == 0) return;
                View c = getChildAt(0);
                float s = Math.min((r - l) / (float) W, (b - t) / (float) H);
                c.setPivotX(0); c.setPivotY(0); c.setScaleX(s); c.setScaleY(s);
                c.setTranslationX(((r - l) - W * s) / 2f); c.setTranslationY(((b - t) - H * s) / 2f);
            }
        };
        scaler.setBackgroundColor(BG);
        scaler.addView(build(), new FrameLayout.LayoutParams(W, H));
        setContentView(scaler);
        setButton.requestFocus();
    }

    @Override protected void onResume() { super.onResume(); render(); }

    private View build() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.HORIZONTAL);
        root.setPadding(110, 70, 110, 60);
        root.setBackgroundColor(BG);

        LinearLayout left = column();
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.gomzo_wordmark); logo.setAdjustViewBounds(true);
        logo.setPadding(22, 12, 22, 12);
        GradientDrawable lb = new GradientDrawable(); lb.setColor(TEXT); lb.setCornerRadius(16); logo.setBackground(lb);
        left.addView(logo, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, 58));
        left.addView(text("Gomzo TV as the TV’s screensaver", 48, TEXT, bold), margin(28));
        left.addView(text("When the TV is idle, Android shows the guest welcome screen by itself, even with this app closed. Set it once here.", 23, MUTED, regular), margin(10));

        // Actions first, so the remote lands on "Set as default screensaver".
        LinearLayout row1 = row(), row2 = row();
        setButton = button("Set as default screensaver", v -> setDefault());
        testButton = button("Test screensaver now", v -> test());
        timeoutButton = button("", v -> cycleTimeout());
        TextView done = button("Done", v -> finish());
        row1.addView(setButton); row1.addView(testButton, gap());
        row2.addView(timeoutButton); row2.addView(done, gap());
        left.addView(row1, margin(30));
        left.addView(row2, margin(16));
        message = text("", 22, ACCENT, semibold);
        left.addView(message, fill(18));
        checks = column();
        left.addView(checks, fill(22));

        LinearLayout right = column();
        right.setPadding(40, 36, 40, 36);
        GradientDrawable cb = new GradientDrawable(); cb.setColor(CARD); cb.setCornerRadius(28); cb.setStroke(2, 0x26FFFFFF); right.setBackground(cb);
        right.addView(text("Set up from a computer (ADB)", 32, TEXT, semibold));
        right.addView(text("Only needed if this TV has no screensaver menu. On the TV turn on Developer options → USB / network debugging, then run once:", 21, MUTED, regular), margin(12));
        TextView cmds = text(Screensaver.adbCommands(this), 17, TEXT, Typeface.MONOSPACE);
        cmds.setLineSpacing(8, 1f);
        cmds.setPadding(22, 18, 22, 18);
        GradientDrawable kb = new GradientDrawable(); kb.setColor(0x33000000); kb.setCornerRadius(14); cmds.setBackground(kb);
        right.addView(cmds, margin(20));
        details = text("", 18, MUTED, regular);
        details.setLineSpacing(6, 1f);
        right.addView(details, margin(22));

        root.addView(left, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.1f));
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 0.9f); rp.leftMargin = 70;
        root.addView(right, rp);
        return root;
    }

    /** Re-reads the TV's settings and shows each requirement as passed or not, with what to do. */
    private void render() {
        Screensaver.Report r = Screensaver.check(this);
        checks.removeAllViews();
        check(r.dreamsSupported, "This TV’s firmware allows screensavers", r.dreamsSupported ? null : "The firmware switches screensavers off, so no app can replace the TV’s own. Keep Gomzo TV open instead.");
        check(r.listed, "Gomzo TV is listed as a screensaver", r.listed ? null : "The firmware hides third-party screensavers.");
        check(r.selected, "Gomzo TV is the selected screensaver", r.selected ? null : "Now: " + nice(r.current));
        check(r.enabled && r.onSleep, "Screensaver starts when the TV is idle", r.enabled && r.onSleep ? null : "Turn it on with “Set as default screensaver”.");
        boolean idle = r.timeoutMs > 0 && r.timeoutMs <= 60 * 60 * 1000;
        check(idle, idle ? "TV goes idle after " + minutes(r.timeoutMs) : "TV is set to never go idle", idle ? null : "Choose a time below, or the screensaver can never start.");
        check(r.hasMenu, r.hasMenu ? "Screensaver menu found in TV settings" : "No screensaver menu in this TV’s settings", r.hasMenu ? null : "Use the ADB commands on the right once.");
        setButton.setText(r.selected ? "Screensaver settings" : "Set as default screensaver");
        timeoutButton.setText("Start after: " + (idle ? minutes(r.timeoutMs) : "never"));
        if (r.ready()) message.setText("All set. Close the app: the welcome screen appears whenever the TV is idle for " + minutes(r.timeoutMs) + ".");
        StringBuilder d = new StringBuilder();
        d.append("Android ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append(") · ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL);
        d.append("\nFirmware: ").append(Build.DISPLAY);
        d.append("\nScreensaver service: ").append(Screensaver.component(this).flattenToShortString());
        if (r.defaultDream != null && r.defaultDream.length() > 0) d.append("\nTV default screensaver: ").append(r.defaultDream);
        if (!r.others.isEmpty()) d.append("\nOther screensavers: ").append(android.text.TextUtils.join(", ", r.others));
        if (r.sleepAfterMs > 0) d.append("\nTV switches off after the screensaver has run ").append(minutes(r.sleepAfterMs));
        details.setText(d);
    }

    private void setDefault() {
        if (Screensaver.trySetAutomatically(this)) { message.setText("Done. Gomzo TV is now the TV’s screensaver."); render(); return; }
        Intent i = Screensaver.settingsIntent(this);
        if (i != null) {
            try { startActivity(i); message.setText("Choose “Gomzo TV” in the list, then press Back to come here."); return; } catch (Exception ignored) { }
        }
        message.setText("This TV has no screensaver menu. Run the ADB commands on the right once; nothing else is needed after that.");
    }

    private void test() {
        if (!Screensaver.isActive(this)) { message.setText("Set Gomzo TV as the screensaver first."); return; }
        if (!Screensaver.startNow(this)) message.setText("This TV can’t start a screensaver on request. Leave the TV idle for the time below to see it.");
    }

    private void cycleTimeout() {
        int now = Screensaver.idleTimeout(this) / 60000, next = TIMEOUTS[0];
        for (int t : TIMEOUTS) if (t > now) { next = t; break; }
        if (Screensaver.canWriteTimeout(this)) {
            if (Screensaver.setIdleTimeout(this, next * 60000)) message.setText("The screensaver now starts after " + next + " minutes of no use.");
            render();
            return;
        }
        if (Build.VERSION.SDK_INT >= 23) {
            Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + getPackageName()));
            if (getPackageManager().resolveActivity(i, 0) != null) {
                try { startActivity(i); message.setText("Allow “Modify system settings” for Gomzo TV, press Back, then choose the time again."); return; } catch (Exception ignored) { }
            }
        }
        message.setText("Set the time in the TV’s Display / Screen saver settings, or with: adb shell settings put system screen_off_timeout " + (next * 60000));
    }

    // ---------- small view helpers ----------
    private void check(boolean ok, String label, String hint) {
        LinearLayout r = row();
        r.setGravity(Gravity.TOP);
        TextView mark = text(ok ? "✓" : "✕", 25, ok ? OK : BAD, bold);
        mark.setGravity(Gravity.CENTER);
        r.addView(mark, new LinearLayout.LayoutParams(46, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout col = column();
        col.addView(text(label, 24, TEXT, semibold));
        if (hint != null) col.addView(text(hint, 19, MUTED, regular), margin(2));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); lp.leftMargin = 10;
        r.addView(col, lp);
        checks.addView(r, fill(checks.getChildCount() == 0 ? 0 : 10));
    }

    private TextView button(String label, View.OnClickListener click) {
        final TextView b = text(label, 23, TEXT, semibold);
        b.setFocusable(true); b.setFocusableInTouchMode(true); b.setClickable(true);
        b.setPadding(30, 15, 30, 15);
        final GradientDrawable bg = new GradientDrawable(); bg.setCornerRadius(16);
        View.OnFocusChangeListener f = (v, has) -> {
            bg.setColor(has ? ACCENT : 0x14FFFFFF);
            bg.setStroke(3, has ? Color.WHITE : 0x40FFFFFF);
            b.setTextColor(has ? 0xFF16223A : TEXT);
            b.setScaleX(has ? 1.05f : 1f); b.setScaleY(has ? 1.05f : 1f);
        };
        b.setOnFocusChangeListener(f); f.onFocusChange(b, false);
        b.setBackground(bg);
        b.setOnClickListener(click);
        return b;
    }

    private TextView text(String s, int px, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextColor(color); t.setTypeface(tf); t.setTextSize(TypedValue.COMPLEX_UNIT_PX, px);
        return t;
    }

    private LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.HORIZONTAL); return l; }
    private static LinearLayout.LayoutParams margin(int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.topMargin = top; return p; }
    private static LinearLayout.LayoutParams fill(int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.topMargin = top; return p; }
    private static LinearLayout.LayoutParams gap() { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.leftMargin = 22; return p; }
    private static String minutes(int ms) { int m = Math.round(ms / 60000f); return m >= 60 && m % 60 == 0 ? (m / 60) + (m == 60 ? " hour" : " hours") : m + (m == 1 ? " minute" : " minutes"); }
    private String nice(String component) {
        if (component == null || component.length() == 0) return "none";
        String c = component.split(",")[0];
        return c.contains("/") ? c.substring(0, c.indexOf('/')) : c;
    }

    private void fonts() {
        Typeface base = null;
        try { base = Typeface.createFromAsset(getAssets(), "jakarta.ttf"); } catch (Throwable ignored) { }
        if (base == null) { regular = Typeface.create("sans-serif", Typeface.NORMAL); semibold = Typeface.create("sans-serif-medium", Typeface.NORMAL); bold = Typeface.create("sans-serif", Typeface.BOLD); return; }
        regular = base;
        if (Build.VERSION.SDK_INT >= 28) { semibold = Typeface.create(base, 600, false); bold = Typeface.create(base, 700, false); }
        else { semibold = Typeface.create(base, Typeface.BOLD); bold = semibold; }
    }

    static void open(Context c) { c.startActivity(new Intent(c, ScreensaverSetupActivity.class)); }
}
