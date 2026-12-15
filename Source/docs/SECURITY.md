# Vault Blue — Security design / طراحی امنیتی

*Audience: reviewers and contributors. Written to be honest about what is and is not protected.*

## 1. Primitives (no home-made crypto)
| Purpose | Algorithm | Where |
|---|---|---|
| Key derivation | **PBKDF2-HMAC-SHA-256**, random 16-byte salt, iterations calibrated per device (target ≈ 800 ms, **min 300 000**, max 1 500 000) and stored with a format version | `src/js/crypto.js` (`kdf`, `calibrate`) |
| Encryption | **AES-256-GCM** (WebCrypto), 96-bit random IV per operation + a per-session IV-reuse guard, additional authenticated data binds every blob to its role (`vb1:vault:<id>`, `vb1:dek:<id>`, …) | `seal` / `open` |
| Randomness | `crypto.getRandomValues` (OS CSPRNG); integers by rejection sampling (no modulo bias) | `rand`, `randInt` |
| TOTP | HMAC-SHA-1/256/512 via WebCrypto, RFC 6238 / RFC 4226 | `src/js/totp.js` |
| Strength | zxcvbn 4.4.2 (offline) | `src/js/health.js` |

**Why PBKDF2 and not Argon2id?** Argon2id would need a WASM build and `wasm-unsafe-eval` CSP, which old Android System WebView versions (the stated minimum target is Chrome 64) do not support. PBKDF2 is native in WebCrypto on all of them. Parameters are versioned in the metadata so the KDF can be upgraded later. Argon2id remains the recommended future upgrade.

## 2. Key hierarchy
```
master password ──PBKDF2(salt_m)──▶ KEK_m ──AES-GCM──▶ Account Key (AK, random 256-bit)
recovery key    ──PBKDF2(salt_r)──▶ KEK_r ──AES-GCM──▶ AK            (160-bit random, Base32 groups)
AK ─AES-GCM─▶ { vault index (names + wrapped data keys), settings, audit log }
vault Data Key (random per vault, wrapped by AK) ─AES-GCM─▶ { all records of that vault }
```
* Changing the master password re-wraps only the AK (no bulk re-encryption).
* The master password and the keys are never written to storage; non-extractable `CryptoKey` objects are used for AK/DEKs.
* There is **no escrow and no backdoor**. Losing the master password *and* the recovery key = permanent data loss.
* Stored plaintext: only UI preferences (language, theme, font) and the failed-attempt counter. All names, titles, usernames, notes, tags and categories are inside encrypted blobs.

## 3. Features that protect the user
* Wrong-password throttling (5 free attempts, then 30 s doubling to 15 min) — *defence in depth only*; the KDF is the real barrier.
* Auto-lock (immediate … 30 min), lock on `pagehide` / `visibilitychange`, emergency lock, clipboard auto-clear (10/30/60 s), reveal auto-hide after 20 s.
* Android shell: **no permissions** (no INTERNET), `FLAG_SECURE`, `allowBackup=false`, `debuggable=false`, cleartext off, file/content access off, all non-`appassets` hosts blocked in `shouldInterceptRequest`, navigation blocked.
* Page CSP: `default-src 'none'; script-src 'self'; connect-src 'none'; …` (no inline scripts, no network from JS).
* Encrypted backup/share: own PBKDF2 salt/iterations + AES-GCM; header is AAD (tamper-evident); import always creates **new** vaults.
* Strong master-password policy (≥ 10 chars and zxcvbn score ≥ 3).

## 4. Known limitations (documented on purpose)
1. **Root / compromised OS / malware** can read process memory or the screen; no app can fully defend against that.
2. JavaScript strings are immutable — decrypted data cannot be wiped from memory deterministically. It lives in RAM until the vault locks (and after, until GC).
3. Clipboard clearing is best-effort: other apps/keyboards may read it first; Android 13+ also shows a clipboard toast.
4. `FLAG_SECURE` blocks standard screenshots/recents; hardware capture or modified systems can bypass it.
5. Offline attack on a stolen `localStorage` file: protected by AES-256 + PBKDF2; a weak master password is still the weakest link.
6. The failed-attempt throttle lives in app storage and can be reset by an attacker with file access (KDF cost still applies).
7. Not implemented (so not claimed): Autofill service, Passkey/Credential Manager, biometric unlock, attachments, online breach lookup, sync, device-transfer protocols, third-party security audit. **No external security audit has been performed.**
8. The release signing key was generated in a cloud sandbox (see `Keystore/KEYSTORE_INFO.txt`); generate your own on a trusted machine before a public release if you require that.

## 5. Reporting
Open a GitHub issue for non-sensitive problems; for vulnerabilities contact the developers privately before disclosure.

---

# خلاصهٔ فارسی
* رمزنگاری: AES-256-GCM با IV تصادفی ۹۶ بیتی و AAD؛ کلید از رمز اصلی با PBKDF2-HMAC-SHA-256 (حداقل ۳۰۰٬۰۰۰ تکرار، کالیبره با سرعت گوشی). Argon2id به‌دلیل نیاز به WASM و ناسازگاری با WebViewهای قدیمی استفاده نشده؛ پارامترها نسخه‌بندی شده‌اند تا بعداً ارتقا یابند.
* سلسله‌مراتب کلید: رمز اصلی ← KEK ← کلید حساب ← کلیدهای مستقل هر گاوصندوق ← رکوردها. کلید بازیابی ۱۶۰ بیتی مسیر دوم باز کردن کلید حساب است. درب پشتی وجود ندارد.
* پوستهٔ اندروید بدون هیچ مجوز، با `FLAG_SECURE`، بدون پشتیبان‌گیری خودکار سیستم، و با مسدودسازی هر آدرس غیر از `appassets`.
* محدودیت‌ها: روت/بدافزار، ناتوانی جاوااسکریپت در پاک‌سازی قطعی حافظه، بهترین‌تلاش بودن پاک‌سازی کلیپ‌بورد، دورزدن‌پذیری FLAG_SECURE، و اینکه **ممیزی امنیتی مستقل انجام نشده است**. قابلیت‌های پیاده‌نشده (Autofill، Passkey، بیومتریک، …) ادعا نمی‌شوند.
