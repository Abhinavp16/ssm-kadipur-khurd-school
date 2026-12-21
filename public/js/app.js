// App shell: login, navigation, router, realtime notifications.
import { state, t, html, icon, api, $, $$, toast, modal, avatar, roleName, errText, GOOGLE_G, isAdmin, spinner, formData, classLabel } from './core.js';

const PAGES = {
  dashboard: () => import('./pages/dashboard.js'),
  classes: () => import('./pages/classes.js'),
  live: () => import('./pages/live.js'),
  chat: () => import('./pages/chat.js'),
  homework: () => import('./pages/homework.js'),
  grades: () => import('./pages/grades.js'),
  attendance: () => import('./pages/attendance.js'),
  notices: () => import('./pages/notices.js'),
  library: () => import('./pages/library.js'),
  read: () => import('./pages/reader.js'),
  analytics: () => import('./pages/analytics.js'),
  people: () => import('./pages/people.js'),
  settings: () => import('./pages/settings.js'),
};
const root = $('#root');

// ---------- theme & language ----------
export function applyTheme() {
  const dark = state.theme === 'dark' || (state.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export function setTheme(v) { state.theme = v; localStorage.setItem('ssm_theme', v); applyTheme(); }
export function setLang(l) {
  state.lang = l; localStorage.setItem('ssm_lang', l); document.documentElement.lang = l;
  state.mustChangePassword ? showSetPassword() : state.user ? renderShell() : loginCfg ? renderLogin() : showLogin();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
const toggles = () => html`
  <button class="btn ghost lang" data-lang title="${t('Language')}">${state.lang === 'hi' ? 'EN' : 'हिं'}</button>
  <button class="btn ghost icon" data-theme title="${t('Dark mode')}">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}</button>`;
function wireToggles(el, rerender) {
  el.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => setLang(state.lang === 'hi' ? 'en' : 'hi')));
  el.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); rerender(); }));
}

// ---------- login: mobile number + password ----------
const DEMO_ACCOUNTS = [
  ['Principal', '9000000001'], ['Manager', '9000000002'], ['Teacher (Science)', '9000000011'], ['Teacher (Maths)', '9000000012'],
  ['Student · Class 6', '9100000601'], ['Student · Class 8', '9100000801'], ['Parent · Class 6', '9200000601'], ['Parent · Nursery', '9200009101'],
];
const login = { phone: '', error: '', notice: '' };
let loginCfg = null;

async function loadLoginCfg() {
  if (!loginCfg) {
    const [cfg, site] = await Promise.all([api('/auth/config').catch(() => ({ demoMode: false, minPassword: 6 })), api('/public/site').catch(() => ({}))]);
    loginCfg = { cfg, site };
  }
  return loginCfg;
}
async function showLogin(notice = '') {
  state.user = null; state.mustChangePassword = false;
  if (notice) login.notice = notice;
  await loadLoginCfg();
  renderLogin();
}

const loginArt = (site) => html`
  <aside class="login-art">
    <img src="/assets/logo-round.png" alt="${t('School logo')}">
    <div><h1>${t(site.schoolName || 'Saraswati Shishu Mandir')}, ${t(site.place || 'Kadipur Khurd')}</h1>
      <div class="motto">“Swayameva Mrugendrata” · स्वयमेव मृगेन्द्रता</div></div>
    <p class="art-lead">${t('Your school in your pocket — live classes, NCERT books, homework and results in one app.')}</p>
    <ul>
      <li>${icon('camera', 'e')} ${t('Live video classes')}</li><li>${icon('book', 'e')} ${t('NCERT books & notes')}</li>
      <li>${icon('notes', 'e')} ${t('Homework & assignments')}</li><li>${icon('grades', 'e')} ${t('Grades & attendance')}</li>
      <li>${icon('chat', 'e')} ${t('Secure chat')}</li><li>${icon('bell', 'e')} ${t('Instant notices')}</li>
    </ul>
  </aside>`;
