// Screens: 2FA / health / vaults / backup / share / trash / audit / settings / more / help / about / privacy
import { h, fill, ic, toast, modal, confirmDlg, askText, busy, tick, copyText, strengthBar, ring, n, fmtDate, alertDlg } from './ui.js';
import { t, lang } from './i18n.js';
import * as st from './store.js';
import { app, go, back, tab, registerScreen, render, onLeave, lockNow, rerenderKeep } from './app.js';
import { TYPES, catLabel, itemSub, searchBlob } from './schema.js';
import { strength, analyze, scoreLevel } from './health.js';
import { totpNow } from './totp.js';
import { genPassword, genPassphrase, DEFAULT_GEN } from './gen.js';
import { itemRow, logo, ITEM_F } from './screens-a.js';
import { applyPrefs } from './theme.js';
import { idleReset } from './idle.js';

const clipSecs = () => st.session().settings.clipClear;
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : '1.0.0';

// ---------- Authenticator -------------------------------------------------------------------------------
registerScreen('auth', () => {
  let q = '';
  const list = h('div', { class: 'list' }); let cells = [];
  const its = () => st.allItems().filter((i) => i.totp && (!q || searchBlob(i).indexOf(q) >= 0)).sort((a, b) => (b.used || 0) - (a.used || 0));
  function draw() {
    cells = [];
    const arr = its();
    fill(list, arr.length ? arr.map((it) => {
      const code = h('div', { class: 'otp sm', dir: 'ltr' }, '------'); const rh = h('div', { class: 'otp-r' }); const c = { it, code, rh, last: '' }; cells.push(c);
      return h('div', { class: 'otp-row', role: 'button', tabindex: 0, onclick: () => go('detail', { id: it.id }) }, h('span', { class: 'tile' }, ic('clock', 22)),
        h('div', { class: 'ri-t' }, h('b', null, it.title), h('small', null, (it.totp.account || it.fields.username || ''))), code, rh,
        h('button', { class: 'icon-btn', 'aria-label': t('copy'), onclick: (e) => { e.stopPropagation(); copyText(c.last, t('totp_code'), true, 20); st.touchItem(it); } }, ic('copy', 20)));
    }) : h('div', { class: 'empty' }, ic('clock', 44), h('p', null, t('auth_empty')), h('button', { class: 'btn primary', onclick: () => go('edit', { type: 'totp' }) }, ic('plus', 18), t('add_totp'))));
    tickAll();
  }
  async function tickAll() {
    for (const c of cells) {
      const r = await totpNow(c.it.totp); c.last = r.code; const half = Math.ceil(r.code.length / 2);
      c.code.textContent = r.code.slice(0, half) + ' ' + r.code.slice(half); c.code.className = 'otp sm' + (r.left <= 5 ? ' warn' : '');
      fill(c.rh, ring(r.left / r.period, 40, r.left <= 5 ? 'bad' : 'good', h('small', null, n(r.left))));
    }
  }
  draw(); const iv = setInterval(tickAll, 1000); onLeave(() => clearInterval(iv));
  return { title: t('nav_auth'), tab: 'auth', nav: true, root: true,
    body: [h('input', { class: 'input search', type: 'search', placeholder: t('search_ph'), 'aria-label': t('search_ph'), oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); } }), list, h('p', { class: 'muted small center' }, t('auth_note'))],
    fab: h('button', { class: 'fab', 'aria-label': t('add_totp'), onclick: () => go('edit', { type: 'totp' }) }, ic('plus', 26)) };
});

// ---------- Health --------------------------------------------------------------------------------------------
function changeDlg(it) {
  const key = it.type === 'apikey' ? 'key' : 'password';
  let pw = genPassword(Object.assign({}, DEFAULT_GEN, { length: 22 }));
  const out = h('div', { class: 'res-pw', dir: 'ltr' }, pw);
  const cb = h('input', { type: 'checkbox' });
  const saveBtn = { label: t('save_new_pw'), kind: 'primary', disabled: true };
  const m = modal({ title: t('change_pw') + ': ' + it.title, body: h('div', null, h('p', { class: 'msg' }, t('change_steps')), out,
    h('div', { class: 'res-a' }, h('button', { class: 'btn sm', onclick: () => { pw = genPassword(Object.assign({}, DEFAULT_GEN, { length: 22 })); out.textContent = pw; } }, ic('refresh', 18), t('regenerate')), h('button', { class: 'btn sm', onclick: () => copyText(pw, t('password'), true, clipSecs()) }, ic('copy', 18), t('copy'))),
    h('label', { class: 'tog' }, h('span', null, t('i_changed')), cb, h('i', null))),
    actions: [{ label: t('cancel'), kind: 'ghost', onclick: (c) => c() }, { label: t('save_new_pw'), kind: 'primary', onclick: async (c) => { if (!cb.checked) { toast(t('tick_first'), 'bad'); return; } it.fields[key] = pw; await st.saveItem(it); await st.audit('fixed'); c(); toast(t('saved')); render(); } }] });
  return m;
}

