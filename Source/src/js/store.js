// Vault storage layer.
//   master password --PBKDF2--> KEK_m --AES-GCM--> Account Key (AK)
//   recovery key    --PBKDF2--> KEK_r --AES-GCM--> Account Key (AK)
//   AK seals: vault index (incl. per-vault wrapped Data Encryption Keys) and the settings blob
//   per-vault DEK seals the vault's records.
// Nothing sensitive is ever stored in plain text; the master password is never stored.
import * as C from './crypto.js';

const LS = () => globalThis.localStorage;
export const K = { meta: 'vb1.meta', index: 'vb1.index', settings: 'vb1.settings', prefs: 'vb1.prefs', vault: (id) => 'vb1.v.' + id };

export const DEFAULT_CATS = ['social', 'email', 'banking', 'shopping', 'work', 'education', 'cloud', 'gaming', 'websites', 'apps', 'wifi', 'servers', 'dev', 'personal', 'other'];
export const VAULT_COLORS = ['#1565D8', '#2979FF', '#7357D8', '#16A36A', '#F59E0B', '#DC3545'];
export const VAULT_ICONS = ['shield', 'briefcase', 'home', 'code', 'card', 'star'];

export const DEFAULT_SETTINGS = {
  autoLock: 60, lockOnBackground: true, clipClear: 30, allowCvv: false, categories: DEFAULT_CATS.slice(),
  profiles: [], lastBackupAt: 0, audit: [], iterHint: 0,
};
export const DEFAULT_PREFS = { lang: 'fa', theme: 'system', accent: 'blue', font: 1, digits: 'fa', onboarded: false };

let S = null; // unlocked session: { ak, vaults:[{id,name,color,icon,dek,wrapped,items}], settings }
export const session = () => S;
export const isUnlocked = () => !!S;
export const hasVault = () => !!LS().getItem(K.meta);
const uid = () => C.b64.e(C.rand(9)).replace(/[+/=]/g, 'x');
export const newId = uid;

export function getPrefs() { try { return Object.assign({}, DEFAULT_PREFS, JSON.parse(LS().getItem(K.prefs) || '{}')); } catch (e) { return Object.assign({}, DEFAULT_PREFS); } }
export function setPrefs(p) { LS().setItem(K.prefs, JSON.stringify(Object.assign(getPrefs(), p))); }
const readMeta = () => JSON.parse(LS().getItem(K.meta));
const writeMeta = (m) => LS().setItem(K.meta, JSON.stringify(m));
const put = (k, o) => LS().setItem(k, JSON.stringify(o));
const getj = (k) => { const s = LS().getItem(k); return s ? JSON.parse(s) : null; };

// ---- throttling of wrong attempts (defence in depth; the KDF is the real protection) ----------
export function throttle() {
  const t = getj('vb1.thr') || { n: 0, until: 0 };
  return { wait: Math.max(0, Math.ceil((t.until - Date.now()) / 1000)), n: t.n };
}
function failed() { const t = getj('vb1.thr') || { n: 0, until: 0 }; t.n++; if (t.n >= 5) t.until = Date.now() + Math.min(900, 30 * Math.pow(2, t.n - 5)) * 1000; put('vb1.thr', t); }
function okAttempt() { LS().removeItem('vb1.thr'); }

async function wrapAK(pass, akRaw, salt, iter, aad) {
  const kek = await C.kdf(pass, salt, iter);
  return C.seal(kek, akRaw, aad);
}

function bytesOf(o) { return C.toBytes(JSON.stringify(o)); }

async function persistIndex() {
  put(K.index, await C.sealJSON(S.ak, S.vaults.map((v) => ({ id: v.id, name: v.name, color: v.color, icon: v.icon, wrapped: v.wrapped })), 'vb1:index'));
}
export async function persistSettings() { put(K.settings, await C.sealJSON(S.ak, S.settings, 'vb1:settings')); }
export async function persistVault(v) { put(K.vault(v.id), await C.sealJSON(v.dek, { items: v.items }, 'vb1:vault:' + v.id)); }

