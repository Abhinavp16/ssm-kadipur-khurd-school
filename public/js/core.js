// Shared helpers: state, i18n, safe HTML templates, API client, icons, toasts, modals, charts.
import { HI } from './i18n.js';

export const state = {
  token: localStorage.getItem('ssm_token') || '',
  user: null, children: [], mt: '', settings: {}, config: {}, meta: {},
  lang: localStorage.getItem('ssm_lang') || 'en',
  theme: localStorage.getItem('ssm_theme') || 'system',
  socket: null, unreadChat: 0, fromCache: false,
};

// ---------- i18n (English text is the key; Hindi dictionary falls back to English) ----------
export function t(key, vars) {
  let s = (state.lang === 'hi' && HI[key]) || key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
export const locale = () => (state.lang === 'hi' ? 'hi-IN' : 'en-IN');

// ---------- safe HTML ----------
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtVal = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(fmtVal).join('') : v == null || v === false ? '' : esc(v));
export function html(strings, ...vals) { return new Raw(strings.reduce((o, s, i) => o + s + (i < vals.length ? fmtVal(vals[i]) : ''), '')); }
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

// ---------- icons (Lucide-style, MIT) ----------
const P = {
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  video: '<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  videoOff: '<path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2l10 10Z"/><line x1="2" y1="2" x2="22" y2="22"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  homework: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  grades: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
  attendance: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><line x1="12" y1="19" x2="12" y2="22"/>',
  micOff: '<line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  phoneOff: '<path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" y1="2" x2="2" y2="22"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  wifiOff: '<line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  next: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  xCircle: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  gradCap: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  notes: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  wifi: '<path d="M5 13a10 10 0 0 1 14 0"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 20 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  coffee: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  flask: '<path d="M10 2v7.53a2 2 0 0 1-.21.9L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.07-10.12a2 2 0 0 1-.21-.9V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
  sigma: '<path d="M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2"/>',
  feather: '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  languages: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
};
export const ICONS = P;
export const icon = (name, cls = '') => raw(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`);
export const GOOGLE_G = raw('<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>');

// ---------- API ----------
export class ApiError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(`/api${path}`, { method, headers, body: payload }); }
  catch { throw new ApiError('offline', 0); }
  if (method === 'GET') { const fc = res.headers.get('X-From-Cache') === '1'; if (fc !== state.fromCache) { state.fromCache = fc; window.dispatchEvent(new Event('ssm:connectivity')); } }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token && !path.startsWith('/auth')) { window.dispatchEvent(new Event('ssm:expired')); }
  if (!res.ok) throw new ApiError(data.error || 'server_error', res.status);
  return data;
}
export async function uploadFile(file) {
  if (file.size > 25 * 1024 * 1024) throw new ApiError('file_too_large', 413);
  const fd = new FormData(); fd.append('file', file);
  return api('/files', { method: 'POST', form: fd });
}
export const fileUrl = (f, dl = false) => `/api/files/${f.id}?mt=${encodeURIComponent(state.mt)}${dl ? '&dl=1' : ''}`;
export const bookUrl = (code, ch) => `/api/books/pdf/${code}${ch === 0 ? 'ps' : String(ch).padStart(2, '0')}.pdf?mt=${encodeURIComponent(state.mt)}`;

const ERRORS = {
  offline: 'You are offline. Please check your internet connection.',
  invalid_phone: 'Please enter a valid 10-digit mobile number.',
  not_registered: 'This number/email is not registered with the school. Please contact the school office.',
  wait_before_retry: 'Please wait a few seconds before requesting a new OTP.',
  otp_expired: 'OTP expired. Please request a new one.',
  wrong_otp: 'Incorrect OTP. Please try again.',
  too_many_attempts: 'Too many attempts. Please request a new OTP.',
  file_too_large: 'File is too large (max 25 MB).',
  file_type_not_allowed: 'This file type is not allowed.',
  forbidden: 'You do not have permission to do this.',
  cannot_chat: 'You cannot start a chat with this person.',
  ncert_unavailable: 'Could not load this chapter from NCERT right now.',
  already_graded: 'This work has already been checked by the teacher.',
  phone_taken: 'This mobile number is already registered.',
  email_taken: 'This email is already registered.',
  not_live: 'This class has not started yet.',
  ended: 'This class has ended.',
  google_not_configured: 'Google sign-in is not set up yet.',
  wrong_login: 'Mobile number or password is incorrect.',
  locked: 'Too many wrong attempts. Please wait 15 minutes and try again, or ask the school office to reset your password.',
  ip_locked: 'Too many login attempts from this network. Please try again in 15 minutes.',
  weak_password: 'Password must be at least 8 characters and include letters and numbers.',
  common_password: 'This password is too common. Please choose another.',
  password_has_phone: "Don't use your mobile number in your password.",
  password_has_name: "Don't use your name in your password.",
  wrong_current_password: 'Your current password is not correct.',
  same_password: 'Choose a password different from the current one.',
};
// Password rule (the server checks it too): 8+ characters with letters and numbers.
export const PASSWORD_HINT = "At least 8 characters, with letters and numbers. Don't use your name or mobile number.";
export const passwordOk = (p) => String(p).length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
export const errText = (e) => t(ERRORS[e?.code || e] || 'Something went wrong. Please try again.');

// ---------- formatting ----------
export const fmtDate = (ts, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(ts).toLocaleDateString(locale(), opts);
export const fmtTime = (ts) => new Date(ts).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
export const fmtDateTime = (ts) => `${fmtDate(ts, { day: 'numeric', month: 'short' })}, ${fmtTime(ts)}`;
export function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  if (Math.abs(s) < 60) return t('just now');
  if (Math.abs(s) < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (Math.abs(s) < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}
export const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const avatar = (u, cls = '') => html`<span class="avatar ${cls}" style="background:${u?.color || '#2f4fb5'}">${initials(u?.name)}</span>`;
export const roleName = (r) => t({ principal: 'Principal', manager: 'Manager', teacher: 'Teacher', student: 'Student', parent: 'Parent' }[r] || r);
// Pre-primary classes have negative codes: Nursery -3, LKG -2, UKG -1; then Class 1–8.
const PRE = { [-3]: 'Nursery', [-2]: 'LKG', [-1]: 'UKG' };
export const classLabel = (n) => (Number(n) < 0 ? t(PRE[n]) : t('Class {n}', { n }));
export const classShort = (n) => (Number(n) < 0 ? { [-3]: 'Nur', [-2]: 'LKG', [-1]: 'UKG' }[n] : String(n));
export const subjectsFor = (n) => state.meta.subjectsByClass?.[n] || state.meta.subjects || [];
export const isStaff = () => ['principal', 'manager', 'teacher'].includes(state.user?.role);
export const isAdmin = () => ['principal', 'manager'].includes(state.user?.role);

// Each subject has a colour and a line icon (`em` is the rendered icon, used across screens).
export const SUBJECT_STYLE = {
  Science: { color: '#0b7285', grad: '#0b7285', ic: 'flask' },
  Mathematics: { color: '#1f3a93', grad: '#1f3a93', ic: 'sigma' },
  EVS: { color: '#087f5b', grad: '#087f5b', ic: 'leaf' },
  'Social Science': { color: '#a35d00', grad: '#a35d00', ic: 'globe' },
  English: { color: '#5f3dc4', grad: '#5f3dc4', ic: 'languages' },
  Hindi: { color: '#a61e4d', grad: '#a61e4d', ic: 'feather' },
  Sanskrit: { color: '#c2410c', grad: '#c2410c', ic: 'flame' },
  Arts: { color: '#2b8a3e', grad: '#2b8a3e', ic: 'palette' },
  'Physical Education': { color: '#1864ab', grad: '#1864ab', ic: 'trophy' },
  'Vocational Education': { color: '#5c7f0d', grad: '#5c7f0d', ic: 'wrench' },
};
for (const s of Object.values(SUBJECT_STYLE)) s.em = icon(s.ic, 'subj');
const OTHER_SUBJECT = { color: '#495057', grad: '#495057', ic: 'book', em: icon('book', 'subj') };
export const subjStyle = (s) => SUBJECT_STYLE[s] || OTHER_SUBJECT;
export const subjectName = (s) => t(s);
export function cbseGrade(pct) {
  if (pct == null) return '—';
  return pct >= 91 ? 'A1' : pct >= 81 ? 'A2' : pct >= 71 ? 'B1' : pct >= 61 ? 'B2' : pct >= 51 ? 'C1' : pct >= 41 ? 'C2' : pct >= 33 ? 'D' : 'E';
}

// ---------- toasts & modals ----------
export function toast(msg, { type = '', title = '', timeout = 4500, action, icon: ic } = {}) {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.append(box); }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = String(html`${ic ? html`<span class="toast-ic">${icon(ic)}</span>` : ''}<div class="grow">${title ? html`<b>${title}</b>` : ''}${msg}</div>${action ? html`<button class="btn sm primary">${action.label}</button>` : ''}<button class="btn ghost sm icon" aria-label="close">${icon('x', 'sm')}</button>`);
  el.querySelector('.ghost').onclick = () => el.remove();
  if (action) el.querySelector('.primary').onclick = () => { action.onClick(); el.remove(); };
  box.append(el);
  if (timeout) setTimeout(() => el.remove(), timeout);
}
export function modal(title, body, { wide = false, onMount } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = String(html`<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-h"><h2>${title}</h2><button class="btn ghost icon" data-close aria-label="${t('Close')}">${icon('x')}</button></div><div class="modal-b">${body}</div></div>`);
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(back);
  const m = { el: back.querySelector('.modal-b'), close };
  onMount?.(m);
  return m;
}
export const confirmBox = (msg) => new Promise((resolve) => {
  const m = modal(t('Please confirm'), html`<p>${msg}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-no>${t('Cancel')}</button><button class="btn danger" data-yes>${t('Yes')}</button></div>`);
  m.el.querySelector('[data-no]').onclick = () => { m.close(); resolve(false); };
  m.el.querySelector('[data-yes]').onclick = () => { m.close(); resolve(true); };
});
export const spinner = () => html`<div class="spinner"></div>`;
export const empty = (ic, text) => html`<div class="empty"><div class="big">${typeof ic === 'string' && P[ic] ? icon(ic) : ic}</div>${text}</div>`;
export const formData = (form) => Object.fromEntries(new FormData(form).entries());