registerScreen('health', () => {
  const items = st.allItems(); const A = analyze(items); const lv = scoreLevel(A.score);
  const last = st.session().settings.audit.filter((e) => e.e === 'scan').pop();
  if (!last || Date.now() - last.t > 86400000 || last.score !== A.score) st.audit('scan', { score: A.score });
  const ack = async (it, k) => { it.ack = it.ack || {}; it.ack[k] = true; await st.saveItem(it); toast(t('reviewed')); render(); };
  const secs = [
    ['weak', A.weak, 'bad', (x) => [h('button', { class: 'btn sm primary', onclick: () => changeDlg(x.item) }, t('change_pw')), h('button', { class: 'btn sm ghost', onclick: () => ack(x.item, 'weak') }, t('mark_reviewed'))]],
    ['dup', A.dup, 'bad', (x) => [h('span', { class: 'badge warn' }, t('shared_by', n(x.group))), h('button', { class: 'btn sm primary', onclick: () => changeDlg(x.item) }, t('change_pw')), h('button', { class: 'btn sm ghost', onclick: () => ack(x.item, 'dup') }, t('mark_reviewed'))]],
    ['similar', A.similar, 'warn', (x) => [h('button', { class: 'btn sm primary', onclick: () => changeDlg(x.item) }, t('change_pw'))]],
    ['old', A.old, 'warn', (x) => [h('button', { class: 'btn sm primary', onclick: () => changeDlg(x.item) }, t('change_pw'))]],
    ['noTotp', A.noTotp, 'info', (x) => [h('button', { class: 'btn sm', onclick: () => go('edit', { id: x.item.id }) }, t('add_totp')), h('button', { class: 'btn sm ghost', onclick: () => ack(x.item, 'totp') }, t('mark_reviewed'))]],
    ['incomplete', A.incomplete, 'info', (x) => [h('span', { class: 'badge' }, t(x.why === 'user' ? 'no_user' : 'no_pw')), h('button', { class: 'btn sm', onclick: () => go('edit', { id: x.item.id }) }, t('edit'))]],
    ['http', A.http, 'warn', (x) => [h('button', { class: 'btn sm', onclick: () => go('edit', { id: x.item.id }) }, t('edit'))]],
    ['reminders', A.reminders, 'info', (x) => [h('button', { class: 'btn sm', onclick: () => go('detail', { id: x.item.id }) }, t('open')), h('button', { class: 'btn sm ghost', onclick: async () => { x.item.remindAt = 0; await st.saveItem(x.item); render(); } }, t('done'))]],
  ];
  const sections = secs.filter((s) => s[1].length).map((s) => h('details', { class: 'card acc ' + s[2], open: true },
    h('summary', null, h('b', null, t('h_' + s[0])), h('span', { class: 'badge ' + s[2] }, n(s[1].length))),
    h('p', { class: 'muted small' }, t('h_' + s[0] + '_d')),
    s[1].map((x) => h('div', { class: 'hrow' }, h('button', { class: 'link-t', onclick: () => go('detail', { id: x.item.id }) }, x.item.title || t('untitled')), h('div', { class: 'hrow-a' }, s[3](x))))));
  return { title: t('health_center'), body: [
    h('section', { class: 'hero ' + lv }, ring(A.score === null ? 0 : A.score / 100, 110, lv, h('div', { class: 'ring-n' }, A.score === null ? '–' : h('b', null, n(A.score)))), h('div', { class: 'hero-t' }, h('small', null, t('sec_score')), h('b', null, A.score === null ? t('sc_none') : t('sc_' + lv)), h('small', null, t('scan_local')))),
    A.score === null ? h('div', { class: 'empty' }, h('p', null, t('empty_vault'))) : h('div', { class: 'card' }, h('b', null, t('score_how')), h('p', { class: 'muted small' }, t('score_how_d')),
      A.factors.map((f) => h('div', { class: 'kv' }, h('span', null, t('h_' + f.id)), h('span', null, h('b', { class: f.loss ? 'lv1' : 'lv4' }, f.loss ? '−' + n(Math.round(f.loss * 10) / 10) : n(0)), h('small', { class: 'muted' }, ' / ' + n(f.max)))))),
    A.score !== null && !sections.length ? h('div', { class: 'ok-box' }, ic('shieldcheck', 24), h('div', null, t('all_good'))) : null,
    sections,
    h('button', { class: 'btn ghost block', onclick: () => go('breach') }, ic('globe', 18), t('breach_title'))] };
});

