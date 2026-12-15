# Test report — Vault Blue 1.0.0

Date of run: 2026-12-14 (sandbox: Linux, Node 22, OpenJDK 21, Chromium via Playwright). Raw logs: `docs/test-logs/`.

## Passed
| Suite | Result | What it covers |
|---|---|---|
| `tests/crypto.test.mjs` (Node) | **8 / 8** | PBKDF2-HMAC-SHA256 known answers; AES-GCM round-trip, unique IVs (5 000 samples), tamper & AAD detection; **RFC 6238** vectors (SHA1/256/512, 6 times each); **RFC 4226** vectors; Base32; otpauth parsing; generator constraints + uniform digit distribution; vault create/lock/unlock/wrong password/recovery key/change master/ciphertext tampering; no plaintext in storage; encrypted backup round-trip, wrong password, bad format, import-never-overwrites |
| `tests/e2e.py` (Chromium, virtual origin `appassets.androidplatform.net`) | **34 / 34** | boot from the virtual origin (secure context), onboarding, weak-password rejection, recovery-key confirmation, add/view/reveal login, **Back-button contract** (`menu` / `exit` / `busy`), lock on background, wrong vs. correct master password, unlock via recovery key, generator, **TOTP matches an independent RFC 6238 implementation**, health center, encrypted backup + verification + restore check, language switch to English/LTR, **no horizontal overflow** at 393×851 and 360×640 in fa/RTL and en/LTR, **zero external requests**, **zero JS/console errors**, **legacy-engine simulation** (WeakRef, FinalizationRegistry, flat/flatMap/at, fromEntries, replaceAll, allSettled, replaceChildren removed → still boots), **broken bundle → on-screen diagnostics** |
| `es-check` | ES2018 for `app.js`, ES5 for `boot.js` | target Chrome 61 |
| CSS scan | no `gap`, `inset`, `aspect-ratio`, logical properties, `:is()` | works on WebView 64+ (RTL handled with `[dir=rtl]`) |
| APK inspection | OK | package, minSdk 24, targetSdk 34, versionCode 10000, **no permissions**, no native libs, `debuggable=false`, `allowBackup=false`, signed **v1+v2+v3**, zip-aligned, certificate `CN=Hamid Yarali`, not the debug key |
| Reproducibility | OK | clean `npm ci` rebuild gives a byte-identical web payload (8/8 files, SHA-256 in `web-payload-sha256.txt`) |

## NOT tested (be aware)
* **The APK has never been installed or run on a real phone or an Android emulator.** The WebView shell is ~150 lines of hand-written smali (no Android SDK/d8 was available); it was assembled by apktool and inspected structurally, not executed. Please install it on a real phone first.
* Real old Android System WebView (< Chrome 90) — only simulated by removing APIs from modern Chromium.
* Low-end device performance of the PBKDF2 calibration, memory and battery use.
* TalkBack/accessibility audit, tablets, landscape (the app is locked to portrait).
* The Gradle and GitHub Actions builds, AAB generation, and Play/Bazaar/Myket review behaviour.
* No independent security audit or penetration test.

## If something fails on your phone
The boot screen prints stage, error, WebView version, WebCrypto support and screen size after ~12 s (or immediately on a script error). Send a **photo** of that page taken with another device (the app sets `FLAG_SECURE`, so on-device screenshots are blocked).