// Run fn on the element when an event bubbles from a child matching selector.
export function on(root, event, selector, fn) {
  const h = (e) => { const el = e.target.closest(selector); if (el && root.contains(el)) fn(e, el); };
  root.addEventListener(event, h);
  return () => root.removeEventListener(event, h);
}
// Socket listener that returns an unsubscribe function (pages call it on cleanup).
export function listen(event, fn) {
  state.socket?.on(event, fn);
  return () => state.socket?.off(event, fn);
}

// ---------- charts (plain SVG) ----------
export function barChart(items, { max = 100, height = 200, suffix = '%' } = {}) {
  const w = Math.max(320, items.length * 70), h = height, padB = 34, padT = 18, bw = Math.min(42, (w / items.length) * 0.55);
  const step = w / items.length;
  const lines = [0, 25, 50, 75, 100].map((p) => { const y = padT + (h - padT - padB) * (1 - p / 100); return `<line class="grid-line" x1="0" x2="${w}" y1="${y}" y2="${y}"/>`; }).join('');
  const bars = items.map((it, i) => {
    const v = it.value ?? 0; const bh = (h - padT - padB) * Math.min(1, v / max); const x = i * step + (step - bw) / 2; const y = h - padB - bh;
    return `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="6" fill="${it.color || 'var(--brand)'}"><title>${esc(it.label)}: ${v}${suffix}</title></rect>
      <text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" style="font-weight:700;fill:var(--text)">${it.value == null ? '' : Math.round(v) + suffix}</text>
      <text x="${i * step + step / 2}" y="${h - 12}" text-anchor="middle">${esc(it.label)}</text>`;
  }).join('');
  return raw(`<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">${lines}${bars}</svg>`);
}
export function lineChart(labels, series, { height = 200, max = 100 } = {}) {
  const w = Math.max(320, labels.length * 110), h = height, padX = 30, padB = 30, padT = 16;
  const x = (i) => padX + (labels.length === 1 ? (w - 2 * padX) / 2 : (i * (w - 2 * padX)) / (labels.length - 1));
  const y = (v) => padT + (h - padT - padB) * (1 - v / max);
  const grid = [0, 50, 100].map((p) => `<line class="grid-line" x1="${padX}" x2="${w - padX}" y1="${y(p)}" y2="${y(p)}"/><text x="2" y="${y(p) + 4}">${p}</text>`).join('');
  const xs = labels.map((l, i) => `<text x="${x(i)}" y="${h - 8}" text-anchor="middle">${esc(l)}</text>`).join('');
  const paths = series.map((s) => {
    const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    return `<polyline fill="none" stroke="${s.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p) => p.join(',')).join(' ')}"/>${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${s.color}"/>`).join('')}`;
  }).join('');
  return raw(`<svg class="chart" viewBox="0 0 ${w} ${h}" role="img">${grid}${xs}${paths}</svg>`);
}
export function downloadCsv(name, rows) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
