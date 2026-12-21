import { state, t, html, icon, api, $, toast, modal, avatar, fmtTime, fmtDate, fmtDateTime, classLabel, isStaff, isAdmin, listen, on, errText, confirmBox, formData, empty, pad } from '../core.js';
import { classRow } from './dashboard.js';

const resultChip = (r) => ({ P: html`<span class="chip green">${icon('checkCircle', 'e')} ${t('Present')}</span>`, L: html`<span class="chip amber">${icon('clock', 'e')} ${t('Late')}</span>`, A: html`<span class="chip red">${icon('xCircle', 'e')} ${t('Absent')}</span>`, joined: html`<span class="chip brand">${t('In class')}</span>`, not_joined: html`<span class="chip">${t('Not joined')}</span>` }[r] || html`<span class="chip">—</span>`);

export async function showClassReport(id) {
  const r = await api(`/classes/${id}/report`);
  const c = r.class;
  const counts = { P: 0, L: 0, A: 0 }; r.rows.forEach((x) => counts[x.result] != null && counts[x.result]++);
  modal(`${t('Class report')} · ${c.title}`, html`
    <p class="muted small">${classLabel(c.classNum)} · ${t(c.subject)} · ${c.teacher?.name} · ${c.startedAt ? fmtDateTime(c.startedAt) : ''} · ${Math.round(r.durationSec / 60)} ${t('min')}</p>
    <div class="row wrap mb"><span class="chip green">${t('Present')}: ${counts.P}</span><span class="chip amber">${t('Late')}: ${counts.L}</span><span class="chip red">${t('Absent')}: ${counts.A}</span></div>
    <div class="table-wrap"><table class="table"><thead><tr><th>${t('Student')}</th><th>${t('Joined at')}</th><th class="num">${t('Minutes')}</th><th class="num">${t('Camera on')}</th><th class="num">${t('Face seen')}</th><th>${t('Attendance')}</th></tr></thead><tbody>
      ${r.rows.map((x) => html`<tr><td><div class="row">${avatar(x.student, 'sm')} ${x.student.name}</div></td><td>${x.firstJoin ? fmtTime(x.firstJoin) : '—'}</td><td class="num">${x.minutes}</td><td class="num">${x.camPct}%</td><td class="num">${x.facePct == null ? '—' : x.facePct + '%'}</td><td>${resultChip(x.result)}</td></tr>`)}
    </tbody></table></div>
    <p class="tiny muted mt">${t('Rule: Present = in class for at least 60% of the time with face/camera visible at least half the time. Joined more than 10 minutes late = Late. Teachers can correct attendance in the register.')}</p>`, { wide: true });
}

function newClassForm(teachers) {
  const d = new Date(Date.now() + 10 * 60e3);
  const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const m = modal(t('Schedule an online class'), html`<form>
    <div class="field"><span>${t('Topic')}</span><input class="input" name="title" required placeholder="${t('e.g. Chapter 3 — Metals and Non-metals')}"></div>
    <div class="grid c2" style="gap:0 12px">
      <div class="field"><span>${t('Class')}</span><select class="input" name="classNum">${state.meta.classNums.map((n) => html`<option value="${n}">${classLabel(n)}</option>`)}</select></div>
      <div class="field"><span>${t('Subject')}</span><select class="input" name="subject">${state.meta.subjects.map((s) => html`<option value="${s}" ${state.user.subjects?.[0] === s ? 'selected' : ''}>${t(s)}</option>`)}</select></div>
      <div class="field"><span>${t('Date & time')}</span><input class="input" type="datetime-local" name="startAt" value="${local}" required></div>
      <div class="field"><span>${t('Duration (minutes)')}</span><input class="input" type="number" name="durationMin" value="40" min="5" max="240"></div>
    </div>
    ${isAdmin() ? html`<div class="field"><span>${t('Teacher')}</span><select class="input" name="teacherId">${teachers.map((x) => html`<option value="${x.id}">${x.name}</option>`)}</select></div>` : ''}
    <button class="btn primary block">${icon('plus')} ${t('Schedule class')}</button></form>`);
  return new Promise((resolve) => {
    m.el.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const f = formData(e.target);
      try { await api('/classes', { method: 'POST', body: { ...f, startAt: new Date(f.startAt).getTime() } }); m.close(); toast(t('Class scheduled. Students will see it in their timetable.'), { type: 'success' }); resolve(true); }
      catch (err) { toast(errText(err), { type: 'error' }); }
    };
  });
}

