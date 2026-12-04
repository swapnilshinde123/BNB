# Gomzo TV (Android TV app)

Shows the Gomzo guest welcome screen full screen on the TV, and registers it as the TV's **screensaver**.

## Two builds

| APK | For | How it draws the screen |
|---|---|---|
| `gomzo-tv.apk` (standard) | Android TV, Google TV, Fire TV, branded TVs | Web screen (`www.gomzo.co/tv`) in a WebView when the TV has a modern WebView (Chrome 87+). If WebView is missing, disabled or too old, it switches to the native screen automatically. |
| `gomzo-tv-aosp.apk` (AOSP) | Basic AOSP smart TVs and boxes: no Play Store, no/old WebView, 512 MB RAM | **Native screen only.** Plain Android views; the WebView is never loaded. |

Both are published by CI at `https://www.gomzo.co/downloads/` (`gomzo.co/tvapp` and `gomzo.co/tvlite` are short links).

## Native screen (no WebView)
- `NativeScreen.java` + `res/layout/native_pair.xml`, `res/layout/native_showcase.xml`: the pairing screen and the "Showcase" welcome screen, laid out on a 1920×1080 canvas that is scaled to the TV (720p, 1080p, 4K) without stretching.
- `Native.java`: HTTPS calls to the same API the web screen uses (`POST /api/tv/pair`, `GET /api/tv/pair/status`, `GET /api/tv/screen`), plus WebView detection.
- Wi-Fi QR code generated on the TV with ZXing core (pure Java, no Google services).
- Theme colours come from the server (`theme` in `/api/tv/screen`), so the host's colour choice matches the web screen.
- Font: Plus Jakarta Sans is bundled at build time (`assets/jakarta.ttf`), falling back to the system font.
- Low-memory design: one background thread, one photo decoded at reduced size in RGB_565, QR in RGB_565, no animations, last screen cached so the TV never goes black offline (orange dot = offline).
- Remote: OK refreshes the screen; on the pairing screen the "Get a new code" button is focusable with a clear focus state; Back exits; any key wakes the screensaver.
- No native libraries, so the same APK runs on armeabi-v7a, arm64-v8a, x86 and x86_64.

Layouts: the native screen always uses the Showcase layout (the default). The other web layouts (Classic, Spotlight, Mirror, Full photo, Minimal) are shown on TVs that use the web screen.

## Build
```
# needs JDK 17 + Gradle 8.9 + Android SDK 34 (GitHub Actions does all of this)
curl -L -o app/src/main/assets/jakarta.ttf "https://github.com/google/fonts/raw/main/ofl/plusjakartasans/PlusJakartaSans%5Bwght%5D.ttf"
gradle -p android-tv assembleStandardRelease assembleAospRelease
```
CI (`.github/workflows/android-tv.yml`) builds both, tests the AOSP build on an Android 9 TV emulator with 512 MB RAM and WebView disabled, saves screenshots/memory/logs to `android-tv/test-results/`, then publishes the APKs.

## Install on an AOSP TV (USB pen drive)
1. On a phone or computer download `gomzo.co/tvlite` (gomzo-tv-aosp.apk) and copy it to a pen drive.
2. Plug it into the TV, open it with the File Manager / Media Center app, allow "Unknown sources" when asked, Install.
3. If it says "App not installed": uninstall any older Gomzo TV first.
4. Open Gomzo TV, then in the host panel → TV screen → Connect a TV, enter the 6-letter code.

## Screensaver
The app asks once and opens the screensaver settings; pick **Gomzo TV**. Fully automatic (no menus), once per TV from a computer:
```
adb connect <TV-IP>
adb shell pm grant co.gomzo.tv android.permission.WRITE_SECURE_SETTINGS
```

## Signing
Add repo secrets `ANDROID_KEYSTORE_B64` and `ANDROID_KEYSTORE_PASSWORD` to sign with a fixed key so updates install over old versions. Without them CI uses a debug key, and a new version needs the old one uninstalled first.
