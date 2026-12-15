// Offline APK build WITHOUT the Android SDK / Gradle:
//   web bundle -> apktool template (decoded WebView shell, hand-written smali) -> apktool b -> uber-apk-signer (v1+v2+v3, zipalign)
// Usage: node scripts/build-apk.mjs [--props ../Keystore/keystore.properties] [--out build/out]
// Needs: Node 18+, JDK 11+ (java + keytool). Tools are downloaded from GitHub Releases and verified by SHA-256.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const TOOLS = [
  { file: 'apktool.jar', url: 'https://github.com/iBotPeaches/Apktool/releases/download/v2.11.1/apktool_2.11.1.jar', sha: '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db' },
  { file: 'uber-apk-signer.jar', url: 'https://github.com/patrickfav/uber-apk-signer/releases/download/v1.3.0/uber-apk-signer-1.3.0.jar', sha: 'e1299fd6fcf4da527dd53735b56127e8ea922a321128123b9c32d619bba1d835' },
];
const toolsDir = process.env.VB_TOOLS || path.join(root, 'tools');
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const run = (cmd, args, o = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...o }).toString();
const fail = (m) => { console.error('BUILD FAILED: ' + m); process.exit(1); };

async function ensureTools() {
  fs.mkdirSync(toolsDir, { recursive: true });
  for (const t of TOOLS) {
    const f = path.join(toolsDir, t.file);
    if (!fs.existsSync(f)) { console.log('downloading ' + t.file); const r = await fetch(t.url); if (!r.ok) fail('download ' + t.url + ' -> ' + r.status); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
    if (sha256(f) !== t.sha) fail(`SHA-256 mismatch for ${t.file}`);
  }
}

function readProps(file) {
  const o = {};
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((l) => { const m = /^([^#=]+)=(.*)$/.exec(l); if (m) o[m[1].trim()] = m[2].trim(); });
  return o;
}

await ensureTools();
const apktool = path.join(toolsDir, 'apktool.jar'), signer = path.join(toolsDir, 'uber-apk-signer.jar');
const propsFile = arg('--props', process.env.VB_PROPS || path.join(root, '..', 'Keystore', 'keystore.properties'));
let ks;
if (process.env.VB_KS_PATH) ks = { storeFile: process.env.VB_KS_PATH, storeAlias: process.env.VB_KS_ALIAS, storePassword: process.env.VB_KS_PASS, keyPassword: process.env.VB_KEY_PASS || process.env.VB_KS_PASS };
else if (fs.existsSync(propsFile)) { ks = readProps(propsFile); if (!path.isAbsolute(ks.storeFile)) ks.storeFile = path.resolve(path.dirname(propsFile), ks.storeFile); }
else fail('No release keystore. Run "node scripts/make-keystore.mjs" first (a debug key is never used).');
if (!fs.existsSync(ks.storeFile)) fail('keystore file not found: ' + ks.storeFile);

// 1) web bundle
run('node', [path.join(root, 'scripts/build-web.mjs')]);
console.log('web bundle built');

// 2) assemble apktool project
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [maj, min, pat] = pkg.version.split('.').map((x) => parseInt(x, 10));
const versionCode = maj * 10000 + min * 100 + pat;
const work = path.join(root, 'build', 'apk-work');
fs.rmSync(path.join(root, 'build'), { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.cpSync(path.join(root, 'apk-template'), work, { recursive: true });
fs.cpSync(path.join(root, 'dist', 'assets', 'www'), path.join(work, 'assets', 'www'), { recursive: true });
let yml = fs.readFileSync(path.join(work, 'apktool.yml'), 'utf8');
yml = yml.replace(/versionCode: '\d+'/, `versionCode: '${versionCode}'`).replace(/versionName: .*/, `versionName: ${pkg.version}`);
fs.writeFileSync(path.join(work, 'apktool.yml'), yml);

// 3) build + sign
const unsigned = path.join(root, 'build', 'unsigned.apk');
try { run('java', ['-jar', apktool, 'b', work, '-o', unsigned]); } catch (e) { fail('apktool: ' + (e.stderr || e.message)); }
console.log('apktool build ok');
const signedDir = path.join(root, 'build', 'signed');
try {
  run('java', ['-jar', signer, '-a', unsigned, '--ks', ks.storeFile, '--ksAlias', ks.storeAlias, '--ksPass', ks.storePassword, '--ksKeyPass', ks.keyPassword, '--out', signedDir]);
} catch (e) { fail('signing: ' + (e.stdout || '') + (e.stderr || e.message)); }
const signed = fs.readdirSync(signedDir).find((f) => f.endsWith('.apk'));
if (!signed) fail('signer produced no APK');
// apksigner only adds the legacy v1 (JAR) signature when minSdk < 24; re-sign the aligned APK with apksig to get v1 + v2 + v3.
const v1Out = path.join(root, 'build', 'signed-v1.apk');
try { run('java', ['-cp', signer, path.join(root, 'scripts', 'ApkSignV1.java'), path.join(signedDir, signed), v1Out, ks.storeFile, ks.storeAlias, ks.storePassword]); } catch (e) { fail('v1 signing: ' + (e.stderr || e.message)); }
fs.copyFileSync(v1Out, path.join(signedDir, signed));
const outDir = path.resolve(arg('--out', path.join(root, 'build', 'out')));
fs.mkdirSync(outDir, { recursive: true });
const finalApk = path.join(outDir, `vaultblue-${pkg.version}-release.apk`);
fs.copyFileSync(path.join(signedDir, signed), finalApk);

// 4) verification gates
const fp = run('keytool', ['-list', '-v', '-keystore', ks.storeFile, '-storepass', ks.storePassword, '-alias', ks.storeAlias]);
const sha = (/SHA256:\s*([0-9A-F:]+)/i.exec(fp) || [])[1];
const cert = run('keytool', ['-printcert', '-jarfile', finalApk]);
if (/Android Debug/i.test(cert)) fail('APK is signed with the Android DEBUG certificate - rejected.');
if (!/Owner: CN=Hamid Yarali/.test(cert)) fail('unexpected signing certificate owner');
let verify = '';
try { verify = run('java', ['-jar', signer, '-a', finalApk, '--onlyVerify', '--verifySha256', sha.replace(/:/g, '').toLowerCase()]); } catch (e) { fail('verification: ' + (e.stdout || '') + (e.stderr || e.message)); }
if (!/signature verified \[[^\]]*v2/i.test(verify)) fail('APK has no v2 signature:\n' + verify);
if (!/zipalign verified/i.test(verify)) fail('APK is not zip-aligned:\n' + verify);
const entries = run('unzip', ['-l', finalApk]);
if (!/META-INF\/[^\s]+\.SF/.test(entries)) fail('APK has no v1 (JAR) signature');
fs.writeFileSync(path.join(outDir, 'CERTIFICATE.txt'), cert + '\n--- signature verification ---\n' + verify);
fs.writeFileSync(finalApk + '.sha256', `${sha256(finalApk)}  ${path.basename(finalApk)}\n`);
console.log(`\nAPK: ${finalApk}\nversionName ${pkg.version}  versionCode ${versionCode}\nSHA-256: ${sha256(finalApk)}`);
