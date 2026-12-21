import { state, t, html, icon, api, $, $$, toast, modal, avatar, fmtDateTime, ago, classLabel, roleName, isStaff, isAdmin, on, errText, confirmBox, empty, listen } from '../core.js';

function newNotice(onDone) {
  const m = modal(t('Post a notice'), html`<form>
    <div class="field"><span>${t('Title')}</span><input class="input" name="title" required maxlength="140"></div>
    <div class="field"><span>${t('Message')}</span><textarea class="input" name="body" maxlength="4000" required></textarea></div>
    <div class="field"><span>${t('Who should see it? (leave empty for everyone)')}</span><div>${['teacher', 'student', 'parent'].map((r) => html`<label class="check"><input type="checkbox" name="role" value="${r}"> ${roleName(r)}</label>`)}</div></div>
    <div class="field"><span>${t('Only for classes (optional)')}</span><div>${state.meta.classNums.map((n) => html`<label class="check"><input type="checkbox" name="cls" value="${n}"> ${classLabel(n)}</label>`)}</div></div>
    <label class="check mb"><input type="checkbox" name="important"> ${icon('bell', 'e')} ${t('Important — send push notification to phones')}</label>
    ${isAdmin() ? html`<label class="check mb"><input type="checkbox" name="public"> ${icon('globe', 'e')} ${t('Also show on the public school website')}</label>` : ''}
    <button class="btn primary block mt">${icon('send')} ${t('Post notice')}</button></form>`);
  m.el.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = { title: f.title.value, body: f.body.value, important: f.important.checked, public: !!f.public?.checked, roles: $$('[name=role]:checked', f).map((x) => x.value), classNums: $$('[name=cls]:checked', f).map((x) => Number(x.value)) };
    try { await api('/announcements', { method: 'POST', body }); m.close(); toast(body.important ? t('Notice posted and push notification sent.') : t('Notice posted.'), { type: 'success' }); onDone(); }
    catch (err) { toast(errText(err), { type: 'error' }); }
  };
}

export default async function (view, params, { setTitle }) {
  setTitle(t('Notices'));
  const u = state.user;
  async function load() {
    const list = await api('/announcements');
    view.innerHTML = String(html`<div class="stack" style="max-width:860px">
      <div class="row between wrap"><p class="muted" style="margin:0">${t('Important school announcements. Important notices are also sent as push notifications.')}</p>${isStaff() ? html`<button class="btn primary" data-new>${icon('plus')} ${t('Post notice')}</button>` : ''}</div>
      ${list.length ? list.map((a) => html`<div class="card" style="${a.important ? 'border-left:4px solid var(--saffron)' : ''}">
        <div class="row between top"><div class="row">${avatar(a.author, 'sm')}<div><div class="small bold">${a.author?.name}</div><div class="tiny muted">${fmtDateTime(a.createdAt)} · ${ago(a.createdAt)}</div></div></div>
          <div class="row">${a.important ? html`<span class="chip amber">${icon('bell', 'e')} ${t('Important')}</span>` : ''}${a.public ? html`<span class="chip brand">${icon('globe', 'e')} ${t('Website')}</span>` : ''}
          ${a.authorId === u.id || isAdmin() ? html`<button class="btn ghost icon sm" data-del="${a.id}" title="${t('Delete')}">${icon('trash', 'sm')}</button>` : ''}</div></div>
        <h3 class="mt">${a.title}</h3><p style="white-space:pre-wrap;margin:0">${a.body}</p>
        ${a.roles.length || a.classNums.length ? html`<div class="row wrap mt">${a.roles.map((r) => html`<span class="chip">${roleName(r)}</span>`)}${a.classNums.map((n) => html`<span class="chip">${classLabel(n)}</span>`)}</div>` : ''}
      </div>`) : html`<div class="card">${empty('inbox', t('No notices yet.'))}</div>`}</div>`);
  }
  await load();
  const offs = [
    on(view, 'click', '[data-new]', () => newNotice(load)),
    on(view, 'click', '[data-del]', async (e, b) => { if (await confirmBox(t('Delete this notice?'))) { await api(`/announcements/${b.dataset.del}`, { method: 'DELETE' }).catch((err) => toast(errText(err), { type: 'error' })); load(); } }),
    listen('announcement:new', load),
  ];
  return () => offs.forEach((f) => f());
}
