// Host / principal analytics: who is online, who is in which live class (with camera & face status),
// class sessions with attendance, and per-student participation (minutes, camera %, reading time).
import { state, t, html, icon, api, $, toast, avatar, fmtDateTime, fmtTime, classLabel, roleName, subjStyle, listen, on, barChart, downloadCsv, empty, errText, classShort } from '../core.js';
import { showClassReport } from './classes.js';

export default async function (view, params, { setTitle }) {
  setTitle(t('Analytics'));
  let data = null, clsFilter = 'all', sortKey = 'minutes';

  async function load() {
    data = await api('/analytics');
    render();
  }
  function render() {
    const inClass = data.live.reduce((s, c) => s + c.peers.filter((p) => p.role === 'student').length, 0);
    const students = data.students.filter((s) => clsFilter === 'all' || s.student.classNum === Number(clsFilter)).sort((a, b) => (b[sortKey] ?? -1) - (a[sortKey] ?? -1));
    const byClass = state.meta.classNums.map((n) => { const l = data.students.filter((s) => s.student.classNum === n && s.attendancePct != null); return { label: classShort(n), value: l.length ? Math.round(l.reduce((a, s) => a + s.attendancePct, 0) / l.length) : null }; });
    const avgAtt = data.students.filter((s) => s.attendancePct != null);
    view.innerHTML = String(html`<div class="stack">
      <div class="grid c4">
        <div class="card stat-card"><div class="stat-ico green">${icon('activity')}</div><div class="stat"><span class="v">${data.online.length}</span><span class="k">${t('Online now')}</span></div></div>
        <div class="card stat-card"><div class="stat-ico red">${icon('video')}</div><div class="stat"><span class="v">${data.live.length}</span><span class="k">${t('Live classes')}</span></div></div>
        <div class="card stat-card"><div class="stat-ico saffron">${icon('users')}</div><div class="stat"><span class="v">${inClass}</span><span class="k">${t('Students in class now')}</span></div></div>
        <div class="card stat-card"><div class="stat-ico">${icon('attendance')}</div><div class="stat"><span class="v">${avgAtt.length ? Math.round(avgAtt.reduce((a, s) => a + s.attendancePct, 0) / avgAtt.length) : '—'}%</span><span class="k">${t('Average attendance')}</span></div></div>
      </div>

      <div class="card"><div class="card-h"><h3><span class="chip live">${t('LIVE')}</span> ${t('Classes running now')}</h3><span class="tiny muted">${t('Updates automatically')}</span></div>
        ${data.live.length ? data.live.map((c) => html`<div class="note"><div class="row between wrap"><div><b>${subjStyle(c.class.subject).em} ${c.class.title}</b><div class="small muted">${classLabel(c.class.classNum)} · ${t(c.class.subject)} · ${c.class.teacher?.name} · ${t('started')} ${fmtTime(c.class.startedAt)}</div></div>
            <div class="row"><span class="chip brand">${c.peers.filter((p) => p.role === 'student').length}/${c.rows.length} ${t('students')}</span><a class="btn sm" href="#/live/${c.class.id}">${icon('eye', 'sm')} ${t('Observe')}</a></div></div>
          <div class="row wrap mt">${c.peers.map((p) => html`<span class="chip ${p.role !== 'student' ? 'brand' : !p.camOn ? 'red' : p.face === false ? 'amber' : 'green'}" title="${roleName(p.role)}">${p.isHost ? html`${icon('user', 'e')}` : p.camOn ? html`${icon('camera', 'e')}` : html`${icon('videoOff', 'e')}`} ${p.name}${p.role === 'student' && p.face === true ? html` ${icon('smile', 'e')}` : ''}${p.hand ? html` ${icon('hand', 'e')}` : ''}</span>`)}</div>
          <div class="row wrap mt">${c.rows.filter((r) => r.result === 'not_joined').map((r) => html`<span class="chip">${r.student.name} · ${t('not joined')}</span>`)}</div></div>`) : html`<p class="muted">${t('No live classes right now.')}</p>`}</div>

      <div class="grid c2">
        <div class="card"><h3>${icon('activity', 'e')} ${t('Who is online')}</h3>
          ${data.online.length ? html`<div class="list">${data.online.map((o) => html`<div class="list-item">${avatar(o.user, 'sm')}<div class="grow"><div class="small bold">${o.user.name}</div><div class="tiny muted">${roleName(o.user.role)}${o.user.classNum ? ' · ' + classLabel(o.user.classNum) : ''}</div></div>
            ${o.where?.type === 'class' ? html`<span class="chip red">${icon('video', 'e')} ${o.where.title}</span>` : o.where?.type === 'reading' ? html`<span class="chip brand">${icon('book', 'e')} ${o.where.title}</span>` : html`<span class="chip green">${t('Online')}</span>`}</div>`)}</div>` : html`<p class="muted">${t('Nobody else is online.')}</p>`}</div>
        <div class="card"><h3>${icon('grades', 'e')} ${t('Average attendance by class')}</h3>${barChart(byClass)}</div>
      </div>

      <div class="card"><div class="card-h"><h3>${icon('video', 'e')} ${t('Online class sessions (last 30 days)')}</h3></div>
        ${data.sessions.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>${t('Class')}</th><th>${t('Topic')}</th><th>${t('Teacher')}</th><th>${t('When')}</th><th class="num">${t('Joined')}</th><th class="num">P</th><th class="num">L</th><th class="num">A</th><th></th></tr></thead><tbody>
          ${data.sessions.map((s) => html`<tr><td>${classLabel(s.classNum)}</td><td>${subjStyle(s.subject).em} ${s.title}</td><td>${s.teacher?.name}</td><td>${fmtDateTime(s.startedAt)}</td><td class="num">${s.joined}/${s.total}</td><td class="num" style="color:var(--green)">${s.present}</td><td class="num" style="color:var(--amber)">${s.late}</td><td class="num" style="color:var(--red)">${s.absent}</td><td>${s.status === 'live' ? html`<span class="chip live">${t('LIVE')}</span>` : html`<button class="btn sm" data-report="${s.id}">${t('Report')}</button>`}</td></tr>`)}
        </tbody></table></div>` : empty('inbox', t('No class sessions yet.'))}</div>

      <div class="card"><div class="card-h wrap"><h3>${icon('gradCap', 'e')} ${t('Student participation')}</h3>
        <div class="row wrap"><select class="input sm" data-cls style="width:auto"><option value="all">${t('All classes')}</option>${state.meta.classNums.map((n) => html`<option value="${n}" ${String(n) === clsFilter ? 'selected' : ''}>${classLabel(n)}</option>`)}</select>
          <select class="input sm" data-sort style="width:auto">${[['minutes', 'Sort: class minutes'], ['sessionsAttended', 'Sort: classes attended'], ['readingMin', 'Sort: reading time'], ['attendancePct', 'Sort: attendance %']].map(([k, l]) => html`<option value="${k}" ${k === sortKey ? 'selected' : ''}>${t(l)}</option>`)}</select>
          <button class="btn sm" data-csv>${icon('download', 'sm')} CSV</button></div></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>${t('Student')}</th><th>${t('Class')}</th><th class="num">${t('Classes attended')}</th><th class="num">${t('Class minutes')}</th><th class="num">${t('Camera on')}</th><th class="num">${t('Reading (min)')}</th><th class="num">${t('Homework submitted')}</th><th class="num">${t('Attendance')}</th></tr></thead><tbody>
          ${students.map((s) => html`<tr><td><div class="row">${avatar(s.student, 'sm')} ${s.student.name}</div></td><td>${classLabel(s.student.classNum)}</td><td class="num">${s.sessionsAttended}/${s.sessionsHeld}</td><td class="num"><b>${s.minutes}</b></td><td class="num">${s.camPct == null ? '—' : s.camPct + '%'}</td><td class="num">${s.readingMin}</td><td class="num">${s.submissions}</td><td class="num" style="color:${s.attendancePct >= 75 ? 'var(--green)' : 'var(--red)'}">${s.attendancePct ?? '—'}%</td></tr>`)}
        </tbody></table></div></div>
    </div>`);
  }
  await load();
  let pending = null;
  const offs = [
    listen('live:update', () => { clearTimeout(pending); pending = setTimeout(() => load().catch(() => {}), 600); }),
    on(view, 'click', '[data-report]', (e, b) => showClassReport(b.dataset.report).catch((err) => toast(errText(err), { type: 'error' }))),
    on(view, 'change', '[data-cls]', (e, s) => { clsFilter = s.value; render(); }),
    on(view, 'change', '[data-sort]', (e, s) => { sortKey = s.value; render(); }),
    on(view, 'click', '[data-csv]', () => downloadCsv('student-participation.csv', [['Name', 'Class', 'Classes attended', 'Classes held', 'Class minutes', 'Camera on %', 'Reading minutes', 'Homework submitted', 'Attendance %'], ...data.students.map((s) => [s.student.name, classLabel(s.student.classNum), s.sessionsAttended, s.sessionsHeld, s.minutes, s.camPct, s.readingMin, s.submissions, s.attendancePct])])),
  ];
  const poll = setInterval(() => load().catch(() => {}), 30000);
  return () => { offs.forEach((f) => f()); clearInterval(poll); clearTimeout(pending); };
}