const pwField = (id, label, autocomplete, extra = '') => html`
  <label class="field"><span class="row between"><span>${label}</span>${extra}</span>
    <div class="pw-row"><input class="input" id="${id}" type="password" autocomplete="${autocomplete}" placeholder="••••••">
    <button type="button" class="pw-eye" data-eye="${id}" aria-label="${t('Show password')}" title="${t('Show password')}">${icon('eye')}</button></div></label>`;
function wireEyes(scope = root) {
  scope.querySelectorAll('[data-eye]').forEach((b) => (b.onclick = () => {
    const input = scope.querySelector(`#${b.dataset.eye}`);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.innerHTML = String(icon(show ? 'eyeOff' : 'eye'));
    b.setAttribute('aria-label', show ? t('Hide password') : t('Show password'));
  }));
}

function renderLogin() {
  const { cfg, site } = loginCfg;
  root.innerHTML = String(html`
  <div class="login-wrap">${loginArt(site)}
    <main class="login-form"><div class="login-card">
      <div class="row between login-top"><a href="/" class="back-site">${icon('back', 'sm')} ${t('School website')}</a><div class="row" style="gap:4px">${toggles()}</div></div>
      ${login.notice ? html`<div class="form-note">${icon('info', 'sm')} <span>${login.notice}</span></div>` : ''}
      <h1 class="login-h">${t('Login')}</h1>
      <p class="muted">${t('For students, parents, teachers and staff.')}</p>
      <form id="loginForm" novalidate>
        <label class="field"><span>${t('Mobile number')}</span>
          <div class="phone-row"><span class="input cc">+91</span><input class="input" id="phoneInput" type="tel" inputmode="numeric" maxlength="10" placeholder="98XXXXXXXX" autocomplete="username" value="${login.phone}"></div></label>
        ${pwField('pwInput', t('Password'), 'current-password', html`<a href="#" data-forgot class="small">${t('Forgot password?')}</a>`)}
        <p class="form-error" id="err" role="alert">${login.error}</p>
        <button class="btn primary block lg" id="loginBtn">${t('Login')} ${icon('next', 'sm')}</button>
      </form>
      ${cfg.googleClientId ? html`<div class="or">${t('or')}</div><div id="googleBox"></div>` : ''}
      <p class="tiny muted center mt">${t('Not registered yet? Please contact the school office to add your mobile number.')}</p>
      ${cfg.demoMode ? html`<details class="demo-box" open><summary>${icon('info', 'sm')} ${t('Try a demo account')}</summary>
        <p class="tiny muted" style="margin:8px 0 0">${t('Tap a role to log in. Password for all demo accounts:')} <b>${cfg.demoPassword}</b></p>
        <div class="demo-accounts">${DEMO_ACCOUNTS.map(([n, p]) => html`<button type="button" class="chip brand" data-demo="${p}">${t(n)}</button>`)}</div></details>` : ''}
    </div></main>
  </div>`);

  wireToggles(root, renderLogin);
  wireEyes();
  const phoneInput = $('#phoneInput'), pwInput = $('#pwInput');
  const setError = (msg) => { login.error = msg; $('#err').textContent = msg; };
  phoneInput.addEventListener('input', () => { phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 10); login.phone = phoneInput.value; if (login.error) setError(''); });
  pwInput.addEventListener('input', () => { if (login.error) setError(''); });

  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const phone = phoneInput.value.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(phone)) { setError(errText('invalid_phone')); phoneInput.focus(); return; }
    if (!pwInput.value) { setError(t('Please enter your password.')); pwInput.focus(); return; }
    const btn = $('#loginBtn'); btn.disabled = true; btn.textContent = t('Logging you in…');
    try {
      const r = await api('/auth/login', { method: 'POST', body: { phone, password: pwInput.value } });
      Object.assign(login, { phone: '', error: '', notice: '' });
      await afterLogin(r.token);
    } catch (err) {
      btn.disabled = false; btn.innerHTML = String(html`${t('Login')} ${icon('next', 'sm')}`);
      setError(errText(err));
      pwInput.value = ''; pwInput.focus();
    }
  };
  $$('[data-demo]').forEach((b) => (b.onclick = () => { phoneInput.value = b.dataset.demo; pwInput.value = cfg.demoPassword || ''; login.phone = b.dataset.demo; $('#loginForm').requestSubmit(); }));
  $('[data-forgot]').onclick = (e) => {
    e.preventDefault();
    modal(t('Forgot password?'), html`
      <div class="row top" style="gap:16px"><span class="stat-ico">${icon('lock')}</span><div>
        <p>${t('Passwords are managed by the school. Ask your class teacher or the school office to reset it.')}</p>
        <p class="muted small">${t('They will give you a temporary password. After you log in with it, you will be asked to choose your own.')}</p>
        ${site.phone ? html`<a class="btn primary" href="tel:${site.phone}">${icon('phone', 'sm')} ${t('Call the school office')}</a>` : ''}</div></div>`);
  };
  setTimeout(() => (login.phone ? pwInput : phoneInput).focus(), 50);
  if (cfg.googleClientId) wireGoogle(cfg);
}

