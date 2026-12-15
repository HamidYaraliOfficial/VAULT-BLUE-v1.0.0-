// TOTP (RFC 6238) / HOTP (RFC 4226) on top of WebCrypto HMAC.
import { base32Decode } from './crypto.js';

const g = globalThis;
const HASH = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' };

export function cleanSecret(s) { return String(s || '').toUpperCase().replace(/[\s=-]/g, ''); }
export function validSecret(s) { try { return base32Decode(cleanSecret(s)).length >= 10; } catch (e) { return false; } }

export async function hotpRaw(keyBytes, counter, algo, digits) {
  const key = await g.crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: HASH[algo] || 'SHA-1' }, false, ['sign']);
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) { msg[i] = c % 256; c = Math.floor(c / 256); }
  const h = new Uint8Array(await g.crypto.subtle.sign('HMAC', key, msg));
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  const code = String(bin % Math.pow(10, digits));
  return '0'.repeat(digits - code.length) + code;
}

// t = { secret (base32), algo: 'SHA1'|'SHA256'|'SHA512', digits, period }
export async function totpNow(t, nowMs) {
  const period = t.period || 30;
  const counter = Math.floor((nowMs === undefined ? Date.now() : nowMs) / 1000 / period);
  const code = await hotpRaw(base32Decode(cleanSecret(t.secret)), counter, t.algo || 'SHA1', t.digits || 6);
  const left = period - (Math.floor((nowMs === undefined ? Date.now() : nowMs) / 1000) % period);
  return { code, left, period };
}

// otpauth://totp/Issuer:account?secret=...&issuer=...&algorithm=SHA1&digits=6&period=30
export function parseOtpauth(uri) {
  const m = /^otpauth:\/\/totp\/([^?]*)\?(.*)$/i.exec(String(uri).trim());
  if (!m) return null;
  const label = decodeURIComponent(m[1]);
  const q = {};
  m[2].split('&').forEach((p) => { const i = p.indexOf('='); if (i > 0) q[p.slice(0, i).toLowerCase()] = decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' ')); });
  if (!q.secret || !validSecret(q.secret)) return null;
  const parts = label.split(':');
  const issuer = q.issuer || (parts.length > 1 ? parts[0] : '');
  const account = parts.length > 1 ? parts.slice(1).join(':').trim() : label;
  const algo = (q.algorithm || 'SHA1').toUpperCase().replace('-', '');
  const digits = parseInt(q.digits || '6', 10);
  const period = parseInt(q.period || '30', 10);
  if (!HASH[algo] || (digits !== 6 && digits !== 7 && digits !== 8) || !(period > 0 && period <= 300)) return null;
  return { secret: cleanSecret(q.secret), algo, digits, period, issuer, account };
}
