package co.gomzo.tv;

import android.app.Activity;
import android.app.AlertDialog;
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
 * Screensaver settings, in the Gomzo TV design, for every kind of Android TV. Left: the settings (remote friendly).
 * Right: details for the focused setting, the device compatibility report, troubleshooting and ADB commands with this
 * build's real package and service names. Nothing here changes a system setting without the host pressing a button,
 * and permissions are only ever granted by the host in the TV's own settings (or by them over ADB).
 */
public class ScreensaverSetupActivity extends Activity {
    private static final int W = 1920, H = 1080;
    private static final int BG = 0xFF1C2B23, CARD = 0x14FFFFFF, TEXT = 0xFFF6F2E9, MUTED = 0xFFB9C4B4, ACCENT = 0xFFE98A62, OK = 0xFF7FD69A, BAD = 0xFFF2B56B;
    private Typeface regular, semibold, bold;
    private DeviceCompatibilityManager d;
    private LinearLayout list, detail;
    private TextView message;
    private String focusKey = "compat";

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        applyExtras(getIntent());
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
    }

    /**
     * Set-up over ADB for many TVs at once, e.g.
     * adb shell am start --activity-clear-top -n <package>/co.gomzo.tv.ScreensaverSetupActivity --es ss_mode IDLE --ei ss_idle_min 10 --ez ss_autostart false
     */
    private void applyExtras(Intent in) {
        if (in == null) return;
        if (in.hasExtra("ss_mode")) { try { PersistentSettingsManager.setMode(this, PersistentSettingsManager.Mode.valueOf(in.getStringExtra("ss_mode"))); } catch (Exception ignored) { } }
        if (in.hasExtra("ss_idle_min")) { int m = in.getIntExtra("ss_idle_min", 10); for (int t : PersistentSettingsManager.TIMEOUTS) if (t == m) PersistentSettingsManager.setIdleMinutes(this, m); }
        if (in.hasExtra("ss_autostart")) PersistentSettingsManager.setAutoStart(this, in.getBooleanExtra("ss_autostart", false));
        if (in.hasExtra("ss_enabled")) PersistentSettingsManager.setEnabled(this, in.getBooleanExtra("ss_enabled", true));
        if (in.hasExtra("ss_poweron")) PersistentSettingsManager.setWelcomeOnPowerOn(this, in.getBooleanExtra("ss_poweron", false));
        if (in.hasExtra("ss_wake")) PersistentSettingsManager.setWelcomeOnWake(this, in.getBooleanExtra("ss_wake", false));
        GomzoWakeService.sync(this);
    }

    @Override protected void onResume() { super.onResume(); render(); }

    /** ADB set-up sent while this screen is already open. */
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); applyExtras(intent); }

    private View build() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.HORIZONTAL);
        root.setPadding(100, 64, 100, 56);
        root.setBackgroundColor(BG);

        LinearLayout left = column();
        LinearLayout head = row(); head.setGravity(Gravity.CENTER_VERTICAL);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.gomzo_wordmark); logo.setAdjustViewBounds(true); logo.setPadding(18, 10, 18, 10);
        logo.setBackground(round(TEXT, 14));
        head.addView(logo, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, 54));
        LinearLayout.LayoutParams tp = wrap(); tp.leftMargin = 24;
        head.addView(text("Screensaver settings", 44, TEXT, bold), tp);
        left.addView(head);
        left.addView(text("Show the guest welcome screen whenever the TV is idle. Gomzo TV picks the best way for this TV.", 22, MUTED, regular), margin(14));
        list = column();
        android.widget.ScrollView scroll = new android.widget.ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.addView(list, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f); sp.topMargin = 22;
        left.addView(scroll, sp);
        message = text("", 21, ACCENT, semibold);
        left.addView(message, fill(16));

        detail = column();
        detail.setPadding(40, 34, 40, 34);
        GradientDrawable cb = round(CARD, 28); cb.setStroke(2, 0x26FFFFFF); detail.setBackground(cb);

        root.addView(left, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f); rp.leftMargin = 64;
        root.addView(detail, rp);
        return root;
    }

    /** Re-reads the TV and rebuilds both columns, keeping the focused row. */
    private void render() {
        d = DeviceCompatibilityManager.read(this);
        PersistentSettingsManager.Mode mode = PersistentSettingsManager.mode(this), rec = d.recommended(this), eff = PersistentSettingsManager.effective(this, d);
        list.removeAllViews();
        item("enabled", "Enable screensaver", PersistentSettingsManager.enabled(this) ? "On" : "Off", () -> { PersistentSettingsManager.setEnabled(this, !PersistentSettingsManager.enabled(this)); say(PersistentSettingsManager.enabled(this) ? "Screensaver on." : "Screensaver off. Gomzo TV won’t open by itself when idle."); });
        item("mode", "Activation mode", mode == PersistentSettingsManager.Mode.AUTO ? "Recommended (" + rec.label + ")" : mode.label, this::cycleMode);
        item("default", "Set as default screensaver", d.dreamSelected ? "Selected ✓" : "Not selected", this::setDefault);
        item("timeout", "Inactivity timeout", PersistentSettingsManager.idleMinutes(this) + " min", this::cycleTimeout);
        item("poweron", "Welcome screen on TV power on", PersistentSettingsManager.welcomeOnPowerOn(this) ? "On" : "Off", () -> toggleWelcome(true));
        item("wake", "Welcome screen on TV wake", PersistentSettingsManager.welcomeOnWake(this) ? "On" : "Off", () -> toggleWelcome(false));
        item("boot", "Auto start on boot", PersistentSettingsManager.autoStart(this) ? "On" : "Off", () -> { PersistentSettingsManager.setAutoStart(this, !PersistentSettingsManager.autoStart(this)); say(PersistentSettingsManager.autoStart(this) ? "Gomzo TV opens once when the TV is switched on." : "Gomzo TV won’t open at power-on."); });
        item("perms", "Required permissions", permissionSummary(), this::nextPermission);
        item("overlay", "Overlay permission", Build.VERSION.SDK_INT < 23 ? "Not needed" : PermissionManager.overlay(this) ? "Allowed ✓" : Build.VERSION.SDK_INT < 29 ? "Optional" : "Not allowed", this::overlayPermission);
        item("preview", "Screensaver preview", "", () -> startActivity(new Intent(this, GomzoWelcomeActivity.class)));
        item("compat", "Device compatibility", eff.label, () -> { focusKey = "compat"; showDetail(); });
        item("help", "Troubleshooting", "", () -> { focusKey = "help"; showDetail(); });
        item("reset", "Restore default settings", "", () -> { PersistentSettingsManager.restoreDefaults(this); GomzoWakeService.sync(this); say("Defaults restored: Recommended mode, 2 minutes, welcome screen and auto start off."); });
        item("done", "Done", "", this::finish);
        View f = list.findViewWithTag(focusKey);
        if (f == null) f = list.getChildAt(0);
        f.requestFocus();
        showDetail();
    }

    // ---------- actions ----------
    private void cycleMode() {
        PersistentSettingsManager.Mode[] all = PersistentSettingsManager.Mode.values();
        PersistentSettingsManager.Mode next = all[(PersistentSettingsManager.mode(this).ordinal() + 1) % all.length];
        PersistentSettingsManager.setMode(this, next);
        if (next == PersistentSettingsManager.Mode.IDLE && !IdleWatchService.isEnabled(this)) say("Idle detection needs your permission: choose “Idle detection permission”.");
        else if (next == PersistentSettingsManager.Mode.SYSTEM && !Screensaver.isActive(this)) say("Now choose “Set as default screensaver”.");
        else say("Activation mode: " + next.label + ".");
    }

    private void setDefault() {
        if (Screensaver.trySetAutomatically(this)) { say("Done. Gomzo TV is the TV’s screensaver."); return; }
        Intent i = Screensaver.settingsIntent(this);
        if (i != null) { try { startActivity(i); say("Choose “Gomzo TV” in the list, then press Back."); return; } catch (Exception ignored) { } }
        focusKey = "help";
        say("This TV has no screensaver menu. See Troubleshooting for the one-time ADB commands.");
    }

    /** Prominent disclosure first; the permission itself is only ever granted by the host in the TV's settings. */
    private void idlePermission() {
        if (IdleWatchService.isEnabled(this)) {
            openAccessibility("To turn idle detection off, switch off “Gomzo TV idle detection” here.");
            return;
        }
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Allow idle detection?")
            .setMessage("Gomzo TV will open the guest welcome screen after the TV has sat on its home screen for "
                + PersistentSettingsManager.idleMinutes(this) + " minutes.\n\nTo do this it uses Android’s Accessibility service only to notice THAT a remote button was pressed and WHICH app is on screen. "
                + "It never records which buttons are pressed, never reads what is on screen, sends nothing anywhere, and never opens over a film, a stream, a game or an HDMI input.\n\n"
                + "Next: switch on “Gomzo TV idle detection” in Accessibility. You can switch it off there any time.")
            .setPositiveButton("Open Accessibility", (dlg, w) -> openAccessibility("Switch on “Gomzo TV idle detection”, then press Back."))
            .setNegativeButton("Not now", null)
            .show();
    }

    private void openAccessibility(String hint) {
        Intent i = PermissionManager.accessibilityIntent(this);
        if (i != null) { try { startActivity(i); say(hint); return; } catch (Exception ignored) { } }
        focusKey = "help";
        say("This TV has no Accessibility screen, so idle detection can’t be switched on here. Automatic start isn’t available without a computer: use Standalone, or a technician can enable it once (Troubleshooting).");
    }

    private void cycleTimeout() {
        int now = PersistentSettingsManager.idleMinutes(this), next = PersistentSettingsManager.TIMEOUTS[0];
        for (int t : PersistentSettingsManager.TIMEOUTS) if (t > now) { next = t; break; }
        PersistentSettingsManager.setIdleMinutes(this, next);
        // Keep Android's own screensaver timer in step where the host has allowed it.
        boolean sys = Screensaver.canWriteTimeout(this) && Screensaver.setIdleTimeout(this, next * 60000);
        if (!sys && Build.VERSION.SDK_INT >= 23 && PersistentSettingsManager.effective(this, d) == PersistentSettingsManager.Mode.SYSTEM) {
            Intent i = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + getPackageName()));
            if (getPackageManager().resolveActivity(i, 0) != null) { try { startActivity(i); say("Allow “Modify system settings” for Gomzo TV so the system screensaver uses " + next + " min too, then press Back."); return; } catch (Exception ignored) { } }
        }
        say("Screensaver starts after " + next + (next == 1 ? " minute" : " minutes") + " of no use" + (sys ? "." : " (idle detection)."));
    }

    private void say(String s) { message.setText(s); render(); }

    private void toggleWelcome(boolean powerOn) {
        if (powerOn) PersistentSettingsManager.setWelcomeOnPowerOn(this, !PersistentSettingsManager.welcomeOnPowerOn(this));
        else PersistentSettingsManager.setWelcomeOnWake(this, !PersistentSettingsManager.welcomeOnWake(this));
        GomzoWakeService.sync(this);
        boolean on = powerOn ? PersistentSettingsManager.welcomeOnPowerOn(this) : PersistentSettingsManager.welcomeOnWake(this);
        String what = powerOn ? "when the TV is switched on" : "when the TV wakes from standby";
        if (on && !PermissionManager.canOpenFromBackground(this)) say("On. Also allow “Overlay permission”, which this Android version needs to open the welcome screen " + what + ".");
        else say(on ? "The welcome screen opens " + what + "." : "Welcome screen " + what + ": off.");
    }

    private void overlayPermission() {
        Intent i = PermissionManager.overlayIntent(this);
        if (PermissionManager.overlay(this) && Build.VERSION.SDK_INT >= 23 && i != null) { startActivity(i); say("To remove it, switch off Gomzo TV here."); return; }
        if (Build.VERSION.SDK_INT < 29) { say("Not needed on Android " + Build.VERSION.RELEASE + ": the welcome screen can open without it."); return; }
        if (i == null) { focusKey = "help"; say("This TV has no “Display over other apps” screen, so the welcome screen can’t open after power-on / wake. Open Gomzo TV instead."); return; }
        try { startActivity(i); say("Allow Gomzo TV to display over other apps, then press Back."); } catch (Exception e) { say("This TV blocked the permission screen."); }
    }

    private String permissionSummary() {
        int missing = 0;
        if ((PersistentSettingsManager.welcomeOnPowerOn(this) || PersistentSettingsManager.welcomeOnWake(this)) && !PermissionManager.canOpenFromBackground(this)) missing++;
        if (PersistentSettingsManager.effective(this, d) == PersistentSettingsManager.Mode.IDLE && !PermissionManager.accessibility(this)) missing++;
        return missing == 0 ? "All set ✓" : missing + " needed";
    }

    /** Opens the first permission the chosen features still need (always the TV's own screen). */
    private void nextPermission() {
        focusKey = "perms";
        if ((PersistentSettingsManager.welcomeOnPowerOn(this) || PersistentSettingsManager.welcomeOnWake(this)) && !PermissionManager.canOpenFromBackground(this)) { overlayPermission(); return; }
        if (PersistentSettingsManager.effective(this, d) == PersistentSettingsManager.Mode.IDLE && !PermissionManager.accessibility(this)) { idlePermission(); return; }
        say("Everything the chosen features need is allowed.");
    }

    // ---------- right-hand panel ----------
    private void showDetail() {
        detail.removeAllViews();
        PersistentSettingsManager.Mode rec = d.recommended(this), eff = PersistentSettingsManager.effective(this, d);
        boolean sysAuto = d.adapter.systemScreensaverStartsByItself() && !PersistentSettingsManager.systemAutoFailed(this);
        switch (focusKey) {
            case "mode":
                title("Activation mode");
                para("Recommended for this TV: " + rec.label + ". Now using: " + eff.label + ".");
                bullet("Native", "Android’s own screensaver (DreamService) starts Gomzo TV when the TV is idle. Uses the TV’s own timeout.");
                bullet("Compatibility", "For TVs that never start screensavers by themselves: optional idle detection you allow in Accessibility. Opens Gomzo TV after the TV sits on its home screen.");
                bullet("Standalone", "Nothing starts by itself when idle. Open Gomzo TV and leave it on screen, or use the welcome screen on power-on / wake.");
                if (!d.automaticSupported(this)) para("This TV doesn’t allow apps to start a screensaver by themselves without a computer, so automatic idle start is marked unsupported here.");
                break;
            case "idle":
                title("Idle detection");
                para("Uses an Accessibility service only to know that a remote button was pressed and which app is in front. No key logging, no screen reading, nothing sent anywhere. Never opens over video, streaming, games or HDMI inputs.");
                check(d.accessibilityMenu, "Accessibility settings on this TV", d.accessibilityMenu ? null : "Hidden by the firmware: use the ADB command in Troubleshooting.");
                check(d.idleServiceEnabled, "Gomzo TV idle detection allowed", null);
                break;
            case "perms":
            case "overlay":
                title("Required permissions");
                para("Gomzo TV never grants itself anything: each permission is switched on by you in the TV’s own settings and can be switched off there.");
                check(true, "Internet and start-up", "Granted when the app is installed.");
                check(PermissionManager.canOpenFromBackground(this), "Overlay (“Display over other apps”)", Build.VERSION.SDK_INT < 29 ? "Not needed on this Android version." : "Needed only for the welcome screen on power-on / wake.");
                check(PermissionManager.accessibility(this), "Accessibility: Gomzo TV idle detection", d.accessibilityMenu ? "Needed only for Compatibility mode." : "This TV has no Accessibility screen.");
                check(PermissionManager.writeSettings(this), "Modify system settings", "Optional: lets the inactivity timeout also change the TV’s own screensaver timer.");
                check(PermissionManager.secureSettings(this), "Secure settings (technician only)", "Optional, only through ADB. Never needed for normal use.");
                break;
            case "poweron":
            case "wake":
                title("Welcome screen");
                para("Separate from the idle screensaver. Shows the guest welcome screen once when the TV is switched on and/or each time it wakes from standby; any remote button closes it. It never opens over audio or video that is already playing.");
                check(PermissionManager.canOpenFromBackground(this), "Allowed to open after power-on / wake", Build.VERSION.SDK_INT < 29 ? null : "Needs the Overlay permission on Android 10 and later.");
                break;
            case "help":
                title("Troubleshooting");
                if (d.adapter.notes().length() > 0) para(d.adapter.notes());
                bullet("Screensaver never appears", "Check Inactivity timeout, leave the TV on its home screen, and make sure no music or video is playing.");
                bullet("TV turns off instead", "The TV’s own sleep / energy timer is shorter than the screensaver time. Make it longer in the TV’s settings.");
                bullet("Shows an old screen", "Check the TV’s internet. The screensaver shows the last saved screen until it can update.");
                para("One-time setup from a computer (USB / network debugging on):");
                code(Screensaver.adbCommands(this)
                    + "\n# Idle detection (check the list first, keep any other services in it):\nadb shell settings get secure enabled_accessibility_services\nadb shell settings put secure enabled_accessibility_services " + IdleWatchService.component(this)
                    + "\nadb shell settings put secure accessibility_enabled 1");
                break;
            default:
                title("Device compatibility");
                para(d.report(this));
                check(d.dreamsSupported, "Firmware allows screensavers (DreamService)", null);
                check(d.dreamListed, "Gomzo TV listed as a screensaver", null);
                check(d.dreamSelected, "Gomzo TV selected as the screensaver", null);
                check(sysAuto, "Android starts screensavers by itself", sysAuto ? null : "Not on this firmware: idle detection is used instead.");
                check(d.dreamMenu, "Screensaver menu in TV settings", null);
                check(d.idleServiceEnabled, "Idle detection allowed", d.accessibilityMenu ? null : "Accessibility menu hidden by the firmware.");
                check(!d.backgroundRestricted, "No background restrictions on Gomzo TV", null);
                para("Recommended: " + rec.label + " · Using: " + eff.label);
        }
    }

    // ---------- views ----------
    private void item(final String key, String label, String value, final Runnable action) {
        final LinearLayout r = row();
        r.setTag(key);
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setPadding(28, 0, 28, 0);
        r.setFocusable(true); r.setFocusableInTouchMode(true); r.setClickable(true);
        final TextView l = text(label, 25, TEXT, semibold), v = text(value, 23, ACCENT, semibold);
        r.addView(l, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        r.addView(v, wrap());
        final GradientDrawable bg = new GradientDrawable(); bg.setCornerRadius(14);
        r.setBackground(bg);
        View.OnFocusChangeListener f = (x, has) -> {
            bg.setColor(has ? ACCENT : Color.TRANSPARENT);
            l.setTextColor(has ? 0xFF16223A : TEXT); v.setTextColor(has ? 0xFF16223A : ACCENT);
            if (has && !key.equals(focusKey)) { focusKey = key; if (d != null) showDetail(); }
        };
        r.setOnFocusChangeListener(f); f.onFocusChange(r, false);
        r.setOnClickListener(x -> action.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 62); lp.topMargin = 4;
        list.addView(r, lp);
    }

    private void title(String s) { detail.addView(text(s, 32, TEXT, semibold)); }
    private void para(String s) { TextView t = text(s, 21, MUTED, regular); t.setLineSpacing(5, 1f); detail.addView(t, fill(14)); }
    private void bullet(String head, String body) {
        LinearLayout c = column();
        c.addView(text(head, 23, TEXT, semibold));
        c.addView(text(body, 20, MUTED, regular), margin(2));
        detail.addView(c, fill(14));
    }
    private void code(String s) {
        TextView t = text(s, 16, TEXT, Typeface.MONOSPACE);
        t.setLineSpacing(6, 1f); t.setPadding(20, 16, 20, 16); t.setBackground(round(0x33000000, 12));
        detail.addView(t, fill(12));
    }
    private void check(boolean ok, String label, String hint) {
        LinearLayout r = row();
        TextView mark = text(ok ? "✓" : "✕", 23, ok ? OK : BAD, bold);
        r.addView(mark, new LinearLayout.LayoutParams(38, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout c = column();
        c.addView(text(label, 22, TEXT, semibold));
        if (hint != null) c.addView(text(hint, 19, MUTED, regular));
        r.addView(c, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        detail.addView(r, fill(10));
    }

    private TextView text(String s, int px, int color, Typeface tf) {
        TextView t = new TextView(this);
        t.setText(s); t.setTextColor(color); t.setTypeface(tf); t.setTextSize(TypedValue.COMPLEX_UNIT_PX, px);
        return t;
    }
    private static GradientDrawable round(int color, int r) { GradientDrawable g = new GradientDrawable(); g.setColor(color); g.setCornerRadius(r); return g; }
    private LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.HORIZONTAL); return l; }
    private static LinearLayout.LayoutParams wrap() { return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); }
    private static LinearLayout.LayoutParams margin(int top) { LinearLayout.LayoutParams p = wrap(); p.topMargin = top; return p; }
    private static LinearLayout.LayoutParams fill(int top) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.topMargin = top; return p; }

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