export default async function (view, params, { setTitle }) {
  setTitle(t('Online Classes'));
  const u = state.user;
  const teachers = isAdmin() ? await api('/users?role=teacher') : [];
  const canHost = (c) => c.teacherId === u.id || isAdmin();

  async function load() {
    const list = await api('/classes');
    const live = list.filter((c) => c.status === 'live');
    const upcoming = list.filter((c) => c.status === 'scheduled');
    const past = list.filter((c) => c.status === 'ended').reverse();
    const actions = (c) => {
      if (c.status === 'live') return html`<a class="btn danger sm" href="#/live/${c.id}">${icon('video', 'sm')} ${canHost(c) ? t('Enter class') : t('Join')}</a>`;
      if (c.status === 'scheduled') return canHost(c)
        ? html`<div class="row"><button class="btn primary sm" data-start="${c.id}">${icon('video', 'sm')} ${t('Start')}</button><button class="btn ghost icon sm" data-del="${c.id}" title="${t('Delete')}">${icon('trash', 'sm')}</button></div>`
        : html`<span class="chip brand">${t('Starts')} ${fmtTime(c.startAt)}</span>`;
      if (isStaff()) return html`<button class="btn sm" data-report="${c.id}">${icon('grades', 'sm')} ${t('Report')}</button>`;
      return u.role === 'student' ? resultChip(c.myResult) : html`<span class="chip">${t('Ended')}</span>`;
    };
    view.innerHTML = String(html`<div class="stack">
      <div class="row between wrap"><p class="muted" style="margin:0">${u.role === 'student' ? t('Join live classes with your camera and mic on — your attendance is marked automatically.') : t('Schedule classes, go live with camera, mic and screen sharing. Attendance is recorded automatically.')}</p>
        ${isStaff() ? html`<button class="btn primary" data-new>${icon('plus')} ${t('Schedule class')}</button>` : ''}</div>
      ${live.length ? html`<div class="card"><div class="card-h"><h3><span class="chip live">${t('LIVE')}</span> ${t('Live now')}</h3></div><div class="list">${live.map((c) => classRow(c, actions(c)))}</div></div>` : ''}
      <div class="card"><div class="card-h"><h3>${icon('calendar', 'e')} ${t('Upcoming')}</h3></div>${upcoming.length ? html`<div class="list">${upcoming.map((c) => classRow(c, actions(c)))}</div>` : empty('calendar', t('No upcoming classes.'))}</div>
      <div class="card"><div class="card-h"><h3>${icon('clock', 'e')} ${t('Past classes')}</h3></div>${past.length ? html`<div class="list">${past.slice(0, 20).map((c) => classRow(c, actions(c)))}</div>` : empty('inbox', t('No past classes yet.'))}</div>
    </div>`);
  }
  await load();

  const offs = [
    on(view, 'click', '[data-new]', async () => { if (await newClassForm(teachers)) load(); }),
    on(view, 'click', '[data-start]', async (e, b) => {
      try { await api(`/classes/${b.dataset.start}/start`, { method: 'POST' }); location.hash = `#/live/${b.dataset.start}`; }
      catch (err) { toast(errText(err), { type: 'error' }); }
    }),
    on(view, 'click', '[data-del]', async (e, b) => { if (await confirmBox(t('Delete this class?'))) { await api(`/classes/${b.dataset.del}`, { method: 'DELETE' }).catch((err) => toast(errText(err), { type: 'error' })); load(); } }),
    on(view, 'click', '[data-report]', (e, b) => showClassReport(b.dataset.report).catch((err) => toast(errText(err), { type: 'error' }))),
    listen('class:live', load),
  ];
  return () => offs.forEach((f) => f());
}
