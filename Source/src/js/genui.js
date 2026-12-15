// Generator UI: password / passphrase / analyzer / profiles. Also used as a picker modal inside the item editor.
import { h, fill, ic, toast, modal, askText, copyText, strengthBar, n } from './ui.js';
import { t } from './i18n.js';
import * as st from './store.js';
import { genPassword, genPassphrase, DEFAULT_GEN, entropyBits, passphraseEntropy } from './gen.js';
import { strength, entropyFromGuesses } from './health.js';
import { fmtDuration } from './ui.js';
import { registerScreen, go } from './app.js';

const PRESETS = {
  social: { length: 18, symbols: true }, banking: { length: 24, symbols: true, noAmbiguous: true, minSymbols: 2 },
  work: { length: 20, symbols: true }, server: { length: 32, symbols: true }, wifi: { length: 16, symbols: false, noAmbiguous: true },
  dev: { length: 40, symbols: false },
};
let G = Object.assign({}, DEFAULT_GEN);
let PP = { words: 5, sep: '-', capitalize: true, number: false, symbol: false };

export function tips(pw, s) {
  const out = [];
  if (pw.length < 12) out.push(t('tip_len'));
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) out.push(t('tip_case'));
  if (!/[0-9]/.test(pw)) out.push(t('tip_digit'));
  if (!/[^A-Za-z0-9]/.test(pw)) out.push(t('tip_sym'));
  const p = s.patterns;
  if (p.indexOf('dictionary') >= 0) out.push(t('tip_dict'));
  if (p.indexOf('repeat') >= 0) out.push(t('tip_repeat'));
  if (p.indexOf('sequence') >= 0 || p.indexOf('spatial') >= 0) out.push(t('tip_seq'));
  if (p.indexOf('date') >= 0 || p.indexOf('regex') >= 0) out.push(t('tip_date'));
  return out;
}

function num(label, min, max, get, set, onchange) {
  const val = h('span', { class: 'num-v' }, n(get()));
  const upd = (d) => { const v = Math.max(min, Math.min(max, get() + d)); set(v); val.textContent = n(v); onchange(); };
  return h('div', { class: 'num' }, h('span', null, label), h('div', { class: 'num-c' },
    h('button', { class: 'icon-btn sm', 'aria-label': '-', onclick: () => upd(-1) }, '−'), val, h('button', { class: 'icon-btn sm', 'aria-label': '+', onclick: () => upd(1) }, '+')));
}
function toggle(label, get, set, onchange) {
  const cb = h('input', { type: 'checkbox', checked: !!get(), onchange: () => { set(cb.checked); onchange(); } });
  return h('label', { class: 'tog' }, h('span', null, label), cb, h('i', null));
}

export function analyzerPanel() {
  const inp = h('input', { class: 'input', type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: t('an_ph'), 'aria-label': t('an_ph') });
  const eye = h('button', { class: 'icon-btn', 'aria-label': t('show'), onclick: () => { const s = inp.type === 'password'; inp.type = s ? 'text' : 'password'; fill(eye, ic(s ? 'eyeoff' : 'eye', 20)); } }, ic('eye', 20));
  const out = h('div', { class: 'an-out' });
  inp.addEventListener('input', () => {
    const v = inp.value;
    if (!v) { fill(out); return; }
    const s = strength(v);
    const tp = tips(v, s);
    fill(out, strengthBar(s.score), h('div', { class: 'kv' }, h('span', null, t('an_level')), h('b', { class: 'lv' + s.score }, t('str_' + s.score))),
      h('div', { class: 'kv' }, h('span', null, t('an_entropy')), h('b', null, n(entropyFromGuesses(s)) + ' ' + t('bits'))),
      h('div', { class: 'kv' }, h('span', null, t('an_crack')), h('b', null, fmtDuration(s.seconds))),
      tp.length ? h('ul', { class: 'tips' }, tp.map((x) => h('li', null, x))) : h('p', { class: 'ok-msg' }, t('an_good')),
      h('p', { class: 'muted small' }, t('an_local')));
  });
  return h('div', { class: 'card' }, h('label', { class: 'lbl' }, t('an_title')), h('div', { class: 'with-btn' }, inp, eye), out);
}

