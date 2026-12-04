# Gomzo TV: screensaver and welcome screen on Android TVs

This file covers how the Gomzo TV app shows the guest welcome screen automatically on Android-based TVs, root-free, and what each kind of TV allows. Testing so far has been on Android TV emulators in CI and on one host-owned VU TV (as reported by the host). The app adapts to what each TV supports and never claims a capability it hasn't detected.

## 1. How it works

Four independent features. Each one is configured in **Gomzo TV → Screensaver settings** (the remote's MENU key, or the "Set as screensaver" button):

| Feature | When it shows Gomzo | How (official Android APIs only) | Default |
|---|---|---|---|
| **Native screensaver** | TV idle for the TV's own timeout | `GomzoDream` (DreamService), chosen in the TV's Screen saver menu | On if the TV supports it |
| **Compatibility mode (idle detection)** | TV idle on its home screen for 1–30 min | Optional `IdleWatchService` (AccessibilityService), allowed by the host | Off (needs host permission) |
| **Welcome screen on power-on / wake** | TV switched on / woken from standby | `GomzoWakeService` (foreground service, SCREEN_ON) + `GomzoBootReceiver` | Off |
| **Standalone** | Whenever Gomzo TV is open | The app itself (full screen, keeps the screen on) | Always available |

"Activation mode: Recommended" picks the best of Native, Compatibility and Standalone for the TV, from what `DeviceCompatibilityManager` detects:

- Native, if DreamService is supported, Gomzo is listed and the platform starts screensavers by itself.
- Otherwise Compatibility, if idle detection is allowed or the TV has an Accessibility screen where it can be allowed.
- Otherwise Standalone, and the settings screen states that automatic idle start is **unsupported** on that TV.

If idle detection notices that the TV stayed idle well past the system timeout and Android never started the screensaver, Recommended switches to Compatibility mode by itself.

### Architecture

| Class | Role |
|---|---|
| `GomzoDream` | Native screensaver (BIND_DREAM_SERVICE, action `android.service.dreams.DreamService`, category DEFAULT). Non-interactive and full-screen. Reads the saved screen and photo from app storage, so it doesn't depend on MainActivity or internet. Any key ends it. |
| `GomzoWelcomeActivity` | Full-screen welcome screen, used by Compatibility mode, power-on / wake and Preview. Any key closes it. It does not keep the screen awake, so the TV's standby timer still applies. Moves a few pixels every minute (OLED care). |
| `GomzoWakeService` | Foreground service (`specialUse`, low-importance channel) that registers `SCREEN_ON` dynamically. No polling. Runs only while a welcome option is on. |
| `GomzoBootReceiver` | `BOOT_COMPLETED`, `QUICKBOOT_POWERON`, `MY_PACKAGE_REPLACED`. Starts the wake service if wanted, and opens Gomzo TV if "Auto start on boot" is on. Each action runs once per boot, with a delay. |
| `IdleWatchService` | Optional Compatibility mode, described in section 5. |
| `DeviceCompatibilityManager` | Detects manufacturer, model, Android/API, ABIs, RAM, storage, resolution, default launcher, DreamService, screensaver menu, Accessibility screen, background restriction and OEM adapter, and recommends a mode. |
| `OemAdapter` | Isolated platform notes: Generic, CVTE STARKOS, Amazon Fire TV, Google TV, Xiaomi PatchWall. Nothing in the core app is tied to a brand, board or launcher. |
| `PermissionManager` | Status of each permission, plus the TV's own screen to grant it. Never grants anything itself. |
| `PersistentSettingsManager` | All choices, saved in app storage. They survive restarts, power cuts and app updates signed with the same key. |
| `ScreensaverSetupActivity` | The settings screen, in the Gomzo design and remote friendly. |

## 2. Installation and set-up (no root, no computer)

1. On the TV, open `gomzo.co/tv-app`, or install the APK from a USB stick: `gomzo-tv-aosp.apk` for TVs without Google services, otherwise `gomzo-tv.apk`.
2. Open **Gomzo TV** and pair it with the code shown (host panel → TV screen). The screensaver settings open once by themselves on first start.
3. **Native (most Android TVs):** choose *Set as default screensaver*, then pick **Gomzo TV** in the TV's Screen saver menu. Set *Inactivity timeout*.
4. **TVs whose firmware never starts screensavers:** choose *Required permissions*. Read the notice, then switch on **Gomzo TV idle detection** in the TV's Accessibility screen.
5. **Optional:** turn on *Welcome screen on TV power on* and/or *on TV wake*. On Android 10+, also allow *Overlay permission* ("Display over other apps").
6. Choose *Screensaver preview* to check it, then *Done*. You can close the app; nothing else is needed after a restart.

**Uninstalling** removes everything: Android drops the screensaver choice, the accessibility grant and the service, and nothing on the TV is modified.

**Optional technician set-up (only for TVs that hide these settings screens).** Run once from a computer with USB / network debugging on. This changes only standard Android settings; no firmware or system files are touched.

```
adb connect <TV-IP>:5555
adb shell settings put secure screensaver_components co.gomzo.tv.aosp/co.gomzo.tv.GomzoDream
adb shell settings put secure screensaver_enabled 1
adb shell settings put secure screensaver_activate_on_sleep 1
# Compatibility mode (check the existing list first and keep its entries):
adb shell settings get secure enabled_accessibility_services
adb shell settings put secure enabled_accessibility_services co.gomzo.tv.aosp/co.gomzo.tv.IdleWatchService
adb shell settings put secure accessibility_enabled 1
# Gomzo settings in one go (many TVs):
adb shell am start --activity-clear-top -n co.gomzo.tv.aosp/co.gomzo.tv.ScreensaverSetupActivity --es ss_mode IDLE --ei ss_idle_min 2 --ez ss_wake true
```

## 3. Compatibility matrix

✅ = verified · ⚠️ = expected from platform documentation, not verified on that hardware · ❌ = not available.

| Platform | Native screensaver | Compatibility (idle detection) | Welcome on power-on / wake | Verified on |
|---|---|---|---|---|
| Android TV (AOSP, Android 9, 512 MB, no WebView) | ✅ starts by itself when idle; after reboot; offline | ✅ opens on home screen; not over other apps; any key exits | ✅ power-on (once) and wake | CI emulator (x86, 512 MB) |
| **VU / CVTE STARKOS, Android 9, TP.SK529.PB818A, 512 MB, ARM32, launcher `com.cvte.tv.launcher.saturn`** | ❌ automatic: firmware never starts it; ✅ runs when started over ADB (host report) | ❌ without a computer: no Accessibility screen (host report); ⚠️ with a one-time technician ADB grant | ⚠️ expected (Android 9 needs no overlay); **not yet tested on this TV** | Host report only |
| Google TV (Android 12+), Chromecast with Google TV | ⚠️ menu shows only Ambient mode; works after ADB selection | ⚠️ | ⚠️ needs overlay permission | — |
| Sony, Philips, TCL, Hisense, OnePlus, Motorola, Panasonic, Toshiba (Google Android TV) | ⚠️ Device Preferences → Screen saver | ⚠️ | ⚠️ overlay on Android 10+ | — |
| Xiaomi / Redmi (PatchWall) | ⚠️ PatchWall screensaver may take priority | ⚠️ | ⚠️ | — |
| Amazon Fire TV | ❌ Fire OS offers no third-party screensavers | ⚠️ if Accessibility is available on the model | ⚠️ | — |
| Android TV boxes (AOSP) | ⚠️ varies by firmware | ⚠️ | ⚠️ | — |
| Samsung Tizen, LG webOS, Roku, tvOS | ❌ not Android: see section 8 | ❌ | ❌ | — |

Requirements:
- Android 4.4+ for the AOSP build. Android 5.0+ recommended.
- No WebView needed for the AOSP build. The standard build uses WebView when present and falls back to native.
- No Google Play Services.
- Universal APK with no native libraries, so it runs on ARMv7, ARM64, x86 and x86_64.

## 4. Performance report

Measured on the Android 9 TV emulator with 512 MB RAM and WebView disabled (CI, `android-tv/test-results/`). Sizes are proportional set size (PSS).

| Measure | Result |
|---|---|
| APK size | ~220 KB (AAB ~240 KB) |
| Cold start to first frame | 0.66–0.86 s (`am start -W`, TotalTime) |
| Memory, pairing screen | ~26–30 MB |
| Memory, welcome screen (Showcase / Full photo) | ~31–37 MB |
| Memory, native screensaver (after reboot, offline) | ~25–30 MB |
| Memory, Compatibility mode screensaver | ~34 MB |
| Background work | No polling services. Idle detection checks a timer every 15 s only while enabled, and is fully stopped when the screensaver is disabled. The wake service only waits for SCREEN_ON. |

How it stays light:
- Plain Android views on a 1920×1080 canvas, scaled to HD, Full HD, 2K or 4K. No WebView in the AOSP build.
- Photos are decoded in RGB_565 at the size each template needs: smaller on TVs with ≤1 GB RAM, sharper on bigger TVs.
- The photo and screen are saved once to disk, with an atomic write that survives power cuts.
- One refresh every minute, plus an immediate refresh on wake or reconnect, and a 5-minute watchdog.

## 5. Permission and security audit

| Permission | Why | Granted by |
|---|---|---|
| INTERNET, ACCESS_NETWORK_STATE | Download the welcome screen; notice when Wi-Fi returns | Install |
| RECEIVE_BOOT_COMPLETED | Welcome on power-on, Auto start (both off by default) | Install |
| FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE | Wake service, only while a welcome option is on | Install |
| SYSTEM_ALERT_WINDOW (optional) | Android 10+ only allows opening the welcome screen after wake with it. It is never used to draw over apps. | Host, in "Display over other apps" |
| BIND_ACCESSIBILITY_SERVICE (optional service) | Compatibility mode | Host, in Accessibility (with an in-app disclosure first) |
| WRITE_SETTINGS (optional) | Only when the host changes the inactivity timeout | Host, in "Modify system settings" |
| WRITE_SECURE_SETTINGS (optional) | Technician set-up of the screensaver choice | Only via ADB. Android never grants it to apps. |

What idle detection does and does not do:
- It sees only window-state changes (which app is in front) and key-event **timing**. `canRetrieveWindowContent=false`.
- Keys are never stored, logged or consumed, and nothing is sent anywhere.
- It opens the screensaver only when the default launcher, looked up live, is in front, the screen is on, and no audio/video is playing. It never opens over films, streams, games, HDMI inputs or settings.

Also:
- The app never uses root, su, firmware changes or permission bypasses.
- It never disables manufacturer apps and never changes system settings without a host action.
- It contains no exported component that accepts data from other apps, apart from settings extras on the settings screen, which only change Gomzo's own choices.

Google Play note: Play reviews non-accessibility uses of AccessibilityService. For a Play listing, ship a build without `IdleWatchService`, or complete Play's accessibility declaration. The website APKs include it as an opt-in.

## 6. Activation and reboot test report

These are automated tests on the Android 9 TV emulator (512 MB RAM, WebView disabled), run on every build. Each result has a screenshot or log in `android-tv/test-results/`.

| Test | Result |
|---|---|
| Install from storage with `pm install` (USB-style), and update over a previous build | ✅ (`pm install` from storage: Success; update over previous build: Success) |
| First run opens screensaver settings; "Set as default" opens the TV's Screen saver menu | ✅ |
| Every template (Showcase, Classic, Spotlight, Mirror, Full photo, Minimal) in host colours | ✅ |
| App force-stopped → TV rebooted → internet off → idle 15 s → native screensaver starts with saved photo | ✅ |
| Welcome screen opens once after power-on | ✅ (once per boot, 8 s after start-up) |
| Welcome screen opens on wake from standby | ✅ |
| Wake service stops when welcome options are switched off | ✅_OFF |
| Compatibility mode: home screen idle 1 min → screensaver; any key closes it | ✅ |
| Compatibility mode: another app in front → never covered | ✅ |
| Remote key ends the native screensaver | ✅ |
| On the host's VU TV | **Not tested yet:** needs the host to install the build |

## 7. Unsupported features and firmware limits

**CVTE STARKOS (VU and others):**
- The firmware's own screensaver has its own trigger, and third-party DreamServices are never started automatically.
- The standard Screen saver and Accessibility screens are missing. Without a computer, automatic idle start is therefore **unsupported**. Gomzo shows this on the settings screen and uses Standalone and/or the welcome screen on power-on / wake.
- A one-time technician ADB grant enables Compatibility mode. This changes standard settings only.

**Other platforms:**
- **Amazon Fire TV:** no third-party screensavers.
- **Google TV:** third-party screensavers can only be selected with ADB.
- **Force stop:** if someone uses *Settings → Apps → Gomzo TV → Force stop*, Android withholds start-up and wake events from the app until it is opened once again. The native screensaver still works, because Android starts it itself.
- **Android 10+:** without the overlay permission, the welcome screen can't open after power-on / wake. The setting stays on and reports this.
- **TVs with sleep shorter than the screensaver time:** the TV turns off first. Gomzo respects this.
- **Videos:** the Gomzo backend currently sends no video content, so there is no video playback. Photos, colours, templates, fonts and text are all native.

**App updates:** updates keep the host's settings only if they are signed with the same key. Builds so far (up to 1.0.22) used a temporary per-build key. Once the `ANDROID_KEYSTORE_B64` and `ANDROID_KEYSTORE_PASSWORD` repo secrets are set, every build uses the permanent key. TVs on an older build need one reinstall, then never again.

## 8. Non-Android TVs (architecture plan)

The backend is already platform-neutral (`/api/tv/pair`, `/api/tv/screen`, `/tv` web screen). Each platform needs only a thin client:

| Platform | Client | Screensaver / idle behaviour |
|---|---|---|
| Samsung Tizen | Tizen web app (`.wgt`) that loads the existing `/tv` web screen, packaged with Tizen Studio | No third-party screensaver API on consumer sets. For hotels, Samsung's hospitality mode (LYNK / H.Browser) or MagicInfo can set Gomzo as the start-up or idle app. |
| LG webOS | webOS app (`.ipk`) wrapping `/tv` | No third-party screensaver API. Pro:Centric hospitality can launch Gomzo on power-on. |
| Roku | SceneGraph screensaver channel using `/api/tv/screen` | Roku supports custom screensavers: a true idle screensaver is possible. |
| Apple tvOS | Native app | No third-party screensavers: app only. |
| Any browser / signage player | `gomzo.co/tv` and `/tv/lite` | Kiosk / start-up URL. |
