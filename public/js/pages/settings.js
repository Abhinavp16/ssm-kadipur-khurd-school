import { state, t, html, icon, api, $, toast, avatar, roleName, classLabel, isAdmin, on, errText, fmtSize, PASSWORD_HINT, passwordOk } from '../core.js';
import { setLang, setTheme } from '../app.js';
import { pushStatus, enablePush, disablePush } from '../push.js';

export default async function (view, params, { setTitle }) {
  setTitle(t('Settings'));
  const u = state.user;

  async function render() {
    const push = await pushStatus().catch(() => 'unsupported');
    let storage = null;
    try { const est = await navigator.storage?.estimate(); storage = est?.usage; } catch { /* not supported */ }
    const s = state.settings;
    view.innerHTML = String(html`<div class="stack" style="max-width:820px">
      <div class="card row wrap">${avatar(u, 'lg')}<div class="grow"><h2 style="margin:0">${u.name}</h2><div class="muted">${roleName(u.role)}${u.classNum ? ` · ${classLabel(u.classNum)}` : ''}</div>
        <div class="small muted">${icon('smartphone', 'e')} +91 ${u.phone || '—'}${u.email ? html` · ${icon('mail', 'e')} ${u.email}` : ''}</div></div>
        <button class="btn" data-logout>${icon('logout')} ${t('Logout')}</button></div>

      <form class="card" id="pwForm" autocomplete="on"><h3>${icon('key', 'e')} ${t('Password')}</h3>
        <p class="small muted">${t('Change the password you use to log in. Your other devices will be signed out.')}</p>
        <input type="text" name="username" value="${u.phone || ''}" autocomplete="username" hidden>
        <div class="grid c3" style="gap:0 12px">
          <label class="field"><span>${t('Current password')}</span><input class="input" type="password" name="current" autocomplete="current-password"></label>
          <label class="field"><span>${t('New password')}</span><input class="input" type="password" name="next" autocomplete="new-password"></label>
          <label class="field"><span>${t('Confirm new password')}</span><input class="input" type="password" name="next2" autocomplete="new-password"></label>
        </div>
        <p class="tiny muted" style="margin:-4px 0 10px">${t(PASSWORD_HINT)}</p>
        <div class="row wrap between"><label class="check"><input type="checkbox" data-showpw> ${t('Show passwords')}</label><button class="btn primary">${icon('check', 'sm')} ${t('Change password')}</button></div>
        <p class="form-error" id="pwErr" role="alert"></p></form>

      <div class="card"><h3>${icon('globe', 'e')} ${t('Language')}</h3><div class="seg">${[['en', 'English'], ['hi', 'हिन्दी']].map(([k, l]) => html`<button class="${state.lang === k ? 'on' : ''}" data-lang="${k}">${l}</button>`)}</div>
        <p class="tiny muted mt">${t('More regional languages can be added easily.')}</p></div>

      <div class="card"><h3>${icon('moon', 'e')} ${t('Appearance')}</h3><div class="seg">${[['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as phone']].map(([k, l]) => html`<button class="${state.theme === k ? 'on' : ''}" data-themeval="${k}">${t(l)}</button>`)}</div></div>

      <div class="card"><h3>${icon('bell', 'e')} ${t('Push notifications')}</h3>
        <p class="small muted">${t('Get important notices, live-class alerts and homework updates on this device, even when the app is closed.')}</p>
        ${push === 'on' ? html`<div class="row wrap"><span class="chip green">${icon('checkCircle', 'e')} ${t('On for this device')}</span><button class="btn sm" data-ptest>${t('Send test notification')}</button><button class="btn sm ghost" data-poff>${t('Turn off')}</button></div>`
          : push === 'blocked' ? html`<span class="chip red">${t('Blocked in browser settings')}</span>`
          : push === 'unsupported' ? html`<span class="chip">${t('Not supported on this browser')}</span>`
          : html`<button class="btn primary" data-pon>${icon('bell')} ${t('Turn on notifications')}</button>`}</div>

      <div class="card"><h3>${icon('wifi', 'e')} ${t('Offline mode')}</h3>
        <p class="small muted">${t('The app opens without internet and shows the last loaded data. Saved book chapters can be read offline.')}</p>
        <div class="row wrap"><span class="chip">${t('Storage used')}: ${storage != null ? fmtSize(storage) : '—'}</span><a class="btn sm" href="#/library">${icon('book', 'sm')} ${t('Saved books')}</a><button class="btn sm ghost" data-clear>${icon('trash', 'sm')} ${t('Clear offline data')}</button></div></div>

      ${isAdmin() ? html`<form class="card" id="site"><h3>${icon('building', 'e')} ${t('School website details')}</h3><p class="small muted">${t('Shown on the public website home page.')}</p>
        <div class="grid c2" style="gap:0 12px">
          <div class="field"><span>${t('School name')}</span><input class="input" name="schoolName" value="${s.schoolName || ''}"></div>
          <div class="field"><span>${t('Place')}</span><input class="input" name="place" value="${s.place || ''}"></div>
          <div class="field"><span>${t('Phone')}</span><input class="input" name="phone" value="${s.phone || ''}"></div>
          <div class="field"><span>${t('Email')}</span><input class="input" name="email" value="${s.email || ''}"></div>
        </div>
        <div class="field"><span>${t('Address')}</span><input class="input" name="address" value="${s.address || ''}"></div>
        <div class="field"><span>${t('About the school')}</span><textarea class="input" name="about">${s.about || ''}</textarea></div>
        <div class="row"><button class="btn primary">${icon('check')} ${t('Save')}</button><a class="btn" href="/" target="_blank">${icon('external', 'sm')} ${t('Open website')}</a></div></form>` : ''}

      <div class="card"><h3>${icon('info', 'e')} ${t('About this app')}</h3><p class="small muted" style="margin:0">${t('Saraswati Shishu Mandir, Kadipur Khurd — school app.')} v1.0 · ${t('Your files and chats are private to the people they are shared with.')}</p>
        <p class="small muted">“Swayameva Mrugendrata” · स्वयमेव मृगेन्द्रता</p></div>
    </div>`);
  }
  await render();

  const offs = [
    on(view, 'click', '[data-lang]', (e, b) => setLang(b.dataset.lang)),
    on(view, 'click', '[data-themeval]', (e, b) => { setTheme(b.dataset.themeval); render(); }),
    on(view, 'click', '[data-logout]', () => window.dispatchEvent(new Event('ssm:logout'))),
    on(view, 'click', '[data-pon]', async () => { await enablePush(); render(); }),
    on(view, 'click', '[data-poff]', async () => { await disablePush(); toast(t('Notifications turned off for this device.')); render(); }),
    on(view, 'click', '[data-ptest]', async () => { await api('/push/test', { method: 'POST' }); toast(t('Test notification sent.')); }),
    on(view, 'click', '[data-clear]', async () => { for (const k of ['ssm-books', 'ssm-api']) await caches.delete(k); toast(t('Offline data cleared.')); render(); }),
    on(view, 'change', '[data-showpw]', (e, c) => view.querySelectorAll('#pwForm input[type=password], #pwForm input[data-pw]').forEach((i) => { i.dataset.pw = '1'; i.type = c.checked ? 'text' : 'password'; })),
    on(view, 'submit', '#pwForm', async (e, f) => {
      e.preventDefault();
      const err = f.querySelector('#pwErr'); err.textContent = '';
      if (!passwordOk(f.next.value)) { err.textContent = errText('weak_password'); return f.next.focus(); }
      if (f.next.value !== f.next2.value) { err.textContent = t('The two passwords do not match.'); return f.next2.focus(); }
      try { await api('/auth/password', { method: 'POST', body: { current: f.current.value, next: f.next.value } }); f.reset(); toast(t('Password changed. Your other devices were signed out.'), { type: 'success', icon: 'checkCircle' }); }
      catch (ex) { err.textContent = errText(ex); }
    }),
    on(view, 'submit', '#site', async (e) => {
      e.preventDefault();
      try { state.settings = await api('/settings', { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) }); toast(t('Saved.'), { type: 'success' }); }
      catch (err) { toast(errText(err), { type: 'error' }); }
    }),
  ];
  return () => offs.forEach((f) => f());
}