async function newVault(name, color, icon) {
  const id = uid();
  const dekRaw = C.rand(32);
  const wrapped = await C.seal(S.ak, dekRaw, 'vb1:dek:' + id);
  const v = { id, name, color: color || VAULT_COLORS[0], icon: icon || 'shield', wrapped, dek: await C.importKey(dekRaw), items: [] };
  C.wipe(dekRaw);
  return v;
}

// Creates a new vault database. Returns the recovery key (shown once).
export async function create(master, opts = {}) {
  const iter = opts.iter || (await C.calibrate());
  const saltM = C.rand(16), saltR = C.rand(16);
  const akRaw = C.rand(32);
  const recovery = C.makeRecoveryKey();
  const meta = {
    v: 1, created: Date.now(), kdf: { alg: C.KDF_ALG, iter, salt: C.b64.e(saltM) },
    rkdf: { alg: C.KDF_ALG, iter, salt: C.b64.e(saltR) },
    wm: await wrapAK(master, akRaw, saltM, iter, 'vb1:ak:m'),
    wr: await wrapAK(C.normRecovery(recovery), akRaw, saltR, iter, 'vb1:ak:r'),
  };
  S = { ak: await C.importKey(akRaw), vaults: [], settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) };
  C.wipe(akRaw);
  S.settings.iterHint = iter;
  S.settings.audit.push({ t: Date.now(), e: 'created' });
  const v = await newVault(opts.vaultName || 'Personal', VAULT_COLORS[0], 'shield');
  S.vaults.push(v);
  writeMeta(meta);
  await persistIndex(); await persistSettings(); await persistVault(v);
  okAttempt();
  return recovery;
}

// mode: 'master' | 'recovery'
export async function unlock(secret, mode = 'master') {
  const meta = readMeta();
  if (!meta) throw new Error('NO_VAULT');
  const info = mode === 'recovery' ? meta.rkdf : meta.kdf;
  const pass = mode === 'recovery' ? C.normRecovery(secret) : secret;
  const kek = await C.kdf(pass, C.b64.d(info.salt), info.iter);
  let akRaw;
  try { akRaw = await C.open(kek, mode === 'recovery' ? meta.wr : meta.wm, mode === 'recovery' ? 'vb1:ak:r' : 'vb1:ak:m'); } catch (e) { failed(); throw new Error('BAD_SECRET'); }
  okAttempt();
  const ak = await C.importKey(akRaw);
  C.wipe(akRaw);
  try {
    const idx = await C.openJSON(ak, getj(K.index), 'vb1:index');
    const settings = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), await C.openJSON(ak, getj(K.settings), 'vb1:settings'));
    const vaults = [];
    for (const d of idx) {
      const dekRaw = await C.open(ak, d.wrapped, 'vb1:dek:' + d.id);
      const dek = await C.importKey(dekRaw); C.wipe(dekRaw);
      const data = await C.openJSON(dek, getj(K.vault(d.id)), 'vb1:vault:' + d.id);
      vaults.push({ id: d.id, name: d.name, color: d.color, icon: d.icon, wrapped: d.wrapped, dek, items: data.items });
    }
    S = { ak, vaults, settings };
  } catch (e) { throw new Error('CORRUPT'); }
  return true;
}

export function lock() { S = null; }

export function wipeAll() {
  const del = [];
  for (let i = 0; i < LS().length; i++) { const k = LS().key(i); if (k && k.indexOf('vb1.') === 0 && k !== K.prefs) del.push(k); }
  del.forEach((k) => LS().removeItem(k));
  S = null;
}

export const kdfInfo = () => { const m = readMeta(); return m ? m.kdf : null; };

