// Screens: welcome / create / recovery / unlock / home / items / detail / edit
import { h, fill, ic, toast, modal, confirmDlg, askText, busy, tick, copyText, strengthBar, ring, n, fmtDate, alertDlg } from './ui.js';
import { t, lang, setLang } from './i18n.js';
import * as st from './store.js';
import { app, go, back, tab, registerScreen, render, onLeave, lockNow, rerenderKeep } from './app.js';
import { TYPES, TYPE_ORDER, NOTE_TPL, catLabel, itemSub, searchBlob, isSecretKind } from './schema.js';
import { strength, analyze, scoreLevel, hostOf } from './health.js';
import { totpNow, parseOtpauth, validSecret, cleanSecret } from './totp.js';
import { pickPassword } from './genui.js';
import { startIdle } from './idle.js';

const clipSecs = () => st.session().settings.clipClear;
const logo = (s) => { const d = h('div', { class: 'logo', style: 'width:' + s + 'px;height:' + s + 'px' }); d.innerHTML = '<svg viewBox="0 0 64 64" width="' + s + '" height="' + s + '"><rect width="64" height="64" rx="16" fill="#071F42"/><path d="M32 11l17 6v13c0 11-7 19-17 23-10-4-17-12-17-23V17z" fill="#fff"/><circle cx="32" cy="29" r="5" fill="#1565D8"/><path d="M30 32h4l1.5 10h-7z" fill="#1565D8"/></svg>'; return d; };
export { logo };

function pwField(inp, onToggle) {
  const eye = h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('show'), onclick: () => { const s = inp.type === 'password'; inp.type = s ? 'text' : 'password'; fill(eye, ic(s ? 'eyeoff' : 'eye', 20)); if (onToggle) onToggle(s); } }, ic('eye', 20));
  return h('div', { class: 'with-btn' }, inp, eye);
}

// ---------- welcome ------------------------------------------------------------------------
registerScreen('welcome', () => ({
  noHeader: true, cls: 'center-col',
  body: h('div', { class: 'welcome' }, logo(88), h('h1', { class: 'brand' }, 'VAULT BLUE'), h('p', { class: 'tagline' }, t('tagline')),
    h('div', { class: 'seg' }, [['fa', 'فارسی'], ['en', 'English']].map((x) => h('button', { class: lang() === x[0] ? 'on' : '', onclick: () => { setLang(x[0]); st.setPrefs({ lang: x[0] }); render(); } }, x[1]))),
    h('ul', { class: 'feat' }, ['w1', 'w2', 'w3', 'w4'].map((k) => h('li', null, ic('shieldcheck', 20), t(k)))),
    h('button', { class: 'btn primary block', onclick: () => go('create') }, t('start')),
    h('p', { class: 'muted small' }, t('credit')))
}));

// ---------- create master password -------------------------------------------------------------
registerScreen('create', () => {
  const p1 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', spellcheck: 'false', 'aria-label': t('master_pw') });
  const p2 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', spellcheck: 'false', 'aria-label': t('confirm_pw') });
  const meter = h('div'); const hint = h('div', { class: 'small muted' }); const err = h('div', { class: 'err', role: 'alert' });
  const btn = h('button', { class: 'btn primary block', disabled: true }, t('create_vault'));
  const check = () => {
    const v = p1.value; const s = v ? strength(v) : null;
    fill(meter, v ? [strengthBar(s.score), h('div', { class: 'kv' }, h('span', null, t('an_level')), h('b', { class: 'lv' + s.score }, t('str_' + s.score)))] : null);
    const ok = v.length >= 10 && s && s.score >= 3;
    hint.textContent = v && !ok ? (v.length < 10 ? t('pw_min', n(10)) : t('pw_weak')) : '';
    const match = v && v === p2.value;
    err.textContent = p2.value && !match ? t('pw_mismatch') : '';
    btn.disabled = !(ok && match);
  };
  p1.addEventListener('input', check); p2.addEventListener('input', check);
  btn.addEventListener('click', async () => {
    const pw = p1.value; if (btn.disabled) return;
    const done = busy(t('creating')); await tick();
    try { const key = await st.create(pw); p1.value = ''; p2.value = ''; done(); st.setPrefs({ recoveryOk: false }); app.stack = [{ name: 'recovery', params: { key } }]; startIdle(); render(); }
    catch (e) { done(); err.textContent = t('err_generic') + ' ' + e.message; }
  });
  return { title: t('create_title'), body: h('div', { class: 'form' },
    h('p', { class: 'msg' }, t('create_intro')),
    h('label', { class: 'lbl' }, t('master_pw')), pwField(p1), meter, hint,
    h('label', { class: 'lbl' }, t('confirm_pw')), pwField(p2), err,
    h('div', { class: 'warn-box' }, ic('alert', 20), h('div', null, t('no_backdoor'))), btn) };
});