// After a reset (or for a new account) the person must choose their own password before using the app.
async function showSetPassword() {
  await loadLoginCfg();
  state.mustChangePassword = true;
  const { cfg, site } = loginCfg;
  root.innerHTML = String(html`
  <div class="login-wrap">${loginArt(site)}
    <main class="login-form"><div class="login-card">
      <div class="row between login-top"><a href="#" class="back-site" data-out>${icon('logout', 'sm')} ${t('Logout')}</a><div class="row" style="gap:4px">${toggles()}</div></div>
      <span class="stat-ico" style="margin-bottom:14px">${icon('lock')}</span>
      <h1 class="login-h">${t('Set your new password')}</h1>
      <p class="muted">${t('Namaste')}, <b>${state.user?.name}</b>. ${t('You logged in with a temporary password. Choose your own password to continue.')}</p>
      <form id="setPwForm" novalidate>
        ${pwField('newPw', t('New password'), 'new-password')}
        ${pwField('newPw2', t('Confirm new password'), 'new-password')}
        <p class="tiny muted" style="margin:-6px 0 8px">${t('At least {n} characters. Avoid your name or mobile number.', { n: cfg.minPassword || 6 })}</p>
        <p class="form-error" id="err" role="alert"></p>
        <button class="btn primary block lg" id="setPwBtn">${t('Save and continue')} ${icon('next', 'sm')}</button>
      </form>
    </div></main>
  </div>`);
  wireToggles(root, showSetPassword);
  wireEyes();
  $('[data-out]').onclick = (e) => { e.preventDefault(); logout(false); };
  const err = $('#err');
  $('#setPwForm').onsubmit = async (e) => {
    e.preventDefault();
    const a = $('#newPw').value, b = $('#newPw2').value;
    if (a.length < (cfg.minPassword || 6)) { err.textContent = errText('weak_password'); return $('#newPw').focus(); }
    if (a !== b) { err.textContent = t('The two passwords do not match.'); return $('#newPw2').focus(); }
    const btn = $('#setPwBtn'); btn.disabled = true;
    try {
      await api('/auth/password', { method: 'POST', body: { next: a } });
      state.mustChangePassword = false;
      toast(t('Your new password is saved.'), { type: 'success', icon: 'checkCircle' });
      await boot();
    } catch (ex) { err.textContent = errText(ex); btn.disabled = false; }
  };
  setTimeout(() => $('#newPw').focus(), 50);
}

function wireGoogle(cfg) {
  const go = () => {
    google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: async (resp) => {
      try { const r = await api('/auth/google', { method: 'POST', body: { credential: resp.credential } }); await afterLogin(r.token); }
      catch (err) { login.error = errText(err); renderLogin(); }
    } });
    google.accounts.id.renderButton($('#googleBox'), { theme: 'outline', size: 'large', width: 380, text: 'continue_with' });
  };
  if (window.google?.accounts) return go();
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = go;
  document.head.append(s);
}

