import { state, t, html, icon, api, $, avatar, fmtTime, fmtDate, ago, classLabel, subjStyle, isAdmin, listen, cbseGrade } from '../core.js';
import { pushStatus, enablePush } from '../push.js';

const stat = (ico, color, value, label, sub = '') => html`<div class="card stat-card"><div class="stat-ico ${color}">${icon(ico)}</div><div class="stat"><span class="v">${value}</span><span class="k">${label}</span>${sub ? html`<span class="tiny muted">${sub}</span>` : ''}</div></div>`;
const pct = (v) => (v == null ? '—' : `${v}%`);

export const classRow = (c, actions = '') => {
  const s = subjStyle(c.subject);
  return html`<div class="list-item">
    <div class="stat-ico" style="background:${s.color}1a;color:${s.color};font-size:1.3rem">${s.em}</div>
    <div class="grow"><div class="bold">${c.title}</div>
      <div class="small muted">${classLabel(c.classNum)} · ${t(c.subject)} · ${c.teacher?.name || ''}</div>
      <div class="tiny muted">${icon('clock', 'sm')} ${fmtDate(c.startAt, { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtTime(c.startAt)} · ${c.durationMin} ${t('min')}</div></div>
    ${actions}</div>`;
};
export const noticeRow = (a) => html`<div class="list-item top"><div class="stat-ico ${a.important ? 'saffron' : ''}">${icon('bell')}</div><div class="grow"><div class="bold">${a.important ? html`${icon('alert', 'e')} ` : ''}${a.title}</div><div class="small muted" style="white-space:pre-wrap">${a.body.length > 160 ? a.body.slice(0, 160) + '…' : a.body}</div><div class="tiny muted">${a.author?.name} · ${ago(a.createdAt)}</div></div></div>`;