registerScreen('breach', () => ({ title: t('breach_title'), body: h('div', { class: 'form' }, h('div', { class: 'card' }, h('p', { class: 'msg' }, t('breach_d1')), h('p', { class: 'msg' }, t('breach_d2')), h('button', { class: 'btn primary block', onclick: () => go('health', {}, true) }, ic('activity', 18), t('breach_run')))) }));

// ---------- Vaults ----------------------------------------------------------------------------------------
function vaultDlg(v) {
  const o = { name: v ? v.name : '', color: v ? v.color : st.VAULT_COLORS[0], icon: v ? v.icon : 'shield' };
  const name = h('input', { class: 'input', value: o.name, autocomplete: 'off', 'aria-label': t('vault_name'), oninput: (e) => { o.name = e.target.value; } });
  const cols = h('div', { class: 'chips' }); const icos = h('div', { class: 'chips' });
  const draw = () => {
    fill(cols, st.VAULT_COLORS.map((c) => h('button', { class: 'swatch' + (o.color === c ? ' on' : ''), style: 'background:' + c, 'aria-label': c, onclick: () => { o.color = c; draw(); } })));
    fill(icos, st.VAULT_ICONS.map((c) => h('button', { class: 'chip' + (o.icon === c ? ' on' : ''), 'aria-label': c, onclick: () => { o.icon = c; draw(); } }, ic(c, 20))));
  };
  draw();
  modal({ title: v ? t('edit_vault') : t('new_vault'), body: h('div', null, h('label', { class: 'lbl' }, t('vault_name')), name, h('label', { class: 'lbl' }, t('color')), cols, h('label', { class: 'lbl' }, t('icon')), icos),
    actions: [{ label: t('cancel'), kind: 'ghost', onclick: (c) => c() }, { label: t('save'), kind: 'primary', onclick: async (c) => {
      if (!o.name.trim()) { toast(t('required'), 'bad'); return; }
      if (v) await st.editVault(v.id, { name: o.name.trim(), color: o.color, icon: o.icon }); else await st.addVault(o.name.trim(), o.color, o.icon);
      c(); render(); } }] });
}
registerScreen('vaults', () => {
  const sess = st.session();
  return { title: t('vaults'), actions: [h('button', { class: 'icon-btn', 'aria-label': t('new_vault'), onclick: () => vaultDlg(null) }, ic('plus', 22))],
    body: [h('p', { class: 'muted small' }, t('vaults_d')), h('div', { class: 'list' }, sess.vaults.map((v) => h('div', { class: 'row-item static' },
      h('span', { class: 'tile', style: 'background:' + v.color + '22;color:' + v.color }, ic(v.icon, 22)), h('span', { class: 'ri-t' }, h('b', null, v.name), h('small', null, t('n_items', n(v.items.filter((i) => !i.trashedAt).length)))),
      h('button', { class: 'icon-btn', 'aria-label': t('edit'), onclick: () => vaultDlg(v) }, ic('edit', 20)),
      h('button', { class: 'icon-btn', 'aria-label': t('delete'), onclick: async () => {
        if (sess.vaults.length < 2) { toast(t('last_vault'), 'bad'); return; }
        if (!(await confirmDlg(t('del_vault_q', v.name, n(v.items.length)), t('delete'), true))) return;
        const pw = await askText(t('reauth'), t('master_pw'), { secret: true, desc: t('reauth_del'), validate: (x) => (x ? '' : t('required')) }); if (!pw) return;
        const done = busy(t('unlocking')); await tick();
        try { await st.verifyMaster(pw); await st.deleteVault(v.id); if (ITEM_F.vault === v.id) ITEM_F.vault = ''; done(); render(); } catch (e) { done(); toast(t('bad_master'), 'bad'); }
      } }, ic('trash', 20)))))] };
});