async function afterLogin(token) {
  state.token = token; localStorage.setItem('ssm_token', token);
  await boot();
}
async function logout(expired = false) {
  if (state.token) api('/auth/logout', { method: 'POST' }).catch(() => {});
  state.socket?.disconnect(); state.socket = null;
  state.token = ''; localStorage.removeItem('ssm_token'); localStorage.removeItem('ssm_me');
  if ('caches' in window) caches.delete('ssm-api').catch(() => {}); // don't leave this user's data for the next person
  if (location.hash && !expired) history.replaceState(null, '', location.pathname);
  showLogin(expired ? t('Your session has ended. Please log in again.') : t('You have logged out.'));
}
window.addEventListener('ssm:logout', () => logout(false));
window.addEventListener('ssm:expired', () => logout(true));

// ---------- shell ----------
// Side menu grouped by purpose; the phone bottom bar shows the 4 things each role uses most + "More".
function navGroups() {
  const r = state.user.role;
  const learner = r === 'student' || r === 'parent';
  const groups = [
    ['', [['dashboard', 'home', 'Home']]],
    ['Learning', [['classes', 'video', 'Online Classes'], ['library', 'book', 'NCERT Library'], ['homework', 'homework', 'Homework']]],
    ['Progress', learner ? [['grades', 'grades', r === 'parent' ? 'Grades' : 'My Results'], ['attendance', 'attendance', 'Attendance']] : [['attendance', 'attendance', 'Attendance'], ['grades', 'grades', 'Marks']]],
    ['Messages', [['chat', 'chat', 'Chat'], ['notices', 'bell', 'Notices']]],
  ];
  if (isAdmin()) groups.push(['School office', [['analytics', 'activity', 'Analytics'], ['people', 'users', 'People']]]);
  groups.push(['', [['settings', 'settings', 'Settings']]]);
  return groups;
}
function bottomItems() {
  const r = state.user.role;
  const second = r === 'parent' ? ['homework', 'homework', 'Homework'] : ['classes', 'video', 'Classes'];
  const third = { student: ['library', 'book', 'Books'], parent: ['grades', 'grades', 'Grades'], teacher: ['attendance', 'attendance', 'Attendance'] }[r] || ['analytics', 'activity', 'Analytics'];
  return [['dashboard', 'home', 'Home'], second, third, ['chat', 'chat', 'Chat']];
}
const badgeFor = (k) => (k === 'chat' ? html`<span class="badge hidden" data-unread></span>` : k === 'notices' ? html`<span class="badge hidden" data-notices></span>` : '');
let titleText = '';
const setTitle = (s) => { titleText = s; const h = $('#pageTitle'); if (h) h.textContent = s; document.title = `${s} · ${t('Saraswati Shishu Mandir')}`; };