registerScreen('recovery', ({ key }) => {
  const groups = key.split('-');
  const a = h('input', { class: 'input center', dir: 'ltr', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', 'aria-label': t('group_n', n(3)) });
  const b = h('input', { class: 'input center', dir: 'ltr', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', 'aria-label': t('group_n', n(7)) });
  const btn = h('button', { class: 'btn primary block', disabled: true }, t('confirm_saved'));
  const chk = () => { btn.disabled = !(a.value.trim().toUpperCase() === groups[2] && b.value.trim().toUpperCase() === groups[6]); };
  a.addEventListener('input', chk); b.addEventListener('input', chk);
  btn.addEventListener('click', () => { st.setPrefs({ recoveryOk: true }); app.stack = [{ name: 'home' }]; render(); });
  return { title: t('rk_title'), noHeader: false, root: true, body: h('div', { class: 'form' },
    h('p', { class: 'msg' }, t('rk_intro')),
    h('div', { class: 'rk', dir: 'ltr' }, groups.map((g) => h('span', null, g))),
    h('button', { class: 'btn block', onclick: () => copyText(key, t('rk_title'), true, 60) }, ic('copy', 18), t('copy')),
    h('div', { class: 'warn-box' }, ic('alert', 20), h('div', null, t('rk_warn'))),
    h('p', { class: 'msg' }, t('rk_confirm_intro')),
    h('div', { class: 'two' }, h('div', null, h('label', { class: 'lbl' }, t('group_n', n(3))), a), h('div', null, h('label', { class: 'lbl' }, t('group_n', n(7))), b)), btn) };
});

// ---------- unlock ---------------------------------------------------------------------------------
registerScreen('unlock', () => {
  let mode = 'master';
  const inp = h('input', { class: 'input big', type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const err = h('div', { class: 'err', role: 'alert' });
  const lbl = h('label', { class: 'lbl' });
  const modeBtn = h('button', { class: 'link', type: 'button' });
  const setMode = (m) => { mode = m; lbl.textContent = m === 'master' ? t('master_pw') : t('rk_title'); inp.setAttribute('aria-label', lbl.textContent); inp.value = ''; inp.type = m === 'master' ? 'password' : 'text'; inp.setAttribute('dir', m === 'master' ? '' : 'ltr'); modeBtn.textContent = m === 'master' ? t('use_recovery') : t('use_master'); err.textContent = ''; };
  modeBtn.addEventListener('click', () => setMode(mode === 'master' ? 'recovery' : 'master'));
  const go1 = async () => {
    const th = st.throttle();
    if (th.wait > 0) { err.textContent = t('wait_n', n(th.wait)); return; }
    if (!inp.value) return;
    const done = busy(t('unlocking')); await tick();
    try {
      await st.unlock(inp.value, mode); inp.value = ''; await st.purgeExpiredTrash(); done();
      app.stack = [{ name: 'home' }]; startIdle(); render();
    } catch (e) {
      done();
      const th2 = st.throttle();
      err.textContent = e.message === 'BAD_SECRET' ? (mode === 'master' ? t('bad_master') : t('bad_recovery')) + (th2.wait ? ' ' + t('wait_n', n(th2.wait)) : '') : e.message === 'CORRUPT' ? t('corrupt') : t('err_generic') + ' ' + e.message;
    }
  };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go1(); });
  setMode('master');
  const wipe = async () => {
    if (!(await confirmDlg(t('wipe_msg'), t('wipe_btn'), true, t('wipe_title')))) return;
    const v = await askText(t('wipe_title'), t('wipe_type'), { ok: t('wipe_btn'), danger: true, validate: (x) => (x.trim() === 'DELETE' ? '' : t('wipe_type')) });
    if (v) { st.wipeAll(); st.setPrefs({ recoveryOk: false }); app.stack = [{ name: 'welcome' }]; render(); }
  };
  return { noHeader: true, cls: 'center-col', body: h('div', { class: 'welcome unlock' }, logo(76), h('h1', { class: 'brand' }, 'VAULT BLUE'), h('p', { class: 'tagline' }, t('locked')),
    h('div', { class: 'form w100' }, lbl, pwField(inp), err, h('button', { class: 'btn primary block', onclick: go1 }, ic('unlock', 20), t('unlock')), modeBtn),
    h('button', { class: 'link danger', onclick: wipe }, t('wipe_link'))) };
});

// ---------- shared row -------------------------------------------------------------------------------
export function itemRow(it, weakIds) {
  const v = st.session().vaults.find((x) => x.id === it.vaultId);
  return h('button', { class: 'row-item', onclick: () => go('detail', { id: it.id }) },
    h('span', { class: 'tile', style: 'background:' + (v ? v.color : '#1565D8') + '22;color:' + (v ? v.color : '#1565D8') }, ic(TYPES[it.type].icon, 22)),
    h('span', { class: 'ri-t' }, h('b', null, it.title || t('untitled')), h('small', null, itemSub(it))),
    weakIds && weakIds.has(it.id) ? h('span', { class: 'badge warn', title: t('weak') }, ic('alert', 14)) : null,
    it.totp ? h('span', { class: 'badge', title: '2FA' }, ic('clock', 14)) : null,
    it.fav ? h('span', { class: 'star on' }, ic('star', 18, 'on')) : null);
}

// ---------- home -----------------------------------------------------------------------------------------
registerScreen('home', () => {
  const items = st.allItems(); const A = analyze(items); const S = st.session().settings;
  const lv = scoreLevel(A.score);
  const weakIds = new Set(A.weak.map((w) => w.item.id));
  const notes = items.filter((i) => i.type === 'note').length; const logins = items.filter((i) => i.type === 'login').length;
  const recent = items.slice().sort((a, b) => (b.used || b.updated) - (a.used || a.updated)).slice(0, 4);
  const favs = items.filter((i) => i.fav).slice(0, 4);
  const tile = (num, label, onclick, cls) => h('button', { class: 'stat ' + (cls || ''), onclick }, h('b', null, n(num)), h('span', null, label));
  const qa = (icon, label, fn) => h('button', { class: 'qa', onclick: fn }, h('span', null, ic(icon, 22)), h('small', null, label));
  const q = h('input', { class: 'input search', type: 'search', placeholder: t('search_ph'), 'aria-label': t('search_ph'), onkeydown: (e) => { if (e.key === 'Enter') { go('items', {}); } } });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { ITEM_F.q = q.value; tab('items'); } });
  const days = S.lastBackupAt ? Math.floor((Date.now() - S.lastBackupAt) / 86400000) : -1;
  return { title: t('app_name'), tab: 'home', nav: true, root: true,
    actions: [h('button', { class: 'icon-btn lockbtn', 'aria-label': t('emergency_lock'), onclick: () => lockNow() }, ic('lock', 22))],
    body: [
      st.getPrefs().recoveryOk === false ? h('button', { class: 'banner', onclick: () => go('settings') }, ic('alert', 20), h('span', null, t('rk_banner'))) : null,
      h('section', { class: 'hero ' + lv },
        ring(A.score === null ? 0 : A.score / 100, 120, lv, h('div', { class: 'ring-n' }, A.score === null ? ic('shield', 36) : h('b', null, n(A.score)))),
        h('div', { class: 'hero-t' }, h('small', null, t('sec_score')), h('b', null, A.score === null ? t('sc_none') : t('sc_' + lv)),
          h('button', { class: 'btn sm light', onclick: () => go('health') }, ic('activity', 16), t('health_center')))),
      q,
      h('div', { class: 'stats' }, tile(logins, t('passwords'), () => { ITEM_F.type = 'login'; tab('items'); }), tile(notes, t('notes'), () => { ITEM_F.type = 'note'; tab('items'); }),
        tile(A.weak.length, t('weak'), () => go('health'), A.weak.length ? 'warn' : ''), tile(A.dup.length, t('dups'), () => go('health'), A.dup.length ? 'warn' : ''),
        tile(A.noTotp.length, t('no_totp'), () => go('health'), ''), tile(A.reminders.length, t('reminders'), () => go('health'), A.reminders.length ? 'warn' : '')),
      h('div', { class: 'qas' }, qa('plus', t('add_pw'), () => go('edit', { type: 'login' })), qa('dice', t('nav_gen'), () => tab('gen')), qa('note', t('add_note'), () => go('edit', { type: 'note' })), qa('activity', t('health'), () => go('health')), qa('clock', t('nav_auth'), () => tab('auth'))),
      days < 0 || days > 30 ? h('button', { class: 'banner info', onclick: () => go('backup') }, ic('download', 20), h('span', null, days < 0 ? t('no_backup') : t('old_backup', n(days)))) : null,
      recent.length ? h('div', null, h('h2', { class: 'sec' }, t('recent')), h('div', { class: 'list' }, recent.map((i) => itemRow(i, weakIds)))) : h('div', { class: 'empty' }, ic('shield', 44), h('p', null, t('empty_vault')), h('button', { class: 'btn primary', onclick: () => go('edit', { type: 'login' }) }, ic('plus', 18), t('add_first'))),
      favs.length ? h('div', null, h('h2', { class: 'sec' }, t('favorites')), h('div', { class: 'list' }, favs.map((i) => itemRow(i, weakIds)))) : null,
    ] };
});

// ---------- items -------------------------------------------------------------------------------------------
export const ITEM_F = { q: '', type: '', cat: '', vault: '', sort: 'updated', fav: false, weak: false };

function addMenu() {
  modal({ title: t('add_new'), body: (close) => h('div', { class: 'menu' }, TYPE_ORDER.map((k) => h('button', { class: 'menu-i', onclick: () => { close(); go('edit', { type: k }); } }, h('span', { class: 'tile' }, ic(TYPES[k].icon, 22)), t('type_' + k)))) });
}

registerScreen('items', () => {
  const S = st.session().settings;
  const list = h('div', { class: 'list' }); const info = h('div', { class: 'muted small center' });
  const sel = (val, opts, set) => h('select', { class: 'select', onchange: (e) => { set(e.target.value); refresh(); } }, opts.map((o) => h('option', { value: o[0], selected: o[0] === val }, o[1])));
  const q = h('input', { class: 'input search', type: 'search', value: ITEM_F.q, placeholder: t('search_ph'), 'aria-label': t('search_ph'), autocomplete: 'off', oninput: (e) => { ITEM_F.q = e.target.value; refresh(true); } });
  const chips = h('div', { class: 'chips scroll' });
  function drawChips() {
    fill(chips, [['', t('all')]].concat(TYPE_ORDER.map((k) => [k, t('type_' + k)])).map((x) => h('button', { class: 'chip' + (ITEM_F.type === x[0] ? ' on' : ''), onclick: () => { ITEM_F.type = x[0]; drawChips(); refresh(); } }, x[1])),
      h('button', { class: 'chip' + (ITEM_F.fav ? ' on' : ''), onclick: () => { ITEM_F.fav = !ITEM_F.fav; drawChips(); refresh(); } }, '★ ' + t('favorites')),
      h('button', { class: 'chip' + (ITEM_F.weak ? ' on' : ''), onclick: () => { ITEM_F.weak = !ITEM_F.weak; drawChips(); refresh(); } }, t('weak')));
  }
  function refresh() {
    let arr = st.allItems();
    if (ITEM_F.vault) arr = arr.filter((i) => i.vaultId === ITEM_F.vault);
    if (ITEM_F.type) arr = arr.filter((i) => i.type === ITEM_F.type);
    if (ITEM_F.cat) arr = arr.filter((i) => i.category === ITEM_F.cat);
    if (ITEM_F.fav) arr = arr.filter((i) => i.fav);
    const weakIds = new Set(analyze(st.allItems()).weak.map((w) => w.item.id));
    if (ITEM_F.weak) arr = arr.filter((i) => weakIds.has(i.id));
    if (ITEM_F.q.trim()) { const k = ITEM_F.q.trim().toLowerCase(); arr = arr.filter((i) => searchBlob(i).indexOf(k) >= 0); }
    arr.sort((a, b) => ITEM_F.sort === 'name' ? (a.title || '').localeCompare(b.title || '') : ITEM_F.sort === 'used' ? (b.used || 0) - (a.used || 0) : b.updated - a.updated);
    fill(list, arr.map((i) => itemRow(i, weakIds)));
    fill(info, arr.length ? t('n_items', n(arr.length)) : h('div', { class: 'empty' }, ic('search', 40), h('p', null, t('no_results')), ITEM_F.q || ITEM_F.type || ITEM_F.cat || ITEM_F.fav || ITEM_F.weak ? h('button', { class: 'btn', onclick: () => { Object.assign(ITEM_F, { q: '', type: '', cat: '', fav: false, weak: false, vault: '' }); render(); } }, t('clear_filters')) : null));
  }
  drawChips(); refresh();
  return { title: t('nav_items'), tab: 'items', nav: true, root: true,
    body: [q, chips, h('div', { class: 'filters' },
      sel(ITEM_F.vault, [['', t('all_vaults')]].concat(st.session().vaults.map((v) => [v.id, v.name])), (v) => { ITEM_F.vault = v; }),
      sel(ITEM_F.cat, [['', t('all_cats')]].concat(S.categories.map((c) => [c, catLabel(c)])), (v) => { ITEM_F.cat = v; }),
      sel(ITEM_F.sort, [['updated', t('sort_updated')], ['used', t('sort_used')], ['name', t('sort_name')]], (v) => { ITEM_F.sort = v; })),
      list, info],
    fab: h('button', { class: 'fab', 'aria-label': t('add_new'), onclick: addMenu }, ic('plus', 26)) };
});

// ---------- detail ------------------------------------------------------------------------------------------
registerScreen('detail', ({ id }) => {
  const it = st.findItem(id);
  if (!it) return { title: '', body: h('div', { class: 'empty' }, h('p', null, t('not_found'))) };
  const def = TYPES[it.type];
  const rev = {}; let revTimer = 0;
  const card = h('div', { class: 'card' });
  const extra = h('div');
  const sess = st.session();
  const hide = () => { Object.keys(rev).forEach((k) => delete rev[k]); drawFields(); };
  const arm = () => { clearTimeout(revTimer); revTimer = setTimeout(hide, 20000); };
  onLeave(() => clearTimeout(revTimer));

  function fieldRow(key, label, val, secret, mono) {
    const shown = !secret || rev[key];
    return h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, label),
      h('div', { class: 'fld-v' + (mono || secret ? ' mono' : ''), dir: secret || mono ? 'ltr' : 'auto' }, shown ? val : '••••••••••'),
      h('div', { class: 'fld-a' },
        secret ? h('button', { class: 'icon-btn', 'aria-label': shown ? t('hide') : t('show'), onclick: () => { rev[key] = !rev[key]; if (rev[key]) arm(); drawFields(); } }, ic(shown ? 'eyeoff' : 'eye', 20)) : null,
        h('button', { class: 'icon-btn', 'aria-label': t('copy'), onclick: async () => { await copyText(val, label, !!secret, clipSecs()); st.touchItem(it); } }, ic('copy', 20))));
  }
  function drawFields() {
    const rows = [];
    def.f.forEach((d) => {
      const v = it.fields[d[0]]; if (!v) return;
      rows.push(fieldRow(d[0], t('f_' + d[0]), v, isSecretKind(d[1]), d[1] === 'url' || d[0] === 'username' || d[1] === 'email'));
    });
    if (it.notes) rows.push(h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, t('notes_f')), h('div', { class: 'fld-v pre' }, it.notes)));
    rows.push(h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, t('category')), h('div', { class: 'fld-v' }, catLabel(it.category))));
    if (it.tags && it.tags.length) rows.push(h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, t('tags')), h('div', { class: 'chips' }, it.tags.map((x) => h('span', { class: 'chip static' }, x)))));
    const v = sess.vaults.find((x) => x.id === it.vaultId);
    rows.push(h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, t('vault')), h('div', { class: 'fld-v' }, v ? v.name : '')));
    rows.push(h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, t('created')), h('div', { class: 'fld-v' }, fmtDate(it.created)), h('div', { class: 'fld-l sp' }, t('modified')), h('div', { class: 'fld-v' }, fmtDate(it.updated, true))));
    if (it.remindAt) rows.push(h('div', { class: 'fld' }, h('div', { class: 'fld-l' }, t('remind')), h('div', { class: 'fld-v' }, fmtDate(it.remindAt))));
    fill(card, rows);
    // codes
    const ex = [];
    if (it.codes && it.codes.length) {
      const left = it.codes.filter((c) => !c.used).length;
      ex.push(h('div', { class: 'card' }, h('div', { class: 'card-h' }, h('b', null, t('codes')), h('span', { class: 'badge' + (left <= 2 ? ' warn' : '') }, t('codes_left', n(left)))),
        left <= 2 ? h('p', { class: 'err small' }, t('codes_low')) : null,
        it.codes.map((c, i) => h('div', { class: 'code-row' + (c.used ? ' used' : '') },
          h('span', { class: 'mono', dir: 'ltr' }, rev.codes ? c.c : '••••-••••'),
          h('div', { class: 'fld-a' },
            h('button', { class: 'chip' + (c.used ? ' on' : ''), onclick: async () => { c.used = c.used ? 0 : Date.now(); await st.saveItem(it); drawFields(); } }, c.used ? t('used_on', fmtDate(c.used)) : t('mark_used')),
            h('button', { class: 'icon-btn', 'aria-label': t('copy'), onclick: () => copyText(c.c, t('codes'), true, clipSecs()) }, ic('copy', 18))))),
        h('button', { class: 'btn ghost sm', onclick: () => { rev.codes = !rev.codes; drawFields(); } }, ic(rev.codes ? 'eyeoff' : 'eye', 18), rev.codes ? t('hide') : t('show'))));
    }
    fill(extra, ex);
  }
  drawFields();
  // live TOTP
  const totpBox = h('div');
  if (it.totp) {
    const code = h('div', { class: 'otp', dir: 'ltr' }, '------'); const ringHost = h('div'); let last = '';
    const upd = async () => {
      const r = await totpNow(it.totp); last = r.code;
      const half = Math.ceil(r.code.length / 2);
      code.textContent = r.code.slice(0, half) + ' ' + r.code.slice(half);
      fill(ringHost, ring(r.left / r.period, 46, r.left <= 5 ? 'bad' : 'good', h('small', null, n(r.left))));
    };
    upd(); const iv = setInterval(upd, 1000); onLeave(() => clearInterval(iv));
    totpBox.appendChild(h('div', { class: 'card otp-card' }, h('div', null, h('div', { class: 'fld-l' }, t('totp_code')), code), ringHost,
      h('button', { class: 'icon-btn', 'aria-label': t('copy'), onclick: () => { copyText(last, t('totp_code'), true, 20); st.touchItem(it); } }, ic('copy', 22))));
  }
  const toggleFav = async () => { it.fav = !it.fav; await st.saveItem(it); render(); };
  const menu = () => modal({ title: it.title || t('untitled'), body: (close) => h('div', { class: 'menu' },
    h('button', { class: 'menu-i', onclick: async () => { close(); if (await confirmDlg(t('dup_q'))) { const c = JSON.parse(JSON.stringify(it)); c.id = st.newId(); c.title += ' ' + t('copy_suffix'); c.history = []; c.created = c.updated = Date.now(); await st.saveItem(c); toast(t('saved')); go('detail', { id: c.id }, true); } } }, ic('copy', 20), t('duplicate')),
    sess.vaults.length > 1 ? h('button', { class: 'menu-i', onclick: () => { close(); moveDlg(it); } }, ic('folder', 20), t('move_vault')) : null,
    it.type === 'login' && it.history && it.history.length ? h('button', { class: 'menu-i', onclick: () => { close(); historyDlg(it); } }, ic('history', 20), t('pw_history')) : null,
    h('button', { class: 'menu-i danger', onclick: async () => { close(); if (await confirmDlg(t('trash_q'), t('to_trash'), true)) { await st.trashItem(it); toast(t('moved_trash')); back(); } } }, ic('trash', 20), t('to_trash'))) });
  return { title: it.title || t('untitled'), actions: [
    h('button', { class: 'icon-btn', 'aria-label': t('favorite'), onclick: toggleFav }, ic('star', 22, it.fav ? 'on' : '')),
    h('button', { class: 'icon-btn', 'aria-label': t('edit'), onclick: () => go('edit', { id: it.id }) }, ic('edit', 22)),
    h('button', { class: 'icon-btn', 'aria-label': t('more'), onclick: menu }, ic('more', 22))],
    body: [h('div', { class: 'detail-h' }, h('span', { class: 'tile lg' }, ic(def.icon, 28)), h('div', null, h('b', null, t('type_' + it.type)), h('small', null, itemSub(it)))), totpBox, card, extra] };
});

