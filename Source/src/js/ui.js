// Tiny UI toolkit: element builder, icons, toast, modal dialogs, clipboard, formatting.
import { t, lang } from './i18n.js';
import { getPrefs } from './store.js';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    Object.keys(attrs).forEach((k) => {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'readOnly' || k === 'selected') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  kids.forEach((c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) add(el, c);
    else el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  });
}
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export const fill = (el, ...kids) => { clear(el); add(el, kids); return el; };

const P = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6z"/>',
  shieldcheck: '<path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.9 17.9A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18 18 0 0 1 5.1-5.9M9.9 5.1A10 10 0 0 1 12 5c7 0 11 7 11 7a18 18 0 0 1-2.2 3.2M1 1l22 22"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.8 1.2 6.9-6.2-3.2-6.2 3.2L7 14.1 2 9.3l6.9-1z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  note: '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 13h8M8 17h6"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 20h.01"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M14 10h4M14 14h4M6 16c.5-1.5 5.5-1.5 6 0"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  more: '<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
};
export function ic(name, size, cls) {
  const s = document.createElement('span');
  s.className = 'ic' + (cls ? ' ' + cls : '') + (name === 'back' || name === 'chevron' ? ' flip' : '');
  const z = size || 22;
  const fillAttr = name === 'star' && cls && cls.indexOf('on') >= 0 ? 'currentColor' : 'none';
  s.innerHTML = '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" fill="' + fillAttr + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.info) + '</svg>';
  return s;
}

// ---- formatting ------------------------------------------------------------------------------
const FA = '۰۱۲۳۴۵۶۷۸۹';
export function n(x) {
  const s = String(x);
  if (lang() === 'fa' && getPrefs().digits === 'fa') return s.replace(/[0-9]/g, (d) => FA[d]);
  return s;
}
export function fmtDate(ts, time) {
  if (!ts) return '-';
  const fa = lang() === 'fa';
  const nu = fa && getPrefs().digits === 'fa' ? '' : '-nu-latn';
  try {
    const o = { year: 'numeric', month: fa ? 'long' : 'short', day: 'numeric' };
    if (time) { o.hour = '2-digit'; o.minute = '2-digit'; }
    return new Intl.DateTimeFormat(fa ? 'fa-IR-u-ca-persian' + nu : 'en-GB', o).format(ts);
  } catch (e) { return new Date(ts).toISOString().slice(0, time ? 16 : 10).replace('T', ' '); }
}
export function fmtDuration(sec) {
  if (!isFinite(sec) || sec > 3.15e9) return t('dur_forever');
  const u = [[60, 'dur_s'], [3600, 'dur_m'], [86400, 'dur_h'], [2592000, 'dur_d'], [31536000, 'dur_mo'], [3153600000, 'dur_y']];
  if (sec < 1) return t('dur_instant');
  let prev = 1, key = 'dur_s';
  for (let i = 0; i < u.length; i++) { if (sec < u[i][0]) break; prev = u[i][0]; key = u[i + 1] ? u[i + 1][1] : 'dur_c'; }
  const v = Math.round(sec / prev);
  return n(v) + ' ' + t(key);
}

// ---- toast ------------------------------------------------------------------------------------
export function toast(msg, kind) {
  const host = document.getElementById('toast');
  if (!host) return;
  const el = h('div', { class: 'toast' + (kind ? ' ' + kind : ''), role: 'status' }, msg);
  host.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2600);
}

// ---- modals -----------------------------------------------------------------------------------
export const modals = [];
export function modal(opt) {
  const host = document.getElementById('modals');
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' });
  const wrap = h('div', { class: 'scrim', onclick: (e) => { if (e.target === wrap && !opt.sticky) close(); } }, box);
  const m = { close };
  function close(result) {
    const i = modals.indexOf(m);
    if (i >= 0) modals.splice(i, 1);
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    if (opt.onclose) opt.onclose(result);
  }
  const head = h('div', { class: 'sheet-h' }, h('h3', null, opt.title || ''), opt.sticky ? null : h('button', { class: 'icon-btn', 'aria-label': t('close'), onclick: () => close() }, ic('x', 20)));
  box.appendChild(head);
  const body = h('div', { class: 'sheet-b' });
  add(body, [typeof opt.body === 'function' ? opt.body(close) : opt.body]);
  box.appendChild(body);
  if (opt.actions && opt.actions.length) {
    box.appendChild(h('div', { class: 'sheet-a' }, opt.actions.map((a) => h('button', { class: 'btn ' + (a.kind || ''), disabled: a.disabled, onclick: () => a.onclick(close) }, a.label))));
  }
  host.appendChild(wrap);
  modals.push(m);
  return m;
}
export function closeAllModals() { while (modals.length) modals[modals.length - 1].close(); }

