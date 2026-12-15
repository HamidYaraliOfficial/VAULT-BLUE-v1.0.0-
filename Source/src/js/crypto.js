// Cryptographic core - Vault Blue.
// Only standard primitives from the platform WebCrypto API are used (no home-made crypto):
//   PBKDF2-HMAC-SHA-256  -> key derivation from master password / recovery key / backup password
//   AES-256-GCM          -> authenticated encryption (random 96-bit IV per operation + session IV guard)
//   crypto.getRandomValues (OS CSPRNG) for every random value.
const g = globalThis;
const subtle = () => g.crypto.subtle;
const enc = new TextEncoder();
const dec = new TextDecoder();

export const KDF_ALG = 'PBKDF2-SHA256';

export const b64 = {
  e(buf) {
    const a = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  },
  d(str) {
    const s = atob(str);
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  },
};

export const rand = (n) => g.crypto.getRandomValues(new Uint8Array(n));

// Uniform integer in [0, max) using rejection sampling (no modulo bias).
export function randInt(max) {
  if (max <= 1) return 0;
  const lim = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do { g.crypto.getRandomValues(buf); } while (buf[0] >= lim);
  return buf[0] % max;
}

export const toBytes = (s) => enc.encode(s);
export const fromBytes = (b) => dec.decode(b);

function pwBytes(pass) { return enc.encode(String(pass).normalize('NFKC')); }

export async function kdf(pass, salt, iter) {
  const base = await subtle().importKey('raw', pwBytes(pass), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// Raw PBKDF2 output (used for known-answer tests only).
export async function pbkdf2Raw(passBytes, salt, iter, bits) {
  const base = await subtle().importKey('raw', passBytes, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, bits));
}

// Pick an iteration count that takes roughly `targetMs` on this device (never below `min`).
export async function calibrate(targetMs = 800, min = 300000, max = 1500000) {
  const probe = 50000;
  const t0 = Date.now();
  await kdf('calibration', rand(16), probe);
  const dt = Math.max(1, Date.now() - t0);
  let iter = Math.round((probe * targetMs) / dt / 10000) * 10000;
  if (!isFinite(iter) || iter < min) iter = min;
  if (iter > max) iter = max;
  return iter;
}

export const importKey = (raw) => subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

// Session guard against IV re-use (IVs are random 96-bit; the guard makes accidental reuse impossible within a session).
const seenIv = new Set();
function freshIv() {
  for (;;) {
    const iv = rand(12);
    const k = b64.e(iv);
    if (!seenIv.has(k)) { seenIv.add(k); if (seenIv.size > 50000) seenIv.clear(); return iv; }
  }
}

export async function seal(key, bytes, aad) {
  const iv = freshIv();
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, bytes);
  return { v: 1, iv: b64.e(iv), ct: b64.e(ct) };
}

export async function open(key, o, aad) {
  try {
    if (!o || o.v !== 1) throw new Error('format');
    return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: b64.d(o.iv), additionalData: enc.encode(aad) }, key, b64.d(o.ct)));
  } catch (e) {
    throw new Error('AUTH_FAIL');
  }
}

export const sealJSON = (key, obj, aad) => seal(key, enc.encode(JSON.stringify(obj)), aad);
export async function openJSON(key, o, aad) { return JSON.parse(dec.decode(await open(key, o, aad))); }

// ---- Recovery key: 160 random bits, Base32, shown as 8 groups of 4 --------------------------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(bytes) {
  let bits = 0, val = 0, out = '';
  for (let i = 0; i < bytes.length; i++) {
    val = (val << 8) | bytes[i]; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function base32Decode(str) {
  const s = String(str).toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0, val = 0; const out = [];
  for (let i = 0; i < s.length; i++) {
    const idx = B32.indexOf(s[i]);
    if (idx < 0) throw new Error('BASE32');
    val = (val << 5) | idx; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}
export function makeRecoveryKey() {
  const s = base32Encode(rand(20));
  return s.match(/.{4}/g).join('-');
}
export function normRecovery(s) { return String(s).toUpperCase().replace(/[^A-Z2-7]/g, ''); }
export const isRecoveryKey = (s) => normRecovery(s).length === 32;

export function wipe(arr) { try { if (arr && arr.fill) arr.fill(0); } catch (e) { /* ignore */ } }
