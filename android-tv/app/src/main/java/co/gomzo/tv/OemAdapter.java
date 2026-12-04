package co.gomzo.tv;

import android.content.Context;

/**
 * Manufacturer / firmware differences, kept out of the core app. Each adapter only describes what is known about a
 * platform (how its screensaver behaves, what to tell the host); none of them changes system settings by itself.
 * Facts marked "reported" come from host reports, not from testing on that hardware.
 */
abstract class OemAdapter {
    abstract String id();
    abstract String name();
    /** Whether Android's own screensaver is expected to start by itself when the TV is idle on this platform. */
    boolean systemScreensaverStartsByItself() { return true; }
    /** Whether the optional idle-detection mode may be offered here. */
    boolean idleDetectionAllowed() { return true; }
    /** Extra, platform-specific troubleshooting lines for the host. */
    String notes() { return ""; }

    static OemAdapter detect(Context c, DeviceCompatibilityManager d) {
        String all = DeviceCompatibilityManager.lower(d.manufacturer + " " + d.brand + " " + d.model + " " + d.board + " " + d.hardware + " " + d.firmware + " " + d.fingerprint + " " + d.launcher);
        if (d.fireTv) return new FireTv();
        if (all.contains("cvte") || all.contains("starkos") || DeviceCompatibilityManager.lower(d.launcher).startsWith("com.cvte.")) return new CvteStarkos();
        if (DeviceCompatibilityManager.lower(d.launcher).startsWith("com.mitv.") || all.contains("patchwall")) return new XiaomiPatchWall();
        if (d.googleTv) return new GoogleTv();
        return new Generic(d.leanback);
    }

    static final class Generic extends OemAdapter {
        private final boolean leanback;
        Generic(boolean leanback) { this.leanback = leanback; }
        String id() { return "generic"; }
        String name() { return leanback ? "Android TV" : "Android device"; }
    }

    /** CVTE boards (TP.SK… / STARKOS firmware) used by VU, Thomson, Kodak, Blaupunkt and other brands. */
    static final class CvteStarkos extends OemAdapter {
        String id() { return "cvte"; }
        String name() { return "CVTE STARKOS"; }
        // Reported on a VU TV (Android 9 AOSP, TP.SK529.PB818A, launcher com.cvte.tv.launcher.saturn): Gomzo TV's
        // screensaver runs when started over ADB, but the firmware never starts it when idle (its own screensaver
        // has a separate trigger), and the standard Screen saver and Accessibility settings screens are missing.
        @Override boolean systemScreensaverStartsByItself() { return false; }
        @Override String notes() {
            return "This firmware has its own screensaver and does not start third-party screensavers when idle. If its Settings has no Accessibility screen, automatic start is not available without a computer: open Gomzo TV and leave it on screen (Standalone). A technician can switch on idle detection once with ADB (below); nothing on the TV is modified.";
        }
    }

    /** Amazon Fire TV: Fire OS has its own screensaver and does not offer third-party ones in Settings. */
    static final class FireTv extends OemAdapter {
        String id() { return "firetv"; }
        String name() { return "Amazon Fire TV"; }
        @Override boolean systemScreensaverStartsByItself() { return false; }
        @Override String notes() { return "Fire OS uses Amazon’s screensaver. Idle detection works if Accessibility is available on this model; otherwise open Gomzo TV and leave it on screen."; }
    }

    /** Google TV (Android 12+): Settings only lists Google's ambient mode; other screensavers can be chosen over ADB. */
    static final class GoogleTv extends OemAdapter {
        String id() { return "googletv"; }
        String name() { return "Google TV"; }
        @Override String notes() { return "Google TV’s menu shows only Ambient mode. Choose Gomzo TV once with the ADB commands; after that Google TV starts it by itself."; }
    }

    /** Xiaomi / Redmi PatchWall launchers have their own screensaver ("PatchWall screensaver"). */
    static final class XiaomiPatchWall extends OemAdapter {
        String id() { return "patchwall"; }
        String name() { return "Xiaomi PatchWall"; }
        @Override String notes() { return "If PatchWall’s own screensaver keeps appearing, switch it off in PatchWall settings and choose Gomzo TV under Device Preferences → Screen saver."; }
    }
}
