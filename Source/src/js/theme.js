import { setLang } from './i18n.js';
import { getPrefs } from './store.js';
export function applyPrefs() {
  const p = getPrefs(); const d = document.documentElement;
  setLang(p.lang); d.setAttribute('data-theme', p.theme); d.setAttribute('data-accent', p.accent);
  d.style.fontSize = Math.round(16 * p.font * 100) / 100 + 'px';
}
