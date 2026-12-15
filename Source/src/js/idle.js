// Auto-lock: inactivity timer, lock when the app goes to the background, emergency lock helpers.
import * as st from './store.js';
import { lockNow } from './app.js';

let timer = 0, hiddenAt = 0, started = false;
function reset() {
  clearTimeout(timer);
  if (!st.isUnlocked()) return;
  const s = st.session().settings.autoLock;
  if (s > 0) timer = setTimeout(() => lockNow(), s * 1000);
}
function leave() {
  if (!st.isUnlocked()) return;
  const S = st.session().settings;
  hiddenAt = Date.now();
  if (S.lockOnBackground || S.autoLock === 0) lockNow();
}
function visibility() {
  if (document.hidden) { leave(); return; }
  if (st.isUnlocked() && hiddenAt) {
    const S = st.session().settings;
    if (S.autoLock > 0 && Date.now() - hiddenAt >= S.autoLock * 1000) lockNow();
  }
  hiddenAt = 0; reset();
}
export function startIdle() {
  if (!started) {
    started = true;
    ['touchstart', 'pointerdown', 'keydown', 'scroll', 'input'].forEach((e) => document.addEventListener(e, reset, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', leave);
  }
  reset();
}
export const idleReset = reset;
