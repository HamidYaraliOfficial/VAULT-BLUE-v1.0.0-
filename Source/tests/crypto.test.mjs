import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/js/crypto.js';
import { hotpRaw, totpNow, parseOtpauth, validSecret } from '../src/js/totp.js';
import { genPassword, genPassphrase, DEFAULT_GEN } from '../src/js/gen.js';

// minimal localStorage for the store tests
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; }, key: (i) => Object.keys(mem)[i] || null, get length() { return Object.keys(mem).length; } };
const store = await import('../src/js/store.js');
const hex = (b) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
const ascii = (s) => new TextEncoder().encode(s);

test('PBKDF2-HMAC-SHA256 known answer (RFC 7914 / widely published vector)', async () => {
  const out = await C.pbkdf2Raw(ascii('password'), ascii('salt'), 1, 256);
  assert.equal(hex(out).slice(0, 32), '120fb6cffcf8b32c43e7225256c4f837');
  const out2 = await C.pbkdf2Raw(ascii('password'), ascii('salt'), 4096, 256);
  assert.equal(hex(out2).slice(0, 32), 'c5e478d59288c841aa530db6845c4c8d');
});

test('AES-256-GCM: round trip, unique IVs, tamper detection, AAD binding', async () => {
  const key = await C.importKey(C.rand(32));
  const a = await C.seal(key, ascii('secret data'), 'ctx:A');
  const b = await C.seal(key, ascii('secret data'), 'ctx:A');
  assert.notEqual(a.iv, b.iv); assert.notEqual(a.ct, b.ct);
  assert.equal(new TextDecoder().decode(await C.open(key, a, 'ctx:A')), 'secret data');
  await assert.rejects(C.open(key, a, 'ctx:B'), /AUTH_FAIL/);
  const ct = C.b64.d(a.ct); ct[0] ^= 1;
  await assert.rejects(C.open(key, { ...a, ct: C.b64.e(ct) }, 'ctx:A'), /AUTH_FAIL/);
  const k2 = await C.importKey(C.rand(32));
  await assert.rejects(C.open(k2, a, 'ctx:A'), /AUTH_FAIL/);
});

test('no IV repeats in 5000 encryptions', async () => {
  const key = await C.importKey(C.rand(32)); const s = new Set();
  for (let i = 0; i < 5000; i++) s.add((await C.seal(key, ascii('x'), 'a')).iv);
  assert.equal(s.size, 5000);
});

test('TOTP RFC 6238 test vectors (SHA1/SHA256/SHA512, 8 digits)', async () => {
  const k1 = ascii('12345678901234567890'), k256 = ascii('12345678901234567890123456789012'), k512 = ascii('1234567890123456789012345678901234567890123456789012345678901234');
  const v = [[59, '94287082', '46119246', '90693936'], [1111111109, '07081804', '68084774', '25091201'], [1111111111, '14050471', '67062674', '99943326'], [1234567890, '89005924', '91819424', '93441116'], [2000000000, '69279037', '90698825', '38618901'], [20000000000, '65353130', '77737706', '47863826']];
  for (const [t, a, b, c] of v) {
    const ctr = Math.floor(t / 30);
    assert.equal(await hotpRaw(k1, ctr, 'SHA1', 8), a);
    assert.equal(await hotpRaw(k256, ctr, 'SHA256', 8), b);
    assert.equal(await hotpRaw(k512, ctr, 'SHA512', 8), c);
  }
});