export default async function (view, params, { setTitle }) {
  setTitle(t('Home'));
  const u = state.user;
  const [d, lib, push] = await Promise.all([
    api('/dashboard'),
    u.role === 'student' ? api('/library').catch(() => null) : null,
    pushStatus().catch(() => 'unsupported'),
  ]);
  const hour = new Date().getHours();
  const greet = hour < 12 ? t('Good morning') : hour < 17 ? t('Good afternoon') : t('Good evening');
  const books = lib ? Object.values(lib.classes).flat() : [];

  const studentBlock = (s, forParent = false) => {
    const readMin = Math.round(Object.values(s.reading || {}).reduce((a, b) => a + b, 0) / 60);
    return html`
      ${forParent ? html`<div class="card-h"><div class="row">${avatar(s.student)}<div><h2 style="margin:0">${s.student.name}</h2><div class="small muted">${classLabel(s.student.classNum)} · ${t('Roll no.')} ${s.student.roll || '—'}</div></div></div>
        <div class="row"><a class="btn sm" href="#/grades/${s.student.id}">${icon('grades', 'sm')} ${t('Grades')}</a><a class="btn sm" href="#/attendance/${s.student.id}">${icon('attendance', 'sm')} ${t('Attendance')}</a></div></div>` : ''}
      <div class="grid c4">
        ${stat('attendance', 'green', pct(s.attendance.pct), t('Attendance'), `${s.attendance.P + s.attendance.L}/${s.attendance.total} ${t('days')}`)}
        ${stat('grades', '', pct(s.latest?.pct), t('Latest exam'), s.latest ? `${t(s.latest.exam.name)} · ${cbseGrade(s.latest.pct)}` : '')}
        ${stat('homework', 'saffron', s.pending.length, t('Pending homework'))}
        ${stat('book', 'red', readMin, t('Minutes reading'))}
      </div>`;
  };

  let roleBlock = '';
  if (u.role === 'student') {
    const top = Object.entries(d.reading || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([code]) => books.find((b) => b.code === code)).filter(Boolean);
    roleBlock = html`${studentBlock(d)}
      <div class="grid c2">
        <div class="card"><div class="card-h"><h3>${icon('notes', 'e')} ${t('Pending homework')}</h3><a href="#/homework" class="small">${t('View all')}</a></div>
          ${d.pending.length ? html`<div class="list">${d.pending.slice(0, 4).map((a) => html`<a class="list-item link" href="#/homework/${a.id}" style="color:inherit;text-decoration:none"><span class="subject-dot" style="background:${subjStyle(a.subject).color}"></span><div class="grow"><div class="bold">${a.title}</div><div class="tiny muted">${t(a.subject)} · ${t('Due')} ${fmtDate(a.dueAt, { day: 'numeric', month: 'short' })}</div></div>${icon('next', 'sm')}</a>`)}</div>` : html`<div class="empty">${icon('checkCircle', 'e')} ${t('All homework done!')}</div>`}</div>
        <div class="card"><div class="card-h"><h3>${icon('book', 'e')} ${t('Continue reading')}</h3><a href="#/library" class="small">${t('Library')}</a></div>
          ${top.length ? html`<div class="list">${top.map((b) => html`<a class="list-item link" href="#/library/${b.code}" style="color:inherit;text-decoration:none"><span style="font-size:1.4rem">${subjStyle(b.subject).em}</span><div class="grow"><div class="bold">${b.title}</div><div class="tiny muted">${t(b.subject)} · ${Math.round((d.reading[b.code] || 0) / 60)} ${t('min read')}</div></div>${icon('next', 'sm')}</a>`)}</div>` : html`<div class="empty">${icon('book', 'e')} ${t('Open the NCERT Library to start reading.')}</div>`}</div>
      </div>`;
  } else if (u.role === 'parent') {
    roleBlock = d.children.map((c) => html`<div class="card">${studentBlock(c, true)}
      ${c.pending.length ? html`<div class="mt small"><b>${t('Pending homework')}:</b> ${c.pending.map((a) => `${t(a.subject)} — ${a.title}`).join(' · ')}</div>` : ''}</div>`);
  } else if (u.role === 'teacher') {
    roleBlock = html`
      <div class="row wrap"><a class="btn primary" href="#/classes">${icon('video')} ${t('Start a class')}</a><a class="btn" href="#/homework">${icon('plus')} ${t('New homework')}</a><a class="btn" href="#/attendance">${icon('attendance')} ${t('Mark attendance')}</a><a class="btn" href="#/notices">${icon('bell')} ${t('Post notice')}</a></div>
      <div class="grid c2">
        <div class="card"><div class="card-h"><h3>${icon('inbox', 'e')} ${t('Work to check')}</h3><span class="chip brand">${d.toGrade.length}</span></div>
          ${d.toGrade.length ? html`<div class="list">${d.toGrade.slice(0, 5).map((s) => html`<a class="list-item link" href="#/homework/${s.assignmentId}" style="color:inherit;text-decoration:none">${avatar(s.student, 'sm')}<div class="grow"><div class="bold small">${s.student.name}</div><div class="tiny muted">${s.assignment} · ${ago(s.submittedAt)}</div></div>${icon('next', 'sm')}</a>`)}</div>` : html`<div class="empty">${icon('checkCircle', 'e')} ${t('Nothing to check right now.')}</div>`}</div>
        <div class="card"><h3>${icon('calendar', 'e')} ${t('Attendance today')}</h3><div class="row wrap mt">${d.attendanceMarked.map((x) => html`<a href="#/attendance" class="chip ${x.marked ? 'green' : 'amber'}">${classLabel(x.classNum)} · ${x.marked ? t('Marked') : t('Not marked')}</a>`)}</div></div>
      </div>`;
  } else if (isAdmin()) {
    const a = d.attendanceToday;
    roleBlock = html`
      <div class="grid c4">
        ${stat('users', '', d.counts.students, t('Students'))}
        ${stat('user', 'saffron', d.counts.teachers, t('Teachers'))}
        ${stat('users', 'green', d.counts.parents, t('Parents'))}
        ${stat('activity', 'red', d.counts.online, t('Online now'))}
      </div>
      <div class="grid c2">
        <div class="card"><div class="card-h"><h3>${icon('calendar', 'e')} ${t('Attendance today')}</h3><a href="#/attendance" class="small">${t('Open register')}</a></div>
          ${a.total ? html`<div class="row" style="gap:24px"><div class="stat"><span class="v" style="color:var(--green)">${a.P}</span><span class="k">${t('Present')}</span></div><div class="stat"><span class="v" style="color:var(--amber)">${a.L}</span><span class="k">${t('Late')}</span></div><div class="stat"><span class="v" style="color:var(--red)">${a.A}</span><span class="k">${t('Absent')}</span></div><div class="stat"><span class="v">${pct(a.pct)}</span><span class="k">${t('Attendance')}</span></div></div>` : html`<p class="muted">${t('No attendance marked yet today.')}</p>`}
          <div class="row wrap mt">${d.attendanceMarked.map((x) => html`<span class="chip ${x.marked ? 'green' : 'amber'}">${classLabel(x.classNum)} · ${x.marked ? t('Marked') : t('Not marked')}</span>`)}</div></div>
        <div class="card"><h3>${icon('zap', 'e')} ${t('Quick actions')}</h3><div class="row wrap mt">
          <a class="btn primary" href="#/analytics">${icon('activity')} ${t('Live analytics')}</a><a class="btn" href="#/people">${icon('users')} ${t('Manage people')}</a>
          <a class="btn" href="#/notices">${icon('bell')} ${t('Post notice')}</a><a class="btn" href="#/classes">${icon('video')} ${t('Classes')}</a></div></div>
      </div>`;
  }

  view.innerHTML = String(html`<div class="stack">
    <div class="hero"><img src="/assets/logo-round.png" alt=""><div style="position:relative;z-index:1"><h1>${t('Namaste')}, ${u.name.split(' ')[0]}!</h1>
      <p>${greet} · ${fmtDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</p><p class="small" style="opacity:.8">“स्वयमेव मृगेन्द्रता” — ${t('Strength comes from your own effort.')}</p></div></div>
    ${push === 'off' ? html`<div class="card row between wrap" id="pushCard"><div class="row"><span class="stat-ico saffron">${icon('bell')}</span><div><b>${t('Turn on notifications')}</b><div class="small muted">${t('Get important notices and live-class alerts even when the app is closed.')}</div></div></div><button class="btn primary" id="pushBtn">${t('Turn on')}</button></div>` : ''}
    ${d.live.map((c) => html`<div class="live-banner"><span class="chip live">${t('LIVE')}</span><div class="grow"><b>${t(c.subject)} · ${c.title}</b><div class="small muted">${classLabel(c.classNum)} · ${c.teacher?.name} · ${c.liveCount} ${t('in class')}</div></div><a class="btn danger" href="#/live/${c.id}">${icon('video')} ${t('Join')}</a></div>`)}
    ${roleBlock}
    <div class="grid c2">
      <div class="card"><div class="card-h"><h3>${icon('calendar', 'e')} ${t("Today's classes")}</h3><a href="#/classes" class="small">${t('View all')}</a></div>
        ${d.today.length ? html`<div class="list">${d.today.map((c) => classRow(c, c.status === 'ended' ? html`<span class="chip">${t('Ended')}</span>` : html`<span class="chip brand">${fmtTime(c.startAt)}</span>`))}</div>` : html`<div class="empty">${icon('coffee', 'e')} ${t('No more classes today.')}</div>`}</div>
      <div class="card"><div class="card-h"><h3>${icon('megaphone', 'e')} ${t('Latest notices')}</h3><a href="#/notices" class="small">${t('View all')}</a></div>
        ${d.announcements.length ? html`<div class="list">${d.announcements.map(noticeRow)}</div>` : html`<div class="empty">${t('No notices yet.')}</div>`}</div>
    </div>
  </div>`);

  $('#pushBtn', view)?.addEventListener('click', async () => { if (await enablePush()) $('#pushCard', view)?.remove(); });
  const reload = () => { if (location.hash.replace(/^#\/?/, '').split('/')[0] in { '': 1, dashboard: 1 }) window.dispatchEvent(new HashChangeEvent('hashchange')); };
  const offs = [listen('class:live', reload)];
  return () => offs.forEach((f) => f());
}