function moveDlg(it) {
  const sess = st.session();
  modal({ title: t('move_vault'), body: (close) => h('div', { class: 'menu' }, sess.vaults.filter((v) => v.id !== it.vaultId).map((v) => h('button', { class: 'menu-i', onclick: async () => {
    close();
    const pw = await askText(t('reauth'), t('master_pw'), { secret: true, desc: t('reauth_move'), validate: (x) => (x ? '' : t('required')) });
    if (!pw) return;
    const done = busy(t('unlocking')); await tick();
    try { await st.verifyMaster(pw); await st.moveItem(it, v.id); done(); toast(t('moved')); render(); } catch (e) { done(); toast(t('bad_master'), 'bad'); }
  } }, h('span', { class: 'tile', style: 'background:' + v.color + '22;color:' + v.color }, ic(v.icon, 20)), v.name))) });
}
function historyDlg(it) {
  modal({ title: t('pw_history'), body: (close) => h('div', null, it.history.map((x) => {
    let shown = false; const val = h('span', { class: 'mono', dir: 'ltr' }, '••••••••');
    return h('div', { class: 'code-row' }, h('div', null, val, h('small', { class: 'muted' }, ' ' + fmtDate(x.at, true))),
      h('div', { class: 'fld-a' }, h('button', { class: 'icon-btn', onclick: () => { shown = !shown; val.textContent = shown ? x.pw : '••••••••'; } }, ic('eye', 18)),
        h('button', { class: 'btn sm', onclick: async () => { if (await confirmDlg(t('restore_pw_q'))) { it.fields.password = x.pw; await st.saveItem(it); close(); toast(t('saved')); render(); } } }, t('restore'))));
  })) });
}