export function confirmDlg(msg, okLabel, danger, title) {
  return new Promise((res) => {
    let done = false;
    const fin = (v, close) => { done = true; close(); res(v); };
    modal({ title: title || t('confirm'), body: h('p', { class: 'msg' }, msg), onclose: () => { if (!done) res(false); }, actions: [
      { label: t('cancel'), kind: 'ghost', onclick: (c) => fin(false, c) },
      { label: okLabel || t('ok'), kind: danger ? 'danger' : 'primary', onclick: (c) => fin(true, c) }] });
  });
}
export function alertDlg(msg, title) {
  return new Promise((res) => { modal({ title: title || t('notice'), body: h('p', { class: 'msg' }, msg), onclose: () => res(), actions: [{ label: t('ok'), kind: 'primary', onclick: (c) => c() }] }); });
}
export function askText(title, label, opts = {}) {
  return new Promise((res) => {
    let done = false;
    const inp = h('input', { class: 'input', type: opts.secret ? 'password' : 'text', value: opts.value || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': label });
    const err = h('div', { class: 'err' });
    const submit = (close) => {
      const v = inp.value;
      if (opts.validate) { const m = opts.validate(v); if (m) { err.textContent = m; return; } }
      done = true; close(); res(v);
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const m = modals[modals.length - 1]; if (m) submit(m.close); } });
    const mm = modal({ title, body: h('div', null, opts.desc ? h('p', { class: 'msg' }, opts.desc) : null, h('label', { class: 'lbl' }, label), inp, err), onclose: () => { if (!done) res(null); },
      actions: [{ label: t('cancel'), kind: 'ghost', onclick: (c) => { done = true; c(); res(null); } }, { label: opts.ok || t('ok'), kind: opts.danger ? 'danger' : 'primary', onclick: submit }] });
    setTimeout(() => inp.focus(), 60);
    return mm;
  });
}

let busyN = 0;
export const isBusy = () => busyN > 0;
export function busy(msg) {
  busyN++;
  const el = h('div', { class: 'busy', role: 'alert' }, h('div', { class: 'spin' }), h('div', null, msg || t('working')));
  document.getElementById('modals').appendChild(el);
  let finished = false;
  return () => { if (finished) return; finished = true; busyN--; if (el.parentNode) el.parentNode.removeChild(el); };
}
export const tick = () => new Promise((r) => setTimeout(r, 30)); // let the browser paint before heavy work

// ---- clipboard --------------------------------------------------------------------------------
let clipTimer = 0;
function legacyCopy(text) {
  const ta = h('textarea', { 'aria-hidden': 'true', readOnly: true });
  ta.value = text; ta.className = 'offscreen';
  document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  document.body.removeChild(ta); return ok;
}
async function writeClip(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fall through */ }
  return legacyCopy(text);
}
export async function copyText(text, label, sensitive, clearSecs) {
  const ok = await writeClip(text);
  if (!ok) { toast(t('copy_fail'), 'bad'); return; }
  if (sensitive && clearSecs > 0) {
    clearTimeout(clipTimer);
    clipTimer = setTimeout(() => { writeClip(' '); }, clearSecs * 1000);
    toast(t('copied_clear', label, n(clearSecs)));
  } else toast(t('copied', label));
}
export function clearClipboardNow() { clearTimeout(clipTimer); writeClip(' '); }

export function strengthBar(score) {
  const cls = ['s0', 's1', 's2', 's3', 's4'][score] || 's0';
  return h('div', { class: 'sbar ' + cls, role: 'img', 'aria-label': t('str_' + score) }, [0, 1, 2, 3].map((i) => h('i', { class: i < Math.max(1, score) ? 'on' : '' })));
}
export function ring(frac, size, cls, inner) {
  const r = 44, c = 2 * Math.PI * r;
  const w = h('div', { class: 'ring ' + (cls || ''), style: 'width:' + size + 'px;height:' + size + 'px' });
  w.innerHTML = '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '"><circle class="rt" cx="50" cy="50" r="' + r + '" fill="none" stroke-width="8"/><circle class="rv" cx="50" cy="50" r="' + r + '" fill="none" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + (c * Math.max(0, Math.min(1, frac))).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 50 50)"/></svg>';
  if (inner) { const i = h('div', { class: 'ring-in' }, inner); w.appendChild(i); }
  return w;
}
