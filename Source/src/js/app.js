// App shell: navigation stack, screen registry, rendering, lock handling.
import { h, fill, ic, modals, closeAllModals, isBusy, clearClipboardNow } from './ui.js';
import { t } from './i18n.js';
import * as st from './store.js';

const reg = {};
export const registerScreen = (name, fn) => { reg[name] = fn; };
export const app = { stack: [], cleanup: [] };
export const onLeave = (fn) => { app.cleanup.push(fn); };
export const cur = () => app.stack[app.stack.length - 1];
const PUBLIC = { unlock: 1, welcome: 1, create: 1, recovery: 1 };
const TABS = [['home', 'home', 'nav_home'], ['items', 'list', 'nav_items'], ['gen', 'dice', 'nav_gen'], ['auth', 'clock', 'nav_auth'], ['more', 'settings', 'nav_more']];

export function go(name, params, replace) {
  if (replace) app.stack[app.stack.length - 1] = { name, params: params || {} };
  else app.stack.push({ name, params: params || {} });
  render();
}
export function tab(name, params) { app.stack = [{ name, params: params || {} }]; render(); }
export function popTo(name) { while (app.stack.length > 1 && cur().name !== name) app.stack.pop(); render(); }

// Used by the Android shell's Back button: returns 'exit' | 'menu' | 'busy'
export function back() {
  if (isBusy()) return 'busy';
  if (modals.length) { modals[modals.length - 1].close(); return 'menu'; }
  const c = cur();
  if (!c || ((c.name === 'unlock' || c.name === 'welcome' || c.name === 'recovery') && app.stack.length === 1)) return 'exit';
  if (app.stack.length > 1) { app.stack.pop(); render(); return 'menu'; }
  if (c.name !== 'home' && st.isUnlocked()) { tab('home'); return 'menu'; }
  return 'exit';
}

export function lockNow(clip) {
  if (!st.isUnlocked() && cur() && cur().name === 'unlock') return;
  const wasUnlocked = st.isUnlocked();
  st.lock(); closeAllModals();
  if (clip !== false && wasUnlocked) clearClipboardNow();
  if (st.hasVault()) app.stack = [{ name: 'unlock', params: {} }]; else app.stack = [{ name: 'welcome', params: {} }];
  render();
}

export function render() {
  app.cleanup.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
  app.cleanup = [];
  let c = cur();
  if (!c) { app.stack = [{ name: st.hasVault() ? 'unlock' : 'welcome', params: {} }]; c = cur(); }
  if (!PUBLIC[c.name] && !st.isUnlocked()) { app.stack = [{ name: 'unlock', params: {} }]; c = cur(); }
  const def = reg[c.name](c.params || {}) || {};
  const root = document.getElementById('app');
  const kids = [];
  if (!def.noHeader) {
    const canBack = app.stack.length > 1 && !def.root;
    kids.push(h('header', { class: 'hdr' },
      canBack ? h('button', { class: 'icon-btn', 'aria-label': t('back'), onclick: () => back() }, ic('back', 22)) : h('span', { class: 'hdr-sp' }),
      h('h1', null, def.title || ''),
      h('div', { class: 'hdr-a' }, def.actions || [])));
  }
  const main = h('main', { class: 'main' + (def.nav ? ' has-nav' : '') + (def.cls ? ' ' + def.cls : '') }, def.body);
  kids.push(main);
  if (def.fab) kids.push(def.fab);
  if (def.nav) {
    kids.push(h('nav', { class: 'nav', 'aria-label': 'main' }, TABS.map((x) => h('button', { class: 'nav-i' + (def.tab === x[0] ? ' on' : ''), 'aria-current': def.tab === x[0] ? 'page' : null, onclick: () => tab(x[0]) }, ic(x[1], 22), h('span', null, t(x[2]))))));
  }
  fill(root, kids);
  main.scrollTop = 0;
  if (window.__boot) window.__boot.ready();
}

export function rerenderKeep() { const m = document.querySelector('.main'); const y = m ? m.scrollTop : 0; render(); const m2 = document.querySelector('.main'); if (m2) m2.scrollTop = y; }
