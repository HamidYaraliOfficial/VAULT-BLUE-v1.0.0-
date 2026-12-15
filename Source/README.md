<div align="center">

<img src="docs/branding/logo-512.png" width="128" alt="Vault Blue logo">

# VAULT BLUE · والت بلو

**Offline encrypted password manager & secure vault for Android**
**گاوصندوق هوشمند اطلاعات و رمزهای عبور برای اندروید**

*All your passwords, accounts and private data in one secure vault.*
*تمام رمزها، حساب‌ها و اطلاعات محرمانه‌ات؛ در یک گاوصندوق امن.*

Developers / سازندگان: **Hamid Yarali (حمید یارعلی) & Hamed Yarali (حامد یارعلی)**

`com.hamidyarali.vaultblue` · v1.0.0 · Android 7.0+ · MIT License

</div>

> 🇬🇧 English first, 🇮🇷 فارسی در ادامه (پایین صفحه).

---

# 🇬🇧 English

## What it is
Vault Blue is a **fully offline** password manager. It has no internet permission, no account, no ads, no analytics and no third-party SDKs.
Everything you store is encrypted on the phone with **AES-256-GCM**; the key is derived from your master password (**PBKDF2-HMAC-SHA-256**, calibrated per device, never below 300 000 iterations).
There is **no backdoor**: if you lose both the master password and the recovery key, nobody — including the developers — can recover your data.

> This is a **utility app, not a game**.

## Screenshots
Simulated renders of the real app UI in a phone-sized Chromium (demo data only — these are not photos of a physical phone).

| Dashboard | Item details + 2FA |
|---|---|
| ![](docs/screenshots/02-home-en.png) | ![](docs/screenshots/04-detail-en.png) |
| **Authenticator** | **Password health** |
| ![](docs/screenshots/06-auth-en.png) | ![](docs/screenshots/07-health-en.png) |

## Features (all implemented and tested)
- **Vault**: logins, secure notes (10 templates), payment cards, identities, Wi-Fi, developer keys/tokens, standalone 2FA entries; 15 editable categories, tags, favorites, search & filters, password history with restore, secure trash (30 days), duplicate, review reminders.
- **Multiple independent vaults**, each with its own random data-encryption key; moving items between vaults requires re-entering the master password.
- **Password generator**: 8–128 chars, character sets, exclude look-alikes, no repeats, minimum digits/symbols, custom/excluded chars, several at once, profiles (built-in + your own); **passphrase generator** (BIP-39 list, 11 bits/word); strength analyzer (zxcvbn, offline).
- **Password Health Center**: weak, reused, very similar, old-and-weak, no-2FA, incomplete, http links, due reminders — with an **explainable score** (every deduction is shown). Fix assistant never changes anything on a website for you.
- **Authenticator**: TOTP RFC 6238 (SHA-1/256/512, 6–8 digits, any period), `otpauth://` import, live countdown + expiry warning; **recovery codes manager** (mark used, low-codes warning).
- **Security**: auto-lock (immediate … 30 min), lock on background / screen off, emergency lock, clipboard auto-clear, `FLAG_SECURE` (no screenshots / hidden in Recents), wrong-password throttling, recovery key (160-bit).
- **Encrypted backup** (text, AES-256-GCM with its own password) with automatic verification, restore that never overwrites, **secure share** of selected items.
- Persian (RTL) + English (LTR), Light / Dark / System, four blue shades, font size, Persian or Latin digits, Jalali dates.

## Not in v1.0 (honest list)
Android Autofill service · Credential Manager / Passkeys · biometric unlock · QR scanning (camera) · file attachments · online breach lookup · cloud sync · device transfer by QR/USB · PRO tier. Key derivation is PBKDF2 (not Argon2id) for old-WebView compatibility. See [docs/SECURITY.md](docs/SECURITY.md).

## Architecture
```
Android shell (1 Activity, WebView, no permissions, FLAG_SECURE)  ──serves──▶  https://appassets.androidplatform.net/ ← assets/www
Web app (vanilla JS, esbuild IIFE, target Chrome 61): crypto · store · totp · gen · health · ui · screens
Key hierarchy:  master password ─PBKDF2→ KEK ─AES-GCM→ Account Key ─AES-GCM→ per-vault Data Keys ─AES-GCM→ records
                recovery key   ─PBKDF2→ KEK ─AES-GCM→ Account Key
```

## Build
```bash
cd Source && npm ci
npm test                      # unit tests (crypto, TOTP vectors, generator, vault, backup)
npm run build                 # web bundle -> dist/assets/www
python3 tests/e2e.py          # end-to-end tests in Chromium (pip install playwright)
npm run keystore              # NEW release key (never commit it)  -> ../Keystore
npm run apk                   # offline SDK-free build -> build/out/vaultblue-1.0.0-release.apk
```
Three ways to build the APK (details in [docs/BUILD.md](docs/BUILD.md)): offline script (used for the shipped APK), GitHub Actions (`.github/workflows/android.yml`), Android Studio/Gradle (`android/`).
The Gradle and Actions paths were written but **not executed** in the original sandbox.

## Privacy
No data leaves the device. See the in-app Privacy page and [docs/SECURITY.md](docs/SECURITY.md).

## License
MIT — see [LICENSE](LICENSE). Third-party: zxcvbn (MIT), BIP-39 word list (MIT), Vazirmatn font (OFL) in [docs/licenses](docs/licenses).

---

# 🇮🇷 فارسی