function renderShell() {
  const u = state.user;
  root.innerHTML = String(html`
  <div class="shell">
    <aside class="side" id="side" aria-label="${t('Menu')}">
      <div class="brand-row"><img src="/assets/logo-round.png" alt=""><div><b>${t('Saraswati Shishu Mandir')}</b><small>${t('Kadipur Khurd')}</small></div>
        <button class="btn ghost icon show-m side-close" data-close-menu aria-label="${t('Close')}">${icon('x')}</button></div>
      <nav class="nav">${navGroups().map(([label, items]) => html`${label ? html`<div class="nav-label">${t(label)}</div>` : html`<div class="nav-gap"></div>`}
        ${items.map(([k, ic, l]) => html`<a href="#/${k}" data-nav="${k}">${icon(ic)} <span>${t(l)}</span>${badgeFor(k)}</a>`)}`)}</nav>
      <div class="foot"><div class="row">${avatar(u)}<div class="grow"><div class="bold small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${u.name}</div><div class="tiny muted">${roleName(u.role)}${u.classNum ? ` · ${classLabel(u.classNum)}` : ''}</div></div>
        <button class="btn ghost icon" data-logout title="${t('Logout')}" aria-label="${t('Logout')}">${icon('logout')}</button></div></div>
    </aside>
    <div class="main">
      ${state.config.demoMode ? html`<div class="demo-bar">${icon('info', 'e')} ${t('Demo version with sample data — Phase 1 prototype')}</div>` : ''}
      <div class="offline-bar hidden" id="offline">${icon('wifiOff', 'sm')} ${t('You are offline — showing saved data')}</div>
      <header class="topbar">
        <h1 id="pageTitle">${titleText}</h1>
        ${toggles()}
        <a class="btn ghost icon bell" href="#/notices" title="${t('Notices')}" aria-label="${t('Notices')}">${icon('bell')}<span class="badge hidden" data-notices></span></a>
        <a href="#/settings" class="hide-m" title="${u.name}">${avatar(u, 'sm')}</a>
      </header>
      <main class="view" id="view"></main>
    </div>
    <nav class="bottom-nav" aria-label="${t('Menu')}">
      ${bottomItems().map(([k, ic, l]) => html`<a href="#/${k}" data-nav="${k}">${icon(ic)}<span>${t(l)}</span>${badgeFor(k)}</a>`)}
      <button type="button" data-menu>${icon('grid')}<span>${t('More')}</span><span class="badge hidden" data-notices></span></button>
    </nav>
  </div>`);
  wireToggles(root, renderShell);
  $('[data-logout]').onclick = () => logout(false);
  const side = $('#side');
  const closeMenu = () => { side.classList.remove('open'); $('.scrim')?.remove(); };
  $('[data-menu]').onclick = () => {
    side.classList.add('open');
    const scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.onclick = closeMenu;
    document.body.append(scrim);
  };
  $('[data-close-menu]').onclick = closeMenu;
  side.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMenu));
  updateConnectivity();
  setUnread(state.unreadChat);
  setNoticeBadge(state.unreadNotices || 0);
  route();
}

// Unread notices badge (on the bell, the menu and "More"): notices newer than the last visit to Notices.
const seenKey = () => `ssm_seen_notices_${state.user?.id}`;
function setNoticeBadge(n) {
  state.unreadNotices = n;
  $$('[data-notices]').forEach((b) => { b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n); });
}
async function refreshNotices() {
  try {
    const list = await api('/announcements');
    const seen = Number(localStorage.getItem(seenKey()) || 0);
    setNoticeBadge(list.filter((a) => a.createdAt > seen && a.authorId !== state.user.id).length);
  } catch { /* offline */ }
}
function markNoticesSeen() { localStorage.setItem(seenKey(), String(Date.now())); setNoticeBadge(0); }

