# Gomzo TV (Android TV app)

A tiny Android app that shows the Gomzo guest welcome screen (`https://www.gomzo.co/tv`) full screen, and also registers it as the TV's **screensaver**.

- Built automatically by `.github/workflows/android-tv.yml` on every change under `android-tv/`.
- The signed APK is published at **https://www.gomzo.co/downloads/gomzo-tv.apk**.
- Works on Android TV, Google TV, Fire TV, AOSP TVs and Android boxes (Android 4.4+).

## Install on a TV
1. On the TV: Settings → Device Preferences → Security & restrictions → allow **Unknown sources** for your browser or file manager (on Fire TV: My Fire TV → Developer options → Install unknown apps).
2. Open `www.gomzo.co/downloads/gomzo-tv.apk` in the TV browser (or use the free **Downloader** app with that address), and install.
3. Open **Gomzo TV**. A 6-letter code appears. In the Gomzo host panel → TV screen → Connect a TV, enter the code.

## Use it as the screensaver
The app sets this up by itself: on first open it asks once and takes you straight to the screensaver settings, where you pick **Gomzo TV**.

Fully automatic (no menus), once per TV from a computer on the same Wi-Fi:
```
adb connect <TV-IP>
adb shell pm grant co.gomzo.tv android.permission.WRITE_SECURE_SETTINGS
```
After that the app makes itself the screensaver every time it opens or the TV restarts.

Manual:
Settings → Device Preferences → Screen saver → **Gomzo TV**, and set "When to start" (e.g. 5 minutes).
On Google TV, where the screensaver list is hidden, run once from a computer: `adb shell settings put secure screensaver_components co.gomzo.tv/.GomzoDream`.

## Signing
Add repo secrets `ANDROID_KEYSTORE_B64` (base64 of a .jks with alias `gomzotv`) and `ANDROID_KEYSTORE_PASSWORD` to sign with a fixed key, so new versions install over old ones. Without them, CI signs with a debug key and a new version needs the old one uninstalled first.
