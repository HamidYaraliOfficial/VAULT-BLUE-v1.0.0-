// Creates a NEW release keystore for Vault Blue (JKS, RSA 4096, ~32 years).
// Usage: node scripts/make-keystore.mjs [--out ../Keystore]
// NEVER commit the result. Losing this key means you can never publish an update again.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--out');
const out = path.resolve(i > 0 ? process.argv[i + 1] : path.join(root, '..', 'Keystore'));
fs.mkdirSync(out, { recursive: true });
const jks = path.join(out, 'vaultblue-release.jks');
if (fs.existsSync(jks)) { console.error('Refusing to overwrite existing ' + jks); process.exit(1); }
const alias = 'vaultblue';
const pass = crypto.randomBytes(24).toString('base64url');
execFileSync('keytool', ['-genkeypair', '-alias', alias, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '12000', '-keystore', jks, '-storetype', 'JKS',
  '-storepass', pass, '-keypass', pass, '-dname', 'CN=Hamid Yarali, OU=Vault Blue, O=Hamid Yarali'], { stdio: 'inherit' });
fs.writeFileSync(path.join(out, 'keystore.properties'), `storeFile=${jks}\nstoreAlias=${alias}\nstorePassword=${pass}\nkeyPassword=${pass}\n`, { mode: 0o600 });
const fp = execFileSync('keytool', ['-list', '-v', '-keystore', jks, '-storepass', pass, '-alias', alias]).toString();
fs.writeFileSync(path.join(out, 'KEYSTORE_INFO.txt'), `*** CONFIDENTIAL - DO NOT SHARE, DO NOT UPLOAD TO GITHUB ***
*** محرمانه - منتشر نکنید و روی GitHub نگذارید ***

Vault Blue release signing key
File      : vaultblue-release.jks
Alias     : ${alias}
Store pass: ${pass}
Key pass  : ${pass}
Owner     : CN=Hamid Yarali, OU=Vault Blue, O=Hamid Yarali
Algorithm : RSA 4096, validity 12000 days (~32 years)

WARNING / هشدار
- Every future update of the app MUST be signed with this same key. If you lose it, updates are impossible.
  برای همهٔ آپدیت‌های بعدی باید دقیقاً از همین کلید استفاده شود؛ اگر گم شود دیگر نمی‌توانید آپدیت بدهید.
- Keep at least two offline copies (USB drive + encrypted storage). Never commit it to git.
- This key was generated inside a cloud sandbox. If you want a key that has only ever existed on your own computer,
  delete this folder and run  node scripts/make-keystore.mjs  on your PC BEFORE your first public release.
  اگر می‌خواهید کلید فقط روی کامپیوتر خودتان ساخته شود، قبل از اولین انتشار همین اسکریپت را روی کامپیوتر خودتان اجرا کنید.

Certificate fingerprints
${fp.split('\n').filter((l) => /SHA1|SHA256|Owner|Valid from/.test(l)).join('\n')}
`);
console.log('Keystore created in ' + out);