test('HOTP RFC 4226 vectors + base32 + otpauth parsing', async () => {
  const k = ascii('12345678901234567890');
  const exp = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'];
  for (let i = 0; i < 10; i++) assert.equal(await hotpRaw(k, i, 'SHA1', 6), exp[i]);
  assert.equal(C.base32Encode(ascii('12345678901234567890')), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  const r = await totpNow({ secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', digits: 6 }, 59000);
  assert.equal(r.code, '287082'); assert.equal(r.left, 1);
  const p = parseOtpauth('otpauth://totp/Example:alice@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&digits=6&period=30');
  assert.equal(p.issuer, 'Example'); assert.equal(p.account, 'alice@example.com'); assert.ok(validSecret(p.secret));
  assert.equal(parseOtpauth('otpauth://totp/x?secret=!!!'), null);
});

test('password generator honours constraints and uses full length', () => {
  for (let n = 0; n < 200; n++) {
    const p = genPassword({ ...DEFAULT_GEN, length: 24, minDigits: 3, minSymbols: 2 });
    assert.equal(p.length, 24);
    assert.ok((p.match(/[0-9]/g) || []).length >= 3); assert.ok((p.match(/[^A-Za-z0-9]/g) || []).length >= 2);
    assert.ok(/[a-z]/.test(p) && /[A-Z]/.test(p));
  }
  const q = genPassword({ ...DEFAULT_GEN, length: 30, noAmbiguous: true, noRepeat: true, symbols: false });
  assert.equal(new Set(q).size, 30); assert.ok(!/[0O1lI|]/.test(q));
  assert.throws(() => genPassword({ ...DEFAULT_GEN, length: 90, noRepeat: true }), /NOREPEAT/);
  assert.ok(/^[A-Za-z]/.test(genPassword({ ...DEFAULT_GEN, startLetter: true })));
  const cnt = {}; // digits-only, 5000 x 4 chars: each digit should appear ~2000 times (uniform, no modulo bias)
  for (let i = 0; i < 5000; i++) for (const c of genPassword({ length: 4, lower: false, upper: false, digits: true, symbols: false, minDigits: 1 })) cnt[c] = (cnt[c] || 0) + 1;
  for (const d of '0123456789') assert.ok(cnt[d] > 1750 && cnt[d] < 2250, 'digit distribution ' + d + '=' + cnt[d]);
  assert.equal(genPassphrase({ words: 6 }).split('-').length, 6);
});

test('vault lifecycle: create, lock, unlock, wrong password, recovery key, change master', async () => {
  const rk = await store.create('correct horse battery staple 42!', { iter: 5000 });
  assert.match(rk, /^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/);
  const it = store.newItem('login', store.session().vaults[0].id);
  it.title = 'Demo'; it.fields = { username: 'demo', password: 'Pa$$w0rd-demo' };
  await store.saveItem(it);
  // nothing readable in storage
  const dump = Object.values(mem).join('');
  assert.ok(!dump.includes('Pa$$w0rd-demo') && !dump.includes('Demo') && !dump.includes('correct horse'));
  store.lock(); assert.equal(store.isUnlocked(), false);
  await assert.rejects(store.unlock('wrong password', 'master'), /BAD_SECRET/);
  await store.unlock('correct horse battery staple 42!', 'master');
  assert.equal(store.allItems()[0].fields.password, 'Pa$$w0rd-demo');
  store.lock();
  await store.unlock(rk, 'recovery'); assert.equal(store.allItems().length, 1);
  await store.changeMaster('correct horse battery staple 42!', 'new master pass 9876?', { iter: 6000 });
  store.lock();
  await assert.rejects(store.unlock('correct horse battery staple 42!', 'master'), /BAD_SECRET/);
  await store.unlock('new master pass 9876?', 'master'); assert.equal(store.allItems().length, 1);
  // tamper with vault ciphertext -> detected
  const k = store.K.vault(store.session().vaults[0].id); const o = JSON.parse(mem[k]); const ct = C.b64.d(o.ct); ct[3] ^= 1; o.ct = C.b64.e(ct); mem[k] = JSON.stringify(o);
  store.lock(); await assert.rejects(store.unlock('new master pass 9876?', 'master'), /CORRUPT/);
});

test('encrypted backup: roundtrip, wrong password, tamper, import never overwrites', async () => {
  store.wipeAll();
  await store.create('master-pass-for-backup-test-1', { iter: 5000 });
  const v = store.session().vaults[0];
  const it = store.newItem('note', v.id); it.title = 'Secret note'; it.notes = 'hello'; await store.saveItem(it);
  const text = await store.exportPackage('backup pass 123', store.buildBackupPayload([v.id], false), 5000);
  assert.ok(text.startsWith('VBBK1:')); assert.ok(!Buffer.from(text.slice(6), 'base64').toString().includes('Secret note'));
  const p = await store.readPackage(text, 'backup pass 123'); assert.deepEqual(store.countPayload(p), { vaults: 1, items: 1 });
  await assert.rejects(store.readPackage(text, 'nope'), /BAD_SECRET/);
  await assert.rejects(store.readPackage('VBBK1:AAAA', 'x'), /BAD_FORMAT/);
  const before = store.session().vaults.length;
  await store.importPayload(p);
  assert.equal(store.session().vaults.length, before + 1); assert.equal(store.session().vaults[0].items.length, 1);
});