// opts.onUse(pw): when set a "Use" button is shown for each result.
export function generatorPanel(opts = {}) {
  const wrap = h('div');
  let mode = 'pw'; let count = 1; let results = [];
  const resBox = h('div', { class: 'gen-res' });
  const body = h('div');
  const showErr = (m) => fill(resBox, h('p', { class: 'err' }, m));

  function regen() {
    try {
      results = [];
      for (let i = 0; i < count; i++) results.push(mode === 'pw' ? genPassword(G) : genPassphrase(PP));
      drawRes();
    } catch (e) { showErr(e.message === 'NOREPEAT_TOO_LONG' ? t('err_norepeat') : e.message === 'EMPTY_POOL' ? t('err_pool') : e.message); }
  }
  function drawRes() {
    fill(resBox, results.map((r) => {
      const s = strength(r);
      return h('div', { class: 'res' },
        h('div', { class: 'res-pw', dir: 'ltr' }, r),
        h('div', { class: 'res-m' }, strengthBar(s.score), h('span', { class: 'muted small' }, n(mode === 'pw' ? entropyBits(G) : Math.round(passphraseEntropy(PP))) + ' ' + t('bits'))),
        h('div', { class: 'res-a' },
          h('button', { class: 'btn sm', onclick: () => copyText(r, t('password'), true, st.session().settings.clipClear) }, ic('copy', 18), t('copy')),
          opts.onUse ? h('button', { class: 'btn sm primary', onclick: () => opts.onUse(r) }, ic('check', 18), t('use_pw'))
            : h('button', { class: 'btn sm primary', onclick: () => go('edit', { type: 'login', draft: { password: r } }) }, ic('plus', 18), t('save_to_vault'))));
    }));
  }

  function drawBody() {
    const S = st.session().settings;
    const prof = h('div', { class: 'chips' },
      Object.keys(PRESETS).map((k) => h('button', { class: 'chip', onclick: () => { G = Object.assign({}, DEFAULT_GEN, PRESETS[k]); drawBody(); regen(); } }, t('pf_' + k))),
      (S.profiles || []).map((p, i) => h('button', { class: 'chip user', onclick: () => { G = Object.assign({}, DEFAULT_GEN, p.o); drawBody(); regen(); } }, p.name,
        h('i', { class: 'chip-x', role: 'button', 'aria-label': t('delete'), onclick: async (e) => { e.stopPropagation(); S.profiles.splice(i, 1); await st.persistSettings(); drawBody(); } }, '×'))));
    if (mode === 'pw') {
      fill(body,
        h('div', { class: 'lbl' }, t('profiles')), prof,
        h('div', { class: 'card' },
          h('div', { class: 'len' }, h('span', null, t('length')), h('b', null, n(G.length)),
            h('input', { type: 'range', min: 8, max: 128, value: G.length, 'aria-label': t('length'), oninput: (e) => { G.length = parseInt(e.target.value, 10); e.target.previousSibling.textContent = n(G.length); }, onchange: regen })),
          toggle('a-z', () => G.lower, (v) => { G.lower = v; }, regen), toggle('A-Z', () => G.upper, (v) => { G.upper = v; }, regen),
          toggle('0-9', () => G.digits, (v) => { G.digits = v; }, regen), toggle('!@#$', () => G.symbols, (v) => { G.symbols = v; }, regen),
          toggle(t('no_ambig'), () => G.noAmbiguous, (v) => { G.noAmbiguous = v; }, regen),
          toggle(t('no_repeat'), () => G.noRepeat, (v) => { G.noRepeat = v; }, regen),
          toggle(t('start_letter'), () => G.startLetter, (v) => { G.startLetter = v; }, regen),
          num(t('min_digits'), 0, 10, () => G.minDigits, (v) => { G.minDigits = v; }, regen),
          num(t('min_symbols'), 0, 10, () => G.minSymbols, (v) => { G.minSymbols = v; }, regen),
          h('label', { class: 'lbl' }, t('custom_chars')), h('input', { class: 'input', dir: 'ltr', value: G.custom, autocomplete: 'off', onchange: (e) => { G.custom = e.target.value; regen(); } }),
          h('label', { class: 'lbl' }, t('exclude_chars')), h('input', { class: 'input', dir: 'ltr', value: G.exclude, autocomplete: 'off', onchange: (e) => { G.exclude = e.target.value; regen(); } }),
          num(t('how_many'), 1, 5, () => count, (v) => { count = v; }, regen)),
        h('button', { class: 'btn ghost block', onclick: async () => {
          const name = await askText(t('save_profile'), t('profile_name'), { validate: (v) => (v.trim() ? '' : t('required')) });
          if (name) { S.profiles.push({ name: name.trim().slice(0, 24), o: Object.assign({}, G) }); await st.persistSettings(); toast(t('saved')); drawBody(); }
        } }, ic('plus', 18), t('save_profile')));
    } else {
      fill(body, h('div', { class: 'card' },
        num(t('words'), 3, 12, () => PP.words, (v) => { PP.words = v; }, regen),
        h('label', { class: 'lbl' }, t('separator')),
        h('div', { class: 'chips' }, ['-', '.', '_', ' ', ''].map((s) => h('button', { class: 'chip' + (PP.sep === s ? ' on' : ''), onclick: () => { PP.sep = s; drawBody(); regen(); } }, s === ' ' ? t('space') : s === '' ? t('none') : s))),
        toggle(t('capitalize'), () => PP.capitalize, (v) => { PP.capitalize = v; }, regen),
        toggle(t('add_number'), () => PP.number, (v) => { PP.number = v; }, regen),
        toggle(t('add_symbol'), () => PP.symbol, (v) => { PP.symbol = v; }, regen),
        h('p', { class: 'muted small' }, t('pp_note'))));
    }
  }
  const seg = h('div', { class: 'seg' }, [['pw', 'gen_pw'], ['pp', 'gen_pp']].map((x) => h('button', { class: mode === x[0] ? 'on' : '', onclick: () => { mode = x[0]; fill(seg, segBtns()); drawBody(); regen(); } }, t(x[1]))));
  function segBtns() { return [['pw', 'gen_pw'], ['pp', 'gen_pp']].map((x) => h('button', { class: mode === x[0] ? 'on' : '', onclick: () => { mode = x[0]; fill(seg, segBtns()); drawBody(); regen(); } }, t(x[1]))); }
  fill(seg, segBtns());
  fill(wrap, seg, resBox, h('button', { class: 'btn primary block', onclick: regen }, ic('refresh', 20), t('regenerate')), body);
  drawBody(); regen();
  return wrap;
}

export function pickPassword(onPick) {
  modal({ title: t('gen_title'), body: (close) => generatorPanel({ onUse: (pw) => { close(); onPick(pw); } }) });
}

registerScreen('gen', () => {
  let tabName = 'gen';
  const holder = h('div');
  const seg = h('div', { class: 'seg top' });
  const draw = () => {
    fill(seg, [['gen', 'tab_gen'], ['an', 'tab_an']].map((x) => h('button', { class: tabName === x[0] ? 'on' : '', onclick: () => { tabName = x[0]; draw(); } }, t(x[1]))));
    fill(holder, tabName === 'gen' ? generatorPanel() : analyzerPanel());
  };
  draw();
  return { title: t('nav_gen'), tab: 'gen', nav: true, root: true, body: [seg, holder] };
});