// ---------- Backup / Restore --------------------------------------------------------------------------------
function pwPair() {
  const a = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', spellcheck: 'false', 'aria-label': t('backup_pw') });
  const b = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', spellcheck: 'false', 'aria-label': t('confirm_pw') });
  const meter = h('div');
  a.addEventListener('input', () => { fill(meter, a.value ? strengthBar(strength(a.value).score) : null); });
  return { a, b, meter, valid() { const s = strength(a.value); if (a.value.length < 10 || s.score < 3) return t('pw_weak'); if (a.value !== b.value) return t('pw_mismatch'); return ''; } };
}
function resultBox(text, info) {
  const ta = h('textarea', { class: 'input mono', rows: 5, readOnly: true, dir: 'ltr', 'aria-label': t('backup_text') }); ta.value = text;
  return h('div', { class: 'card ok-card' }, h('b', null, t('backup_ready')), h('p', { class: 'ok-msg' }, info), ta, h('p', { class: 'muted small' }, t('size_kb', n(Math.max(1, Math.round(text.length / 1024))))),
    h('button', { class: 'btn primary block', onclick: () => { copyText(text, t('backup_text'), false); ta.select(); } }, ic('copy', 18), t('copy_backup')), h('p', { class: 'muted small' }, t('backup_store')));
}
registerScreen('backup', () => {
  const sess = st.session(); const sel = new Set(sess.vaults.map((v) => v.id)); let trash = false;
  const P = pwPair(); const out = h('div'); const err = h('div', { class: 'err' });
  const make = async () => {
    err.textContent = ''; const m = P.valid(); if (m) { err.textContent = m; return; }
    if (!sel.size) { err.textContent = t('pick_vault'); return; }
    const done = busy(t('encrypting')); await tick();
    try {
      const payload = st.buildBackupPayload(Array.from(sel), trash); const exp = st.countPayload(payload);
      const text = await st.exportPackage(P.a.value, payload);
      await tick(); const back2 = st.countPayload(await st.readPackage(text, P.a.value));
      if (back2.items !== exp.items || back2.vaults !== exp.vaults) throw new Error('VERIFY');
      await st.markBackup(); done(); fill(out, resultBox(text, t('verified', n(back2.vaults), n(back2.items)))); P.a.value = ''; P.b.value = '';
    } catch (e) { done(); err.textContent = t('err_generic') + ' ' + e.message; }
  };
  // restore
  const rt = h('textarea', { class: 'input mono', rows: 4, dir: 'ltr', placeholder: t('paste_backup'), 'aria-label': t('paste_backup'), spellcheck: 'false' });
  const rp = h('input', { class: 'input', type: 'password', autocomplete: 'off', 'aria-label': t('backup_pw') }); const rout = h('div'); const rerr = h('div', { class: 'err' });
  const check = async () => {
    rerr.textContent = ''; fill(rout); if (!rt.value.trim() || !rp.value) { rerr.textContent = t('required'); return; }
    const done = busy(t('decrypting')); await tick();
    try {
      const p = await st.readPackage(rt.value, rp.value); const c = st.countPayload(p); done();
      fill(rout, h('div', { class: 'card ok-card' }, h('p', { class: 'ok-msg' }, t('backup_valid', n(c.vaults), n(c.items), fmtDate(p.created, true))), h('p', { class: 'muted small' }, t('import_note')),
        h('button', { class: 'btn primary block', onclick: async () => { if (!(await confirmDlg(t('import_q', n(c.items))))) return; const k = await st.importPayload(p); await st.audit('import'); toast(t('imported', n(k))); rt.value = ''; rp.value = ''; render(); } }, ic('download', 18), t('import_btn'))));
    } catch (e) { done(); rerr.textContent = e.message === 'BAD_SECRET' ? t('bad_backup_pw') : t('bad_backup'); }
  };
  const S = sess.settings; const days = S.lastBackupAt ? fmtDate(S.lastBackupAt, true) : t('never');
  return { title: t('backup'), body: [
    h('div', { class: 'card' }, h('b', null, t('last_backup')), h('p', null, days), h('p', { class: 'muted small' }, t('backup_intro'))),
    h('div', { class: 'card' }, h('b', null, t('create_backup')),
      h('label', { class: 'lbl' }, t('vaults')), sess.vaults.map((v) => { const cb = h('input', { type: 'checkbox', checked: true, onchange: () => { if (cb.checked) sel.add(v.id); else sel.delete(v.id); } }); return h('label', { class: 'tog' }, h('span', null, v.name + ' (' + n(v.items.length) + ')'), cb, h('i', null)); }),
      h('label', { class: 'tog' }, h('span', null, t('incl_trash')), h('input', { type: 'checkbox', onchange: (e) => { trash = e.target.checked; } }), h('i', null)),
      h('label', { class: 'lbl' }, t('backup_pw')), P.a, P.meter, h('label', { class: 'lbl' }, t('confirm_pw')), P.b, err, h('p', { class: 'muted small' }, t('backup_pw_note')),
      h('button', { class: 'btn primary block', onclick: make }, ic('download', 18), t('create_backup'))), out,
    h('div', { class: 'card' }, h('b', null, t('restore_backup')), rt, h('label', { class: 'lbl' }, t('backup_pw')), rp, rerr, h('button', { class: 'btn block', onclick: check }, ic('shieldcheck', 18), t('check_backup')), rout)] };
});

