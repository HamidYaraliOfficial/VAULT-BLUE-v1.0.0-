// Password / passphrase generators. All randomness comes from crypto.getRandomValues.
import { randInt } from './crypto.js';
import { WORDS } from './wordlist.js';

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
export const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/~';
const AMBIG = '0O1lI|';

export const DEFAULT_GEN = { length: 20, lower: true, upper: true, digits: true, symbols: true, noAmbiguous: false, noRepeat: false, minDigits: 1, minSymbols: 1, startLetter: false, custom: '', exclude: '' };

function pool(s, o) {
  let r = s;
  if (o.noAmbiguous) r = r.split('').filter((c) => AMBIG.indexOf(c) < 0).join('');
  if (o.exclude) r = r.split('').filter((c) => o.exclude.indexOf(c) < 0).join('');
  return r;
}

function pick(str) { return str[randInt(str.length)]; }

export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = randInt(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}

export function charsetSize(o) {
  const p = [];
  if (o.lower) p.push(pool(LOWER, o));
  if (o.upper) p.push(pool(UPPER, o));
  if (o.digits) p.push(pool(DIGITS, o));
  if (o.symbols) p.push(pool(SYMBOLS, o));
  if (o.custom) p.push(pool(o.custom, o));
  return new Set(p.join('')).size;
}

export function genPassword(opt) {
  const o = Object.assign({}, DEFAULT_GEN, opt);
  const len = Math.max(4, Math.min(128, o.length | 0));
  const lo = pool(LOWER, o), up = pool(UPPER, o), di = pool(DIGITS, o), sy = pool(SYMBOLS, o), cu = pool(o.custom || '', o);
  const all = Array.from(new Set(((o.lower ? lo : '') + (o.upper ? up : '') + (o.digits ? di : '') + (o.symbols ? sy : '') + cu).split(''))).join('');
  if (!all) throw new Error('EMPTY_POOL');
  if (o.noRepeat && len > all.length) throw new Error('NOREPEAT_TOO_LONG');
  const used = {};
  const take = (set) => {
    for (let n = 0; n < 200; n++) { const c = pick(set); if (!o.noRepeat || !used[c]) { used[c] = 1; return c; } }
    throw new Error('NOREPEAT_TOO_LONG');
  };
  const out = [];
  if (o.lower && lo) out.push(take(lo));
  if (o.upper && up) out.push(take(up));
  const nd = o.digits && di ? Math.max(1, o.minDigits | 0) : 0;
  const ns = o.symbols && sy ? Math.max(1, o.minSymbols | 0) : 0;
  for (let i = 0; i < nd; i++) out.push(take(di));
  for (let i = 0; i < ns; i++) out.push(take(sy));
  if (out.length > len) out.length = len;
  while (out.length < len) out.push(take(all));
  shuffle(out);
  if (o.startLetter) {
    const isL = (c) => /[A-Za-z]/.test(c);
    if (!isL(out[0])) { const k = out.findIndex(isL); if (k > 0) { const t = out[0]; out[0] = out[k]; out[k] = t; } }
  }
  return out.join('');
}

export function passphraseEntropy(o) {
  return o.words * Math.log2(WORDS.length) + (o.number ? Math.log2(100) : 0) + (o.symbol ? Math.log2(SYMBOLS.length) : 0);
}

export function genPassphrase(opt) {
  const o = Object.assign({ words: 5, sep: '-', capitalize: true, number: false, symbol: false }, opt);
  const n = Math.max(3, Math.min(12, o.words | 0));
  const w = [];
  for (let i = 0; i < n; i++) {
    let x = WORDS[randInt(WORDS.length)];
    if (o.capitalize) x = x[0].toUpperCase() + x.slice(1);
    w.push(x);
  }
  let s = w.join(o.sep);
  if (o.number) s += o.sep + String(randInt(100));
  if (o.symbol) s += SYMBOLS[randInt(SYMBOLS.length)];
  return s;
}

export function entropyBits(o) { const sz = charsetSize(o); return sz > 1 ? Math.round(o.length * Math.log2(sz)) : 0; }
