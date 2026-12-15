# Build guide / راهنمای ساخت

## A) Offline, no Android SDK (used for the shipped APK)
Needs Node 18+ and JDK 11+ (`java`, `keytool`). Tools are downloaded from GitHub Releases and pinned by SHA-256:
* apktool 2.11.1 `56d59c52…49e2db` · uber-apk-signer 1.3.0 `e1299fd6…bba1d835` (apksig inside it adds the v1 signature)
```bash
cd Source && npm ci
npm run keystore        # creates ../Keystore (JKS, RSA-4096, ~32 years, random password) - keep it SECRET and BACKED UP
npm run apk             # web bundle -> apktool template (hand-written smali WebView shell) -> sign v1+v2+v3 -> verify
```
The script **fails** if the certificate owner is `Android Debug`, if v2 or zipalign is missing, or if no v1 signature exists.
`versionCode = major*10000 + minor*100 + patch` (1.0.0 → 10000), taken from `package.json`; bump it for every release.

## B) GitHub Actions
Add repository **Secrets**: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
Encode the key: `base64 -w0 vaultblue-release.jks` (Linux) or PowerShell `[Convert]::ToBase64String([IO.File]::ReadAllBytes("vaultblue-release.jks"))`.
Run the *Android release* workflow (manual or push a `v*` tag). It builds APK + AAB and fails if a secret is missing or the APK is debug-signed. *Written but not executed in the original sandbox.*

## C) Android Studio / Gradle
`npm run build`, then open `android/` (AGP 8.7.3, Gradle 8.9, JDK 17, compileSdk 34). Provide the key through `Keystore/keystore.properties` or `VB_KS_*` env vars; the release build refuses to run without one (no debug fallback). The Gradle wrapper is not included. *Written but not executed in the original sandbox.*

## Tests
`npm test` (unit) · `python3 tests/e2e.py` (Chromium via Playwright, served from `https://appassets.androidplatform.net/` exactly like the app) · see `docs/TEST_REPORT.md`.

## فارسی (خلاصه)
۱) `npm ci` ۲) `npm run keystore` (کلید را محرمانه و چندنسخه‌ای نگه دارید؛ برای همهٔ آپدیت‌ها لازم است) ۳) `npm run apk`. خروجی: `build/out/vaultblue-1.0.0-release.apk`. اسکریپت اگر امضا دیباگ باشد یا v2/zipalign نباشد ساخت را رد می‌کند. برای هر انتشار تازه، نسخه را در `package.json` بالا ببرید. دو روش GitHub Actions و Android Studio نوشته شده‌اند ولی اجرا نشده‌اند.