async function unwrapWith(master) {
  const meta = readMeta();
  const kek = await C.kdf(master, C.b64.d(meta.kdf.salt), meta.kdf.iter);
  try { return { meta, akRaw: await C.open(kek, meta.wm, 'vb1:ak:m') }; } catch (e) { throw new Error('BAD_SECRET'); }
}

export async function changeMaster(oldPass, newPass, opts = {}) {
  const { meta, akRaw } = await unwrapWith(oldPass);
  const iter = opts.iter || (await C.calibrate());
  const salt = C.rand(16);
  meta.kdf = { alg: C.KDF_ALG, iter, salt: C.b64.e(salt) };
  meta.wm = await wrapAK(newPass, akRaw, salt, iter, 'vb1:ak:m');
  C.wipe(akRaw);
  writeMeta(meta);
  S.settings.audit.push({ t: Date.now(), e: 'master' });
  await persistSettings();
}

export async function newRecoveryKey(master, opts = {}) {
  const { meta, akRaw } = await unwrapWith(master);
  const iter = opts.iter || meta.kdf.iter;
  const salt = C.rand(16);
  const key = C.makeRecoveryKey();
  meta.rkdf = { alg: C.KDF_ALG, iter, salt: C.b64.e(salt) };
  meta.wr = await wrapAK(C.normRecovery(key), akRaw, salt, iter, 'vb1:ak:r');
  C.wipe(akRaw);
  writeMeta(meta);
  S.settings.audit.push({ t: Date.now(), e: 'recovery' });
  await persistSettings();
  return key;
}

export async function verifyMaster(pass) { const r = await unwrapWith(pass); C.wipe(r.akRaw); return true; }

// ---- vaults -----------------------------------------------------------------------------
export async function addVault(name, color, icon) { const v = await newVault(name, color, icon); S.vaults.push(v); await persistIndex(); await persistVault(v); return v; }
export async function editVault(id, patch) { const v = S.vaults.find((x) => x.id === id); Object.assign(v, patch); await persistIndex(); }
export async function deleteVault(id) {
  if (S.vaults.length < 2) throw new Error('LAST_VAULT');
  S.vaults = S.vaults.filter((v) => v.id !== id); LS().removeItem(K.vault(id)); await persistIndex();
}

// ---- items ------------------------------------------------------------------------------
export function newItem(type, vaultId) {
  const now = Date.now();
  return { id: uid(), type, vaultId, title: '', fields: {}, category: 'other', tags: [], fav: false, notes: '', created: now, updated: now, used: 0, trashedAt: 0, history: [], totp: null, codes: [], remindAt: 0, ack: {} };
}
export function allItems(opts = {}) {
  const out = [];
  S.vaults.forEach((v) => v.items.forEach((i) => { if (opts.trash ? i.trashedAt : !i.trashedAt) out.push(i); }));
  return out;
}
export const findItem = (id) => { for (const v of S.vaults) { const i = v.items.find((x) => x.id === id); if (i) return i; } return null; };
const vaultOf = (id) => S.vaults.find((v) => v.id === id);