// ---------- Secure share ---------------------------------------------------------------------------------------
registerScreen('share', () => {
  const items = st.allItems(); const sel = new Set(); const out = h('div'); const err = h('div', { class: 'err' });
  const pw = h('input', { class: 'input', dir: 'ltr', type: 'text', autocomplete: 'off', spellcheck: 'false', 'aria-label': t('share_pw') });
  pw.value = genPassphrase({ words: 4, sep: '-', capitalize: false });
  const make = async () => {
    err.textContent = ''; if (!sel.size) { err.textContent = t('pick_items'); return; } if (pw.value.length < 10) { err.textContent = t('pw_min', n(10)); return; }
    const done = busy(t('encrypting')); await tick();
    try { const arr = items.filter((i) => sel.has(i.id)); const text = await st.exportPackage(pw.value, st.buildSharePayload(arr)); await st.audit('share', { n: arr.length }); done(); fill(out, resultBox(text, t('shared_n', n(arr.length))), h('div', { class: 'warn-box' }, ic('alert', 20), h('div', null, t('share_warn')))); }
    catch (e) { done(); err.textContent = t('err_generic') + ' ' + e.message; }
  };
  return { title: t('share'), body: [h('p', { class: 'msg' }, t('share_intro')),
    h('div', { class: 'card' }, items.length ? items.map((i) => { const cb = h('input', { type: 'checkbox', onchange: () => { if (cb.checked) sel.add(i.id); else sel.delete(i.id); } }); return h('label', { class: 'tog' }, h('span', null, (i.title || t('untitled')) + ' · ' + t('type_' + i.type)), cb, h('i', null)); }) : h('p', { class: 'muted' }, t('empty_vault'))),
    h('label', { class: 'lbl' }, t('share_pw')), h('div', { class: 'with-btn' }, pw, h('button', { class: 'icon-btn', 'aria-label': t('regenerate'), onclick: () => { pw.value = genPassphrase({ words: 4, sep: '-', capitalize: false }); } }, ic('refresh', 20))),
    err, h('button', { class: 'btn primary block', onclick: make }, ic('share', 18), t('make_share')), out] };
});

