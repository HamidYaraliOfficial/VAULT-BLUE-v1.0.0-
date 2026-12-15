import { getPrefs, hasVault } from './store.js';
import * as st from './store.js';
import { applyPrefs } from './theme.js';
import { app, render, back, lockNow, go, tab } from './app.js';
import './genui.js';
import './screens-a.js';
import './screens-b.js';

if (window.__boot) window.__boot.stage('init');
applyPrefs();
app.stack = [{ name: hasVault() ? 'unlock' : 'welcome', params: {} }];
// Bridge used by the Android shell: Back button + background notification.
window.__ic = {
  back: function () { try { return back(); } catch (e) { return 'exit'; } },
  pause: function () { if (st.isUnlocked()) lockNow(); },
};
if (typeof __TEST__ !== 'undefined' && __TEST__) window.__vb = { st, go, tab, render, app, lockNow };
render();