export async function saveItem(item) {
  const v = vaultOf(item.vaultId);
  const ex = v.items.findIndex((x) => x.id === item.id);
  item.updated = Date.now();
  if (ex >= 0) {
    const old = v.items[ex];
    const oldPw = old.fields.password, newPw = item.fields.password;
    if (item.type === 'login' && oldPw && newPw !== oldPw) { item.history = [{ pw: oldPw, at: Date.now() }].concat(old.history || []).slice(0, 20); item.pwChanged = Date.now(); }
    else { item.history = old.history || item.history; if (old.pwChanged) item.pwChanged = old.pwChanged; }
    v.items[ex] = item;
  } else { item.pwChanged = item.created; v.items.unshift(item); }
  await persistVault(v);
  return item;
}
export async function touchItem(item) { item.used = Date.now(); await persistVault(vaultOf(item.vaultId)); }
export async function trashItem(item) { item.trashedAt = Date.now(); await persistVault(vaultOf(item.vaultId)); }
export async function restoreItem(item) { item.trashedAt = 0; await persistVault(vaultOf(item.vaultId)); }
export async function purgeItem(item) { const v = vaultOf(item.vaultId); v.items = v.items.filter((x) => x.id !== item.id); await persistVault(v); }
export async function moveItem(item, toId) {
  const from = vaultOf(item.vaultId), to = vaultOf(toId);
  from.items = from.items.filter((x) => x.id !== item.id); item.vaultId = toId; to.items.unshift(item);
  await persistVault(to); await persistVault(from);
}
export async function purgeExpiredTrash(days = 30) {
  const lim = Date.now() - days * 86400000;
  for (const v of S.vaults) { const n = v.items.length; v.items = v.items.filter((i) => !(i.trashedAt && i.trashedAt < lim)); if (v.items.length !== n) await persistVault(v); }
}
export async function audit(e, extra) { S.settings.audit.push(Object.assign({ t: Date.now(), e }, extra || {})); if (S.settings.audit.length > 200) S.settings.audit.shift(); await persistSettings(); }

// ---- encrypted backup / share -----------------------------------------------------------
// Format: "VBBK1:" + base64(JSON header+ciphertext). Header (format, KDF params) is bound as AAD.
export async function exportPackage(pass, payload, iter) {
  iter = iter || (await C.calibrate(600, 300000, 1000000));
  const salt = C.rand(16);
  const head = { f: 'vaultblue', v: 1, kdf: { alg: C.KDF_ALG, iter, salt: C.b64.e(salt) } };
  const key = await C.kdf(pass, salt, iter);
  const box = await C.seal(key, bytesOf(payload), JSON.stringify(head));
  return 'VBBK1:' + C.b64.e(C.toBytes(JSON.stringify({ h: head, b: box })));
}
export async function readPackage(text, pass) {
  let o;
  try { o = JSON.parse(C.fromBytes(C.b64.d(String(text).trim().replace(/^VBBK1:/, '').replace(/\s+/g, '')))); } catch (e) { throw new Error('BAD_FORMAT'); }
  if (!o || !o.h || o.h.f !== 'vaultblue' || o.h.v !== 1 || !o.b || !o.h.kdf || !(o.h.kdf.iter >= 1000 && o.h.kdf.iter <= 5000000)) throw new Error('BAD_FORMAT');
  const key = await C.kdf(pass, C.b64.d(o.h.kdf.salt), o.h.kdf.iter);
  let raw;
  try { raw = await C.open(key, o.b, JSON.stringify(o.h)); } catch (e) { throw new Error('BAD_SECRET'); }
  return JSON.parse(C.fromBytes(raw));
}
export function buildBackupPayload(vaultIds, includeTrash) {
  return {
    kind: 'backup', created: Date.now(),
    vaults: S.vaults.filter((v) => vaultIds.indexOf(v.id) >= 0).map((v) => ({ name: v.name, color: v.color, icon: v.icon, items: v.items.filter((i) => includeTrash || !i.trashedAt) })),
  };
}
export function buildSharePayload(items) { return { kind: 'share', created: Date.now(), vaults: [{ name: 'Shared', color: VAULT_COLORS[2], icon: 'star', items }] }; }
export function countPayload(p) { let n = 0; p.vaults.forEach((v) => { n += v.items.length; }); return { vaults: p.vaults.length, items: n }; }
// Imports always create NEW vaults - an existing vault is never overwritten.
export async function importPayload(p) {
  let n = 0;
  for (const pv of p.vaults) {
    const v = await addVault(pv.name + ' (' + new Date().toISOString().slice(0, 10) + ')', pv.color, pv.icon);
    v.items = pv.items.map((i) => Object.assign({}, i, { id: uid(), vaultId: v.id }));
    n += v.items.length;
    await persistVault(v);
  }
  return n;
}
export async function markBackup() { S.settings.lastBackupAt = Date.now(); await audit('backup'); }