// ---------- Trash ------------------------------------------------------------------------------------------------
registerScreen('trash', () => {
  const arr = st.allItems({ trash: true }).sort((a, b) => b.trashedAt - a.trashedAt);
  return { title: t('trash'), actions: arr.length ? [h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmDlg(t('empty_trash_q'), t('empty_trash'), true)) { for (const i of arr) await st.purgeItem(i); render(); } } }, t('empty_trash'))] : [],
    body: [h('p', { class: 'muted small' }, t('trash_d')), arr.length ? h('div', { class: 'list' }, arr.map((i) => h('div', { class: 'row-item static' }, h('span', { class: 'tile' }, ic(TYPES[i.type].icon, 22)), h('span', { class: 'ri-t' }, h('b', null, i.title), h('small', null, t('deleted_on', fmtDate(i.trashedAt)))),
      h('button', { class: 'btn sm', onclick: async () => { await st.restoreItem(i); toast(t('restored')); render(); } }, t('restore')),
      h('button', { class: 'icon-btn', 'aria-label': t('delete'), onclick: async () => { if (await confirmDlg(t('purge_q'), t('delete'), true)) { await st.purgeItem(i); render(); } } }, ic('trash', 20))))) : h('div', { class: 'empty' }, ic('trash', 44), h('p', null, t('trash_empty')))] };
});

// ---------- Audit timeline ------------------------------------------------------------------------------------------
registerScreen('audit', () => {
  const S = st.session().settings; const A = analyze(st.allItems());
  const ev = S.audit.slice().reverse();
  return { title: t('audit'), body: [
    h('div', { class: 'card' }, h('b', null, t('audit_now')), h('div', { class: 'kv' }, h('span', null, t('sec_score')), h('b', null, A.score === null ? '–' : n(A.score))), h('div', { class: 'kv' }, h('span', null, t('last_backup')), h('b', null, S.lastBackupAt ? fmtDate(S.lastBackupAt) : t('never'))),
      h('div', { class: 'kv' }, h('span', null, t('last_master')), h('b', null, fmtDate((S.audit.filter((e) => e.e === 'master').pop() || S.audit[0] || {}).t))), h('p', { class: 'muted small' }, t('audit_note'))),
    h('div', { class: 'timeline' }, ev.map((e) => h('div', { class: 'tl' }, h('i', null), h('div', null, h('b', null, t('ev_' + e.e) + (e.score !== undefined && e.score !== null ? ' · ' + n(e.score) : '') + (e.n ? ' · ' + n(e.n) : '')), h('small', { class: 'muted' }, fmtDate(e.t, true))))))] };
});

// ---------- Settings -------------------------------------------------------------------------------------------------------
function changeMasterDlg() {
  const o = h('input', { class: 'input', type: 'password', autocomplete: 'off', 'aria-label': t('old_pw') });
  const a = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', 'aria-label': t('new_pw') });
  const b = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', 'aria-label': t('confirm_pw') });
  const err = h('div', { class: 'err' });
  modal({ title: t('change_master'), sticky: false, body: h('div', null, h('label', { class: 'lbl' }, t('old_pw')), o, h('label', { class: 'lbl' }, t('new_pw')), a, h('label', { class: 'lbl' }, t('confirm_pw')), b, err),
    actions: [{ label: t('cancel'), kind: 'ghost', onclick: (c) => c() }, { label: t('change'), kind: 'primary', onclick: async (c) => {
      const s = strength(a.value); if (a.value.length < 10 || s.score < 3) { err.textContent = t('pw_weak'); return; } if (a.value !== b.value) { err.textContent = t('pw_mismatch'); return; }
      const done = busy(t('creating')); await tick();
      try { await st.changeMaster(o.value, a.value); done(); c(); toast(t('master_changed')); } catch (e) { done(); err.textContent = e.message === 'BAD_SECRET' ? t('bad_master') : t('err_generic'); }
    } }] });
}
async function regenRecovery() {
  if (!(await confirmDlg(t('rk_regen_q'), t('rk_regen'), true))) return;
  const pw = await askText(t('reauth'), t('master_pw'), { secret: true, validate: (x) => (x ? '' : t('required')) }); if (!pw) return;
  const done = busy(t('creating')); await tick();
  try { const key = await st.newRecoveryKey(pw); done(); st.setPrefs({ recoveryOk: false }); app.stack = [{ name: 'recovery', params: { key } }]; render(); } catch (e) { done(); toast(t('bad_master'), 'bad'); }
}
function catsDlg() {
  const S = st.session().settings; const box = h('div');
  const draw = () => fill(box, S.categories.map((c) => h('div', { class: 'code-row' }, h('span', null, catLabel(c)),
    h('div', { class: 'fld-a' }, h('button', { class: 'icon-btn', 'aria-label': t('edit'), onclick: async () => {
      const nv = await askText(t('rename'), t('category'), { value: catLabel(c), validate: (x) => (x.trim() ? '' : t('required')) }); if (!nv) return; const name = nv.trim();
      if (S.categories.indexOf(name) >= 0) { toast(t('exists'), 'bad'); return; }
      S.categories[S.categories.indexOf(c)] = name; for (const v of st.session().vaults) { let ch = false; v.items.forEach((i) => { if (i.category === c) { i.category = name; ch = true; } }); if (ch) await st.persistVault(v); }
      await st.persistSettings(); draw(); } }, ic('edit', 18)),
      h('button', { class: 'icon-btn', 'aria-label': t('delete'), onclick: async () => {
        if (S.categories.length < 2) return; if (!(await confirmDlg(t('del_cat_q'), t('delete'), true))) return;
        S.categories = S.categories.filter((x) => x !== c); const fb = S.categories.indexOf('other') >= 0 ? 'other' : S.categories[0];
        for (const v of st.session().vaults) { let ch = false; v.items.forEach((i) => { if (i.category === c) { i.category = fb; ch = true; } }); if (ch) await st.persistVault(v); }
        await st.persistSettings(); draw(); } }, ic('trash', 18))))));
  draw();
  modal({ title: t('categories'), body: h('div', null, box), actions: [{ label: t('add_cat'), kind: 'primary', onclick: async () => { const nv = await askText(t('add_cat'), t('category'), { validate: (x) => (x.trim() ? '' : t('required')) }); if (nv && S.categories.indexOf(nv.trim()) < 0) { S.categories.push(nv.trim()); await st.persistSettings(); draw(); } } }, { label: t('close'), kind: 'ghost', onclick: (c) => c() }] });
}

