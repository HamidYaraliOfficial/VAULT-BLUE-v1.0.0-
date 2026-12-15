import { t } from './i18n.js';
import { DEFAULT_CATS } from './store.js';

// f: [name, kind, extra]  kinds: text | email | url | secret | multi | date | select
export const TYPES = {
  login: { icon: 'key', f: [['username', 'text'], ['email', 'email'], ['password', 'secret', 'gen'], ['url', 'url']], totp: 1, codes: 1 },
  totp: { icon: 'clock', f: [['username', 'text']], totp: 1, codes: 1 },
  note: { icon: 'note', f: [] },
  card: { icon: 'card', f: [['holder', 'text'], ['number', 'secret'], ['expiry', 'text'], ['bank', 'text'], ['cvv', 'secret', 'cvv']] },
  identity: { icon: 'id', f: [['first', 'text'], ['last', 'text'], ['birth', 'date'], ['phone', 'text'], ['email', 'email'], ['address', 'multi'], ['idnum', 'secret'], ['passport', 'secret'], ['license', 'secret'], ['issued', 'date'], ['expires', 'date'], ['company', 'text'], ['jobtitle', 'text'], ['empno', 'text'], ['emergency', 'text']] },
  wifi: { icon: 'wifi', f: [['ssid', 'text'], ['password', 'secret', 'gen'], ['security', 'select', ['WPA3', 'WPA2', 'WPA', 'Open']]] },
  apikey: { icon: 'code', f: [['service', 'text'], ['key', 'secret'], ['extra', 'secretmulti']] },
};
export const TYPE_ORDER = ['login', 'totp', 'note', 'card', 'identity', 'wifi', 'apikey'];
export const NOTE_TPL = ['journal', 'financial', 'wifi', 'licenses', 'recovery', 'medical', 'work', 'personal', 'server', 'dev'];

export const catLabel = (c) => (DEFAULT_CATS.indexOf(c) >= 0 ? t('cat_' + c) : c);
export const isSecretKind = (k) => k === 'secret' || k === 'secretmulti';

export function itemSub(i) {
  const f = i.fields || {};
  switch (i.type) {
    case 'login': return f.username || f.email || f.url || '';
    case 'totp': return f.username || '';
    case 'card': return [f.bank, f.holder].filter(Boolean).join(' · ');
    case 'identity': return [f.first, f.last].filter(Boolean).join(' ');
    case 'wifi': return f.ssid || '';
    case 'apikey': return f.service || '';
    default: return catLabel(i.category);
  }
}
export function searchBlob(i) {
  const f = i.fields || {}; const out = [i.title, i.notes, (i.tags || []).join(' '), catLabel(i.category), t('type_' + i.type)];
  (TYPES[i.type] ? TYPES[i.type].f : []).forEach((d) => { if (!isSecretKind(d[1]) && f[d[0]]) out.push(f[d[0]]); });
  if (i.totp) out.push(i.totp.issuer || '', i.totp.account || '');
  return out.join(' \u0001 ').toLowerCase();
}
