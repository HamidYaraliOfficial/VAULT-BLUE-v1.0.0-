// Password Health Center - everything is computed on the device from the decrypted vault.
import zxcvbn from 'zxcvbn';

const cache = new Map();
export function strength(pw, extra) {
  const key = pw + '\u0000' + (extra || []).join('|');
  if (cache.has(key)) return cache.get(key);
  const r = zxcvbn(String(pw).slice(0, 100), (extra || []).filter(Boolean));
  const out = { score: r.score, guessesLog10: r.guesses_log10, seconds: r.crack_times_seconds.offline_slow_hashing_1e4_per_second, patterns: r.sequence.map((s) => s.pattern) };
  if (cache.size > 2000) cache.clear();
  cache.set(key, out);
  return out;
}
export const clearStrengthCache = () => cache.clear();
export const entropyFromGuesses = (s) => Math.round(s.guessesLog10 * 3.3219);

function hostOf(u) { const m = /^[a-z]+:\/\/([^/?#:]+)/i.exec(u || ''); return m ? m[1] : ''; }
export { hostOf };

const norm = (p) => String(p).toLowerCase().replace(/[^a-z\u0600-\u06ff]/g, '');
const YEAR = 365 * 86400000;

// items: live (non-trashed) items. Returns issue lists + explainable score.
export function analyze(items, now = Date.now()) {
  const logins = items.filter((i) => i.type === 'login' || i.type === 'wifi' || i.type === 'apikey');
  const pwOf = (i) => (i.fields && (i.fields.password || i.fields.key || i.fields.secret)) || '';
  const withPw = logins.filter((i) => pwOf(i));
  const issues = []; // {id, kind, sev}
  const weak = [], dup = [], similar = [], old = [], noTotp = [], incomplete = [], http = [], reminders = [];
  const groups = {}; const sims = {};
  withPw.forEach((i) => {
    const p = pwOf(i);
    (groups[p] = groups[p] || []).push(i);
    const n = norm(p); if (n.length >= 6) (sims[n] = sims[n] || []).push(i);
  });
  withPw.forEach((i) => {
    if (i.ack && i.ack.weak) return;
    const f = i.fields;
    const s = strength(pwOf(i), [i.title, f.username, f.email, hostOf(f.url)]);
    if (s.score < 3) weak.push({ item: i, score: s.score });
  });
  Object.keys(groups).forEach((p) => { if (groups[p].length > 1) groups[p].forEach((i) => { if (!(i.ack && i.ack.dup)) dup.push({ item: i, group: groups[p].length }); }); });
  const dupIds = new Set(dup.map((d) => d.item.id));
  Object.keys(sims).forEach((n) => {
    const arr = sims[n];
    if (arr.length > 1 && new Set(arr.map((i) => pwOf(i))).size > 1) arr.forEach((i) => { if (!dupIds.has(i.id)) similar.push({ item: i }); });
  });
  const weakIds = new Set(weak.map((w) => w.item.id));
  withPw.forEach((i) => { if (now - (i.pwChanged || i.created) > YEAR && weakIds.has(i.id)) old.push({ item: i }); });
  logins.filter((i) => i.type === 'login').forEach((i) => {
    if (!i.totp && !(i.ack && i.ack.totp) && i.fields.url) noTotp.push({ item: i });
    if (!i.fields.username && !i.fields.email) incomplete.push({ item: i, why: 'user' });
    else if (!pwOf(i)) incomplete.push({ item: i, why: 'pw' });
    if (/^http:\/\//i.test(i.fields.url || '')) http.push({ item: i });
  });
  items.forEach((i) => { if (i.remindAt && i.remindAt <= now) reminders.push({ item: i }); });

  const N = Math.max(1, logins.length);
  const f = [
    { id: 'weak', max: 40, n: weak.length, loss: logins.length ? 40 * weak.length / N : 0 },
    { id: 'dup', max: 25, n: dup.length, loss: logins.length ? 25 * dup.length / N : 0 },
    { id: 'totp', max: 10, n: noTotp.length, loss: logins.length ? 10 * noTotp.length / N : 0 },
    { id: 'incomplete', max: 5, n: incomplete.length, loss: logins.length ? 5 * incomplete.length / N : 0 },
    { id: 'http', max: 5, n: http.length, loss: logins.length ? 5 * http.length / N : 0 },
  ];
  const score = items.length === 0 ? null : Math.max(0, Math.round(100 - f.reduce((a, x) => a + x.loss, 0)));
  return { total: items.length, logins: logins.length, weak, dup, similar, old, noTotp, incomplete, http, reminders, factors: f, score, issues };
}

export function scoreLevel(s) { return s === null ? 'none' : s >= 80 ? 'good' : s >= 55 ? 'fair' : 'bad'; }