registerScreen('settings', () => {
  const S = st.session().settings; const P = st.getPrefs(); const kd = st.kdfInfo();
  const sel = (label, val, opts, set) => h('div', { class: 'set' }, h('label', null, label), h('select', { class: 'select', 'aria-label': label, onchange: async (e) => { await set(e.target.value); } }, opts.map((o) => h('option', { value: o[0], selected: String(o[0]) === String(val) }, o[1]))));
  const tog = (label, val, set) => h('label', { class: 'tog' }, h('span', null, label), h('input', { type: 'checkbox', checked: !!val, onchange: async (e) => { await set(e.target.checked); } }), h('i', null));
  const saveS = async () => { await st.persistSettings(); idleReset(); };
  const pref = (o, rr) => { st.setPrefs(o); applyPrefs(); if (rr) rerenderKeep(); };
  return { title: t('settings'), body: [
    h('h2', { class: 'sec' }, t('s_security')),
    h('div', { class: 'card' },
      sel(t('auto_lock'), S.autoLock, [[0, t('al_now')], [30, t('al_30s')], [60, t('al_1m')], [300, t('al_5m')], [900, t('al_15m')], [1800, t('al_30m')]], async (v) => { S.autoLock = parseInt(v, 10); await saveS(); }),
      tog(t('lock_bg'), S.lockOnBackground, async (v) => { S.lockOnBackground = v; await saveS(); }),
      sel(t('clip_clear'), S.clipClear, [[10, t('sec_n', n(10))], [30, t('sec_n', n(30))], [60, t('sec_n', n(60))], [0, t('never')]], async (v) => { S.clipClear = parseInt(v, 10); await saveS(); }),
      tog(t('allow_cvv'), S.allowCvv, async (v) => { S.allowCvv = v; await saveS(); }), S.allowCvv ? h('p', { class: 'err small' }, t('cvv_warn')) : null,
      h('button', { class: 'btn block', onclick: changeMasterDlg }, ic('key', 18), t('change_master')), h('button', { class: 'btn block', onclick: regenRecovery }, ic('shield', 18), t('rk_regen')),
      h('div', { class: 'kv' }, h('span', null, t('enc_status')), h('b', { dir: 'ltr' }, 'AES-256-GCM · PBKDF2-SHA256 · ' + n(kd ? kd.iter : 0) + ' it.'))),
    h('h2', { class: 'sec' }, t('s_appearance')),
    h('div', { class: 'card' },
      sel(t('theme'), P.theme, [['system', t('th_system')], ['light', t('th_light')], ['dark', t('th_dark')]], (v) => pref({ theme: v })),
      sel(t('accent'), P.accent, [['blue', t('ac_blue')], ['ocean', t('ac_ocean')], ['indigo', t('ac_indigo')], ['sky', t('ac_sky')]], (v) => pref({ accent: v })),
      sel(t('font_size'), P.font, [[0.9, t('fs_s')], [1, t('fs_m')], [1.15, t('fs_l')], [1.3, t('fs_xl')]], (v) => pref({ font: parseFloat(v) })),
      sel(t('language'), P.lang, [['fa', 'فارسی'], ['en', 'English']], (v) => pref({ lang: v }, true)),
      lang() === 'fa' ? sel(t('digits'), P.digits, [['fa', '۱۲۳'], ['latn', '123']], (v) => pref({ digits: v }, true)) : null),
    h('h2', { class: 'sec' }, t('s_data')),
    h('div', { class: 'card nopad' }, [['vaults', 'briefcase', 'vaults'], ['backup', 'download', 'backup'], ['share', 'share', 'share'], ['trash', 'trash', 'trash'], ['audit', 'history', 'audit']].map((x) => linkRow(x[1], t(x[2]), () => go(x[0]))), linkRow('folder', t('categories'), catsDlg)),
    h('div', { class: 'card nopad' }, linkRow('info', t('help'), () => go('help')), linkRow('shield', t('privacy'), () => go('privacy')), linkRow('user', t('about'), () => go('about')))] };
});
function linkRow(icon, label, fn) { return h('button', { class: 'link-row', onclick: fn }, ic(icon, 20), h('span', null, label), ic('chevron', 18)); }

