import { state, t, html, icon, api, $, $$, toast, avatar, classLabel, isStaff, on, errText, ymd, pad, locale, downloadCsv, empty, classShort } from '../core.js';

const STATUS = { P: 'Present', L: 'Late', A: 'Absent' };

async function register(view, sel) {
  const data = await api(`/attendance?classNum=${sel.classNum}&date=${sel.date}`);
  const rec = Object.fromEntries(data.records.map((r) => [r.studentId, r]));
  const marks = Object.fromEntries(data.students.map((s) => [s.id, rec[s.id]?.status || '']));
  const body = $('#body', view);
  const count = () => { const c = { P: 0, L: 0, A: 0 }; Object.values(marks).forEach((v) => v && c[v]++); return c; };
  const renderCount = () => { const c = count(); $('#counts', view).innerHTML = String(html`<span class="chip green">${t('Present')}: ${c.P}</span><span class="chip amber">${t('Late')}: ${c.L}</span><span class="chip red">${t('Absent')}: ${c.A}</span><span class="chip">${t('Not marked')}: ${data.students.length - c.P - c.L - c.A}</span>`); };
  body.innerHTML = String(html`<div class="card">
    <div class="card-h wrap"><div class="row wrap" id="counts"></div><div class="row"><button class="btn sm" data-all="P">${icon('check', 'sm')} ${t('All present')}</button></div></div>
    ${data.students.length ? html`<div class="list">${data.students.map((s) => html`<div class="list-item"><span class="tiny muted" style="width:22px">${s.roll || ''}</span>${avatar(s, 'sm')}<div class="grow"><div class="bold small">${s.name}</div>
      ${rec[s.id]?.source === 'auto' ? html`<span class="tiny chip brand">${icon('camera', 'e')} ${t('Auto from live class')}</span>` : ''}</div>
      <div class="seg att" data-student="${s.id}">${['P', 'L', 'A'].map((v) => html`<button type="button" data-v="${v}" class="${marks[s.id] === v ? 'on' : ''}" title="${t(STATUS[v])}">${v === 'P' ? t('P') : v === 'L' ? t('L') : t('A')}</button>`)}</div></div>`)}</div>
      <button class="btn primary mt" data-save>${icon('check')} ${t('Save attendance')}</button>` : empty('users', t('No students in this class.'))}</div>`);
  renderCount();
  const set = (sid, v) => { marks[sid] = v; $$(`[data-student="${sid}"] button`, view).forEach((b) => b.classList.toggle('on', b.dataset.v === v)); };
  body.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) { set(b.closest('[data-student]').dataset.student, b.dataset.v); renderCount(); }
    if (b.dataset.all) { data.students.forEach((s) => set(s.id, b.dataset.all)); renderCount(); }
    if (b.hasAttribute('data-save')) {
      const entries = Object.entries(marks).filter(([, v]) => v).map(([studentId, status]) => ({ studentId, status }));
      try { await api('/attendance', { method: 'PUT', body: { classNum: sel.classNum, date: sel.date, entries } }); toast(t('Attendance saved.'), { type: 'success' }); }
      catch (err) { toast(errText(err), { type: 'error' }); }
    }
  };
}

async function monthly(view, sel) {
  const rows = await api(`/attendance/summary?classNum=${sel.classNum}&month=${sel.month}`);
  $('#body', view).innerHTML = String(html`<div class="card"><div class="card-h"><h3>${classLabel(sel.classNum)} · ${new Date(`${sel.month}-01`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</h3><button class="btn sm" data-csv>${icon('download', 'sm')} CSV</button></div>
    <div class="table-wrap"><table class="table"><thead><tr><th>${t('Student')}</th><th class="num">${t('Present')}</th><th class="num">${t('Late')}</th><th class="num">${t('Absent')}</th><th>${t('Attendance')}</th></tr></thead><tbody>
    ${rows.map((r) => html`<tr><td><div class="row">${avatar(r.student, 'sm')} ${r.student.name}</div></td><td class="num">${r.P}</td><td class="num">${r.L}</td><td class="num">${r.A}</td><td style="min-width:160px"><div class="row"><div class="bar grow"><i style="width:${r.pct || 0}%;background:${r.pct >= 75 ? 'var(--green)' : r.pct >= 60 ? 'var(--amber)' : 'var(--red)'}"></i></div><b class="small">${r.pct == null ? '—' : r.pct + '%'}</b></div></td></tr>`)}
    </tbody></table></div><p class="tiny muted mt">${t('Below 75% is shown in amber/red.')}</p></div>`);
  $('[data-csv]', view).onclick = () => downloadCsv(`attendance-${classShort(sel.classNum)}-${sel.month}.csv`, [['Roll', 'Name', 'Present', 'Late', 'Absent', '%'], ...rows.map((r) => [r.student.roll, r.student.name, r.P, r.L, r.A, r.pct])]);
}