## معرفی
والت بلو یک مدیر رمز عبور **کاملاً آفلاین** است: بدون مجوز اینترنت، بدون حساب کاربری، بدون تبلیغ، بدون ردیاب و بدون SDK شخص ثالث.
همهٔ اطلاعات روی خود گوشی با **AES-256-GCM** رمزگذاری می‌شود و کلید آن از رمز اصلی شما با **PBKDF2-HMAC-SHA-256** ساخته می‌شود (تعداد تکرار متناسب با سرعت گوشی، حداقل ۳۰۰٬۰۰۰).
**درب پشتی وجود ندارد**: اگر هم رمز اصلی و هم کلید بازیابی را گم کنید، هیچ‌کس (حتی سازندگان) نمی‌تواند اطلاعات را بازیابی کند.

> این برنامه **بازی نیست و یک برنامهٔ کاربردی است**.

## تصاویر
نمایش شبیه‌سازی‌شدهٔ رابط واقعی برنامه در یک مرورگر با اندازهٔ گوشی (با داده‌های نمایشی؛ عکس از گوشی واقعی نیستند).

| داشبورد | جزئیات رمز + کد ۲مرحله‌ای |
|---|---|
| ![](docs/screenshots/02-home-fa.png) | ![](docs/screenshots/04-detail-fa.png) |
| **احراز هویت دومرحله‌ای** | **سلامت رمزها** |
| ![](docs/screenshots/06-auth-fa.png) | ![](docs/screenshots/07-health-fa.png) |

## امکانات (همه پیاده‌سازی و آزمایش شده‌اند)
- **گاوصندوق**: رمز ورود، یادداشت امن (۱۰ قالب)، کارت بانکی، هویت، وای‌فای، کلید/توکن توسعه‌دهنده، کد ۲مرحله‌ای مستقل؛ ۱۵ دستهٔ قابل ویرایش، برچسب، علاقه‌مندی، جست‌وجو و فیلتر، تاریخچهٔ رمز با بازگردانی، سطل زباله (۳۰ روز)، نسخهٔ تکراری، یادآور بررسی.
- **چند گاوصندوق مستقل** با کلید داده‌ی تصادفی جدا؛ انتقال بین گاوصندوق‌ها فقط با وارد کردن دوبارهٔ رمز اصلی.
- **مولد رمز**: ۸ تا ۱۲۸ نویسه، مجموعه نویسه، حذف نویسه‌های مبهم، بدون تکرار، حداقل رقم/نماد، چند رمز هم‌زمان، قالب‌های آماده و شخصی؛ **مولد عبارت عبور** (فهرست BIP-39)؛ تحلیل‌گر قدرت (zxcvbn، آفلاین).
- **مرکز سلامت رمزها**: ضعیف، تکراری، بسیار مشابه، قدیمی و ضعیف، بدون ۲مرحله‌ای، ناقص، آدرس http، یادآورهای سررسید — با **امتیاز قابل‌توضیح** (کسر هر مورد نمایش داده می‌شود). برنامه هرگز رمز شما را در سایت‌ها تغییر نمی‌دهد.
- **Authenticator**: TOTP طبق RFC 6238 (SHA-1/256/512، ۶ تا ۸ رقم)، واردکردن لینک `otpauth://`، شمارش معکوس و هشدار پایان کد؛ **مدیریت کدهای بازیابی**.
- **امنیت**: قفل خودکار، قفل هنگام رفتن به پس‌زمینه/خاموشی صفحه، قفل اضطراری، پاک‌سازی کلیپ‌بورد، `FLAG_SECURE` (بدون اسکرین‌شات و پیش‌نمایش برنامه‌های اخیر)، تأخیر پس از رمز اشتباه، کلید بازیابی ۱۶۰ بیتی.
- **پشتیبان رمزگذاری‌شده** (متنی، با رمز جدا) همراه با بررسی خودکار؛ بازیابی بدون بازنویسی؛ **اشتراک‌گذاری امن** موارد انتخابی.
- فارسی (راست‌به‌چپ) و انگلیسی، روشن/تاریک/سیستم، چهار طیف آبی، اندازهٔ فونت، ارقام فارسی یا لاتین، تاریخ شمسی.

## آنچه در نسخهٔ ۱٫۰ نیست (فهرست صادقانه)
سرویس Autofill اندروید · Credential Manager و Passkey · قفل بیومتریک · اسکن QR با دوربین · فایل ضمیمه · بررسی آنلاین نشت · همگام‌سازی ابری · انتقال با QR/USB · نسخهٔ PRO. مشتق‌سازی کلید با PBKDF2 است (نه Argon2id) به‌دلیل سازگاری با WebView قدیمی. جزئیات: [docs/SECURITY.md](docs/SECURITY.md).

## ساخت پروژه
دستورها در بخش انگلیسی بالا آمده‌اند. سه راه ساخت APK: اسکریپت آفلاین بدون Android SDK (روش APK تحویلی)، GitHub Actions، و Android Studio/Gradle. دو مسیر آخر نوشته شده‌اند ولی در محیط اولیه اجرا **نشده‌اند**. راهنمای کامل: [docs/BUILD.md](docs/BUILD.md).

## حریم خصوصی و مجوز
هیچ داده‌ای از دستگاه خارج نمی‌شود. مجوز پروژه MIT است. کتابخانه‌ها و فونت: zxcvbn (MIT)، فهرست کلمات BIP-39 (MIT)، فونت وزیرمتن (OFL).

**سازندگان: Hamid Yarali (حمید یارعلی) و Hamed Yarali (حامد یارعلی)**