registerScreen('more', () => ({ title: t('nav_more'), tab: 'more', nav: true, root: true, body: [
  h('div', { class: 'card nopad' }, [['health', 'activity', 'health_center'], ['vaults', 'briefcase', 'vaults'], ['backup', 'download', 'backup'], ['share', 'share', 'share'], ['trash', 'trash', 'trash'], ['audit', 'history', 'audit'], ['settings', 'settings', 'settings']].map((x) => linkRow(x[1], t(x[2]), () => go(x[0])))),
  h('div', { class: 'card nopad' }, linkRow('info', t('help'), () => go('help')), linkRow('shield', t('privacy'), () => go('privacy')), linkRow('user', t('about'), () => go('about'))),
  h('button', { class: 'btn danger block', onclick: () => lockNow() }, ic('lock', 18), t('emergency_lock'))] }));

registerScreen('help', () => ({ title: t('help'), body: [
  h('div', { class: 'card' }, h('b', null, t('help_how')), h('ul', { class: 'tips' }, ['h1', 'h2', 'h3', 'h4', 'h5'].map((k) => h('li', null, t('help_' + k))))),
  h('div', { class: 'card' }, h('b', null, t('lim_title')), h('p', { class: 'muted small' }, t('lim_intro')), h('ul', { class: 'tips' }, ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8'].map((k) => h('li', null, t('lim_' + k))))),
  h('div', { class: 'card' }, h('b', null, t('os_title')), h('ul', { class: 'tips' }, ['o1', 'o2', 'o3', 'o4'].map((k) => h('li', null, t('os_' + k)))))] }));
registerScreen('privacy', () => ({ title: t('privacy'), body: h('div', { class: 'card' }, ['p1', 'p2', 'p3', 'p4', 'p5'].map((k) => h('p', { class: 'msg' }, t('pv_' + k)))) }));
registerScreen('about', () => ({ title: t('about'), body: h('div', { class: 'welcome' }, logo(84), h('h1', { class: 'brand' }, 'VAULT BLUE'), h('p', { class: 'tagline' }, t('about_sub')),
  h('div', { class: 'card w100' }, h('div', { class: 'kv' }, h('span', null, t('version')), h('b', { dir: 'ltr' }, VERSION)), h('div', { class: 'kv' }, h('span', null, t('developers')), h('b', { dir: 'ltr' }, 'Hamid & Hamed Yarali')), h('div', { class: 'kv' }, h('span', null, ''), h('b', null, 'حمید و حامد یارعلی')), h('div', { class: 'kv' }, h('span', null, t('license')), h('b', null, 'MIT')),
    h('p', { class: 'muted small' }, t('about_libs')))) }));