async function staffView(view, setTitle) {
  setTitle(t('Attendance'));
  const sel = { tab: 'register', classNum: state.meta.classNums[0], date: ymd(), month: ymd().slice(0, 7) };
  const render = async () => {
    view.innerHTML = String(html`<div class="stack">
      <div class="tabs"><button class="${sel.tab === 'register' ? 'on' : ''}" data-tab="register">${icon('attendance', 'e')} ${t('Daily register')}</button><button class="${sel.tab === 'monthly' ? 'on' : ''}" data-tab="monthly">${icon('calendar', 'e')} ${t('Monthly report')}</button></div>
      <div class="card"><div class="row wrap">
        <label class="field" style="margin:0"><span>${t('Class')}</span><select class="input" data-sel="classNum">${state.meta.classNums.map((n) => html`<option value="${n}" ${n === sel.classNum ? 'selected' : ''}>${classLabel(n)}</option>`)}</select></label>
        ${sel.tab === 'register' ? html`<label class="field" style="margin:0"><span>${t('Date')}</span><input class="input" type="date" data-sel="date" value="${sel.date}" max="${ymd()}"></label>` : html`<label class="field" style="margin:0"><span>${t('Month')}</span><input class="input" type="month" data-sel="month" value="${sel.month}"></label>`}
        <p class="tiny muted grow" style="margin:0">${icon('camera', 'e')} ${t('Students who attend a live class with their camera on are marked automatically. You can change any entry.')}</p>
      </div></div><div id="body">${''}</div></div>`);
    await (sel.tab === 'register' ? register(view, sel) : monthly(view, sel));
  };
  await render();
  const offs = [
    on(view, 'click', '[data-tab]', (e, b) => { sel.tab = b.dataset.tab; render(); }),
    on(view, 'change', '[data-sel]', (e, s) => { sel[s.dataset.sel] = s.dataset.sel === 'classNum' ? Number(s.value) : s.value; render(); }),
  ];
  return () => offs.forEach((f) => f());
}

async function studentView(view, sid, setTitle) {
  const u = state.user;
  const who = u.role === 'student' ? u : state.children.find((c) => c.id === sid);
  setTitle(u.role === 'parent' ? `${t('Attendance')} · ${who?.name}` : t('My Attendance'));
  let month = ymd().slice(0, 7);
  const render = async () => {
    const [all, cur] = await Promise.all([api(`/attendance?studentId=${sid}`), api(`/attendance?studentId=${sid}&month=${month}`)]);
    const byDate = Object.fromEntries(cur.records.map((r) => [r.date, r.status]));
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1); const days = new Date(y, m, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday first
    const dayNames = [...Array(7)].map((_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday: 'narrow' }));
    const s = all.summary;
    view.innerHTML = String(html`<div class="stack">
      ${state.children.length > 1 ? html`<div class="seg">${state.children.map((c) => html`<button class="${c.id === sid ? 'on' : ''}" data-child="${c.id}">${c.name.split(' ')[0]}</button>`)}</div>` : ''}
      <div class="grid c4">
        <div class="card stat"><span class="k">${t('Overall attendance')}</span><span class="v" style="color:${s.pct >= 75 ? 'var(--green)' : 'var(--red)'}">${s.pct ?? '—'}%</span></div>
        <div class="card stat"><span class="k">${t('Present')}</span><span class="v">${s.P}</span></div>
        <div class="card stat"><span class="k">${t('Late')}</span><span class="v">${s.L}</span></div>
        <div class="card stat"><span class="k">${t('Absent')}</span><span class="v">${s.A}</span></div>
      </div>
      <div class="card" style="max-width:560px"><div class="card-h"><button class="btn ghost icon" data-m="-1">${icon('back')}</button><h3>${first.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</h3><button class="btn ghost icon" data-m="1">${icon('next')}</button></div>
        <div class="cal">${dayNames.map((d) => html`<div class="h">${d}</div>`)}${[...Array(lead)].map(() => html`<div class="d blank"></div>`)}
          ${[...Array(days)].map((_, i) => { const ds = `${month}-${pad(i + 1)}`; const st = byDate[ds] || ''; return html`<div class="d ${st}" title="${st ? t(STATUS[st]) : ''}">${i + 1}</div>`; })}</div>
        <div class="legend mt"><span><i style="background:var(--green)"></i>${t('Present')}</span><span><i style="background:var(--amber)"></i>${t('Late')}</span><span><i style="background:var(--red)"></i>${t('Absent')}</span></div></div></div>`);
  };
  await render();
  const offs = [
    on(view, 'click', '[data-m]', (e, b) => { const [yy, mm] = month.split('-').map(Number); month = ymd(new Date(yy, mm - 1 + Number(b.dataset.m), 1)).slice(0, 7); render(); }),
    on(view, 'click', '[data-child]', (e, b) => { location.hash = `#/attendance/${b.dataset.child}`; }),
  ];
  return () => offs.forEach((f) => f());
}

export default async function (view, [sid], { setTitle }) {
  const u = state.user;
  if (isStaff()) return staffView(view, setTitle);
  if (u.role === 'student') return studentView(view, u.id, setTitle);
  const child = sid || state.children[0]?.id;
  if (!child) { view.innerHTML = String(html`<div class="card">${empty('users', t('No child is linked to your account. Please contact the school office.'))}</div>`); return; }
  return studentView(view, child, setTitle);
}