// ---------- edit ----------------------------------------------------------------------------------------------
registerScreen('edit', ({ id, type, draft }) => {
  const sess = st.session(); const S = sess.settings;
  const existing = id ? st.findItem(id) : null;
  const isNew = !existing;
  const w = existing ? JSON.parse(JSON.stringify(existing)) : st.newItem(type, ITEM_F.vault || sess.vaults[0].id);
  if (isNew && draft) Object.assign(w.fields, draft);
  const def = TYPES[w.type];
  const err = h('div', { class: 'err', role: 'alert' });
  const inpt = (key, kind, label, opt = {}) => {
    const secret = isSecretKind(kind);
    const multi = kind === 'multi' || kind === 'secretmulti';
    const el = multi ? h('textarea', { class: 'input', rows: 3, dir: 'ltr', autocomplete: 'off', spellcheck: 'false' }) : h('input', { class: 'input', type: secret ? 'password' : 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', dir: kind === 'url' || kind === 'email' || secret ? 'ltr' : null, placeholder: kind === 'date' ? 'YYYY-MM-DD' : '' , 'aria-label': label });
    el.value = w.fields[key] || '';
    const meter = h('div');
    el.addEventListener('input', () => {
      w.fields[key] = el.value;
      if (key === 'password' && w.type === 'login' && el.value) { const s = strength(el.value, [w.title, w.fields.username, hostOf(w.fields.url)]); fill(meter, strengthBar(s.score), h('small', { class: 'lv' + s.score }, t('str_' + s.score))); } else fill(meter);
    });
    const pre = key === 'password' && el.value && w.type === 'login' ? (() => { const s = strength(el.value); fill(meter, strengthBar(s.score), h('small', { class: 'lv' + s.score }, t('str_' + s.score))); })() : null;
    const row = secret && !multi ? pwField(el) : el;
    return h('div', { class: 'fg' }, h('label', { class: 'lbl' }, label), row, meter,
      opt.gen ? h('button', { type: 'button', class: 'btn sm ghost', onclick: () => pickPassword((pw) => { el.value = pw; el.type = 'text'; el.dispatchEvent(new Event('input')); }) }, ic('dice', 18), t('generate')) : null);
  };
  const title = h('input', { class: 'input', value: w.title, autocomplete: 'off', 'aria-label': t('title_f'), oninput: (e) => { w.title = e.target.value; } });
  const fieldsEls = def.f.filter((d) => d[2] !== 'cvv' || S.allowCvv).map((d) => {
    if (d[1] === 'select') return h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('f_' + d[0])), h('select', { class: 'select', onchange: (e) => { w.fields[d[0]] = e.target.value; } }, d[2].map((o) => h('option', { value: o, selected: (w.fields[d[0]] || d[2][1]) === o }, o))));
    return inpt(d[0], d[1], t('f_' + d[0]), { gen: d[2] === 'gen' });
  });
  if (w.type === 'wifi' && !w.fields.security) w.fields.security = 'WPA2';
  // category / tags / notes / fav / reminder / vault
  const cat = h('select', { class: 'select', onchange: (e) => { w.category = e.target.value; } }, S.categories.map((c) => h('option', { value: c, selected: c === w.category }, catLabel(c))));
  const tags = h('input', { class: 'input', value: (w.tags || []).join(', '), placeholder: t('tags_ph'), 'aria-label': t('tags'), oninput: (e) => { w.tags = e.target.value.split(/[,،]/).map((x) => x.trim()).filter(Boolean).slice(0, 12); } });
  const notes = h('textarea', { class: 'input', rows: w.type === 'note' ? 10 : 3, 'aria-label': t('notes_f'), oninput: (e) => { w.notes = e.target.value; } }); notes.value = w.notes || '';
  const remSel = h('select', { class: 'select', onchange: (e) => { const m = parseInt(e.target.value, 10); w.remindAt = m ? Date.now() + m * 30 * 86400000 : 0; } },
    [['keep', existing && existing.remindAt ? fmtDate(existing.remindAt) : t('none')], ['0', t('none')], ['1', t('rm_1')], ['3', t('rm_3')], ['6', t('rm_6')], ['12', t('rm_12')]].map((o, i) => h('option', { value: o[0], selected: i === 0 }, o[1])));
  remSel.addEventListener('change', () => { if (remSel.value === 'keep') w.remindAt = existing ? existing.remindAt : 0; });
  const fav = h('input', { type: 'checkbox', checked: !!w.fav, onchange: (e) => { w.fav = e.target.checked; } });
  const vaultSel = isNew && sess.vaults.length > 1 ? h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('vault')), h('select', { class: 'select', onchange: (e) => { w.vaultId = e.target.value; } }, sess.vaults.map((v) => h('option', { value: v.id, selected: v.id === w.vaultId }, v.name)))) : null;
  const tpl = w.type === 'note' && isNew ? h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('template')), h('select', { class: 'select', onchange: (e) => { const k = e.target.value; if (!k) return; const nm = t('tpl_' + k); if (!w.title) { w.title = nm; title.value = nm; } if (w.tags.indexOf(nm) < 0) { w.tags.push(nm); tags.value = w.tags.join(', '); } } }, [h('option', { value: '' }, t('none'))].concat(NOTE_TPL.map((k) => h('option', { value: k }, t('tpl_' + k)))))) : null;
  // totp
  let totpBlock = null;
  if (def.totp) {
    const T = w.totp || { secret: '', algo: 'SHA1', digits: 6, period: 30, issuer: '', account: '' };
    const sec = h('input', { class: 'input', dir: 'ltr', autocomplete: 'off', spellcheck: 'false', value: T.secret, placeholder: t('totp_ph'), 'aria-label': t('totp_secret'), oninput: (e) => {
      const v = e.target.value.trim();
      if (/^otpauth:\/\//i.test(v)) { const p = parseOtpauth(v); if (p) { Object.assign(T, p); e.target.value = p.secret; algo.value = p.algo; dig.value = String(p.digits); per.value = String(p.period); if (!w.title) { w.title = p.issuer || p.account; title.value = w.title; } if (!w.fields.username && p.account) { w.fields.username = p.account; } } }
      else T.secret = cleanSecret(v);
      w.totp = T.secret ? T : null;
    } });
    const algo = h('select', { class: 'select', onchange: (e) => { T.algo = e.target.value; } }, ['SHA1', 'SHA256', 'SHA512'].map((a) => h('option', { value: a, selected: a === T.algo }, a)));
    const dig = h('select', { class: 'select', onchange: (e) => { T.digits = parseInt(e.target.value, 10); } }, [6, 7, 8].map((a) => h('option', { value: a, selected: a === T.digits }, n(a))));
    const per = h('input', { class: 'input', type: 'number', min: 10, max: 120, value: T.period, onchange: (e) => { T.period = Math.max(10, Math.min(120, parseInt(e.target.value, 10) || 30)); } });
    w._T = T; w.totp = T.secret ? T : null;
    totpBlock = h('div', { class: 'card' }, h('b', null, t('totp_title')), h('label', { class: 'lbl' }, t('totp_secret')), sec, h('div', { class: 'three' }, h('div', null, h('label', { class: 'lbl' }, t('algo')), algo), h('div', null, h('label', { class: 'lbl' }, t('digits')), dig), h('div', null, h('label', { class: 'lbl' }, t('period')), per)), h('p', { class: 'muted small' }, t('totp_note')));
  }
  let codesBlock = null;
  if (def.codes) {
    const ta = h('textarea', { class: 'input', rows: 4, dir: 'ltr', spellcheck: 'false', placeholder: t('codes_ph'), 'aria-label': t('codes'), oninput: (e) => { w._codesText = e.target.value; } });
    ta.value = (w.codes || []).map((c) => c.c).join('\n'); w._codesText = ta.value;
    codesBlock = h('div', { class: 'card' }, h('b', null, t('codes')), h('p', { class: 'muted small' }, t('codes_hint')), ta);
  }
  const save = async () => {
    err.textContent = '';
    if (!w.title.trim()) { if (w.type === 'login' && w.fields.url) w.title = hostOf(w.fields.url) || w.fields.url; else if (w.type === 'totp' && w.totp) w.title = w.totp.issuer || w.totp.account; }
    if (!w.title.trim()) { err.textContent = t('title_req'); return; }
    if (def.totp && w._T && w._T.secret && !validSecret(w._T.secret)) { err.textContent = t('totp_bad'); return; }
    if (w.type === 'totp' && !w.totp) { err.textContent = t('totp_req'); return; }
    if (def.totp) w.totp = w._T && w._T.secret ? { secret: w._T.secret, algo: w._T.algo, digits: w._T.digits, period: w._T.period, issuer: w._T.issuer || '', account: w._T.account || '' } : null;
    if (def.codes) { const old = {}; (w.codes || []).forEach((c) => { old[c.c] = c.used; }); w.codes = (w._codesText || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((c) => ({ c, used: old[c] || 0 })); }
    delete w._T; delete w._codesText;
    w.title = w.title.trim();
    Object.keys(w.fields).forEach((k) => { if (!w.fields[k]) delete w.fields[k]; });
    await st.saveItem(w); toast(t('saved'));
    if (isNew) go('detail', { id: w.id }, true); else back();
  };
  return { title: isNew ? t('new_' + w.type) : t('edit'), noNav: true,
    actions: [h('button', { class: 'btn sm primary', onclick: save }, ic('check', 18), t('save'))],
    body: h('div', { class: 'form' }, tpl, h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('title_f')), title), fieldsEls, totpBlock, codesBlock,
      h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('category')), cat), h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('tags')), tags),
      h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('notes_f')), notes), h('div', { class: 'fg' }, h('label', { class: 'lbl' }, t('remind')), remSel), vaultSel,
      h('label', { class: 'tog' }, h('span', null, t('favorite')), fav, h('i', null)), err,
      h('button', { class: 'btn primary block', onclick: save }, ic('check', 20), t('save'))) };
});