// ---------- router ----------
let cleanup = null, seq = 0;
export const currentRoute = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
async function route() {
  if (!state.user) return;
  const [name, ...params] = currentRoute();
  const page = PAGES[name] ? name : 'dashboard';
  if (page === 'notices') markNoticesSeen();
  $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === page || (page === 'read' && a.dataset.nav === 'library') || (page === 'live' && a.dataset.nav === 'classes')));
  if (cleanup) { try { cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
  const view = $('#view'); if (!view) return;
  view.innerHTML = String(spinner());
  window.scrollTo(0, 0);
  const my = ++seq;
  try {
    const mod = await PAGES[page]();
    if (my !== seq) return;
    const c = await mod.default(view, params.filter(Boolean), { setTitle });
    if (my !== seq) { c?.(); return; }
    cleanup = typeof c === 'function' ? c : null;
  } catch (e) {
    console.error(e);
    if (my === seq) view.innerHTML = String(html`<div class="card empty"><div class="big">${icon('alert', 'e')}</div><p>${errText(e)}</p><button class="btn primary" onclick="location.reload()">${icon('refresh')} ${t('Try again')}</button></div>`);
  }
}
window.addEventListener('hashchange', route);

// ---------- connectivity, unread badge ----------
function updateConnectivity() { $('#offline')?.classList.toggle('hidden', navigator.onLine && !state.fromCache); }
window.addEventListener('online', updateConnectivity);
window.addEventListener('offline', updateConnectivity);
window.addEventListener('ssm:connectivity', updateConnectivity);
function setUnread(n) {
  state.unreadChat = n;
  $$('[data-unread]').forEach((b) => { b.textContent = n > 99 ? '99+' : n; b.classList.toggle('hidden', !n); });
}
export async function refreshUnread() {
  try { const list = await api('/conversations'); setUnread(list.reduce((s, c) => s + c.unread, 0)); } catch { /* offline */ }
}
window.addEventListener('ssm:refresh-unread', refreshUnread);

// ---------- realtime ----------
function connectSocket() {
  if (!window.io) return;
  state.socket?.disconnect();
  const s = window.io({ auth: { token: state.token } });
  state.socket = s;
  s.on('connect_error', (err) => { if (err.message === 'unauthorized') logout(true); });
  s.on('chat:message', (m) => {
    if (m.senderId === state.user.id) return;
    const [name, id] = currentRoute();
    if (name === 'chat' && id === m.convId) return;
    setUnread(state.unreadChat + 1);
    toast(m.text || t('Sent a file'), { title: m.sender?.name, icon: 'chat', action: { label: t('Open'), onClick: () => (location.hash = `#/chat/${m.convId}`) } });
  });
  s.on('announcement:new', (a) => { if (currentRoute()[0] === 'notices') markNoticesSeen(); else setNoticeBadge((state.unreadNotices || 0) + 1); }); s.on('announcement:new', (a) => toast(a.body.slice(0, 160), { title: a.title, icon: 'megaphone', type: a.important ? 'important' : '', timeout: a.important ? 12000 : 6000, action: { label: t('View'), onClick: () => (location.hash = '#/notices') } }));
  s.on('class:live', (c) => toast(`${t(c.subject)} · ${c.title}`, { title: t('Live class started'), icon: 'video', type: 'important', timeout: 20000, action: { label: t('Join'), onClick: () => (location.hash = `#/live/${c.id}`) } }));
  s.on('assignment:new', (a) => toast(a.title, { title: `${t('New homework')} · ${t(a.subject)}`, icon: 'homework', action: { label: t('Open'), onClick: () => (location.hash = `#/homework/${a.id}`) } }));
  s.on('submission:graded', (sb) => toast(`${t('Grade')}: ${sb.grade || '—'}`, { title: t('Your homework was checked'), icon: 'checkCircle', type: 'success' }));
  s.on('submission:new', (x) => toast(x.student, { title: t('New submission'), icon: 'inbox' }));
}

// ---------- boot ----------
async function boot() {
  applyTheme();
  if (!state.token) return showLogin();
  root.innerHTML = String(spinner());
  try {
    const me = await api('/me');
    Object.assign(state, { user: me.user, children: me.children, mt: me.mt, settings: me.settings, config: me.config, meta: me.meta });
    if (me.mustChangePassword) return showSetPassword();
    localStorage.setItem('ssm_me', JSON.stringify(me));
  } catch (e) {
    if (e.status === 401) return; // handled by the 'ssm:expired' listener
    const cached = e.code === 'offline' && localStorage.getItem('ssm_me');
    if (!cached) return showLogin();
    const me = JSON.parse(cached);
    Object.assign(state, { user: me.user, children: me.children, mt: me.mt, settings: me.settings, config: me.config, meta: me.meta, fromCache: true });
  }
  renderShell();
  connectSocket();
  refreshUnread();
  refreshNotices();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('SW failed', e));
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'navigate') location.hash = e.data.hash; });
}
boot();
