import { state, t, html, icon, api, $, toast, avatar, classLabel, subjStyle, isStaff, on, errText, barChart, lineChart, cbseGrade, downloadCsv, empty, subjectsFor } from '../core.js';

const pctOf = (list) => { const max = list.reduce((s, g) => s + g.maxMarks, 0); return max ? Math.round((list.reduce((s, g) => s + g.marks, 0) / max) * 100) : null; };

function childPicker(selected) {
  if (state.children.length < 2) return '';
  return html`<div class="seg">${state.children.map((c) => html`<button class="${c.id === selected ? 'on' : ''}" data-child="${c.id}">${c.name.split(' ')[0]}</button>`)}</div>`;
}

async function studentView(view, sid, setTitle) {
  const { student, grades, exams, subjects } = await api(`/grades?studentId=${sid}`);
  setTitle(state.user.role === 'student' ? t('My Results') : `${t('Grades')} · ${student.name}`);
  const done = exams.filter((e) => grades.some((g) => g.exam === e.id));
  const latest = done[done.length - 1];
  const latestPct = latest ? pctOf(grades.filter((g) => g.exam === latest.id)) : null;
  const subjPct = subjects.map((s) => ({ s, p: latest ? pctOf(grades.filter((g) => g.exam === latest.id && g.subject === s)) : null }));
  const ranked = subjPct.filter((x) => x.p != null).sort((a, b) => b.p - a.p);
  const trend = done.map((e) => pctOf(grades.filter((g) => g.exam === e.id)));

  view.innerHTML = String(html`<div class="stack">
    <div class="row between wrap"><div class="row">${avatar(student, 'lg')}<div><h2 style="margin:0">${student.name}</h2><div class="muted small">${classLabel(student.classNum)} · ${t('Roll no.')} ${student.roll || '—'}</div></div></div>${childPicker(sid)}</div>
    ${!done.length ? html`<div class="card">${empty('grades', t('No marks have been entered yet.'))}</div>` : html`
    <div class="grid c4">
      <div class="card stat"><span class="k">${t('Latest exam')}</span><span class="v">${latestPct}%</span><span class="tiny muted">${t(latest.name)}</span></div>
      <div class="card stat"><span class="k">${t('Grade')}</span><span class="v">${cbseGrade(latestPct)}</span><span class="tiny muted">${t('CBSE 9-point scale')}</span></div>
      <div class="card stat"><span class="k">${t('Best subject')}</span><span class="v" style="font-size:1.2rem">${subjStyle(ranked[0]?.s).em} ${t(ranked[0]?.s || '—')}</span><span class="tiny muted">${ranked[0]?.p}%</span></div>
      <div class="card stat"><span class="k">${t('Needs practice')}</span><span class="v" style="font-size:1.2rem">${subjStyle(ranked.at(-1)?.s).em} ${t(ranked.at(-1)?.s || '—')}</span><span class="tiny muted">${ranked.at(-1)?.p}%</span></div>
    </div>
    <div class="grid c2">
      <div class="card"><h3>${icon('trend', 'e')} ${t('Progress across exams')}</h3>${lineChart(done.map((e) => t(e.name)), [{ color: 'var(--brand)', values: trend }])}</div>
      <div class="card"><h3>${icon('grades', 'e')} ${t('Subjects')} · ${t(latest.name)}</h3>${barChart(subjPct.map(({ s, p }) => ({ label: t(s).split(' ')[0], value: p, color: subjStyle(s).color })))}</div>
    </div>
    <div class="card"><div class="card-h"><h3>${icon('notes', 'e')} ${t('Marks by subject')}</h3><button class="btn sm" data-csv>${icon('download', 'sm')} CSV</button></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>${t('Subject')}</th>${exams.map((e) => html`<th class="num">${t(e.name)}<br><span class="tiny">/${e.max}</span></th>`)}<th class="num">${t('Grade')}</th></tr></thead><tbody>
        ${subjects.map((s) => { const row = exams.map((e) => grades.find((g) => g.subject === s && g.exam === e.id)); return html`<tr><td><span class="subject-dot" style="background:${subjStyle(s).color}"></span> ${t(s)}</td>${row.map((g) => html`<td class="num">${g ? g.marks : '—'}</td>`)}<td class="num"><b>${cbseGrade(pctOf(grades.filter((g) => g.subject === s && g.exam === latest.id)))}</b></td></tr>`; })}
        <tr><td><b>${t('Total %')}</b></td>${exams.map((e) => html`<td class="num"><b>${pctOf(grades.filter((g) => g.exam === e.id)) ?? '—'}${grades.some((g) => g.exam === e.id) ? '%' : ''}</b></td>`)}<td></td></tr>
      </tbody></table></div></div>`}
  </div>`);
  const offs = [
    on(view, 'click', '[data-child]', (e, b) => { location.hash = `#/grades/${b.dataset.child}`; }),
    on(view, 'click', '[data-csv]', () => downloadCsv(`marks-${student.name}.csv`, [[t('Subject'), ...exams.map((e) => `${e.name} (/${e.max})`)], ...subjects.map((s) => [s, ...exams.map((e) => grades.find((g) => g.subject === s && g.exam === e.id)?.marks ?? '')])])),
  ];
  return () => offs.forEach((f) => f());
}

async function staffView(view, setTitle) {
  setTitle(t('Marks'));
  const meta = state.meta;
  const sel = { classNum: meta.classNums[0], exam: meta.exams[2].id, subject: state.user.subjects?.[0] || meta.subjects[0] };
  async function load() {
    const subs = subjectsFor(sel.classNum);
    if (!subs.includes(sel.subject)) sel.subject = subs[0];
    const data = await api(`/grades?classNum=${sel.classNum}`);
    const exam = meta.exams.find((e) => e.id === sel.exam);
    const examGrades = data.grades.filter((g) => g.exam === sel.exam);
    const avg = subs.map((s) => ({ label: t(s).split(' ')[0], value: pctOf(examGrades.filter((g) => g.subject === s)), color: subjStyle(s).color }));
    view.innerHTML = String(html`<div class="stack">
      <div class="card"><div class="row wrap">
        <label class="field" style="margin:0"><span>${t('Class')}</span><select class="input" data-sel="classNum">${meta.classNums.map((n) => html`<option value="${n}" ${n === sel.classNum ? 'selected' : ''}>${classLabel(n)}</option>`)}</select></label>
        <label class="field" style="margin:0"><span>${t('Exam')}</span><select class="input" data-sel="exam">${meta.exams.map((e) => html`<option value="${e.id}" ${e.id === sel.exam ? 'selected' : ''}>${t(e.name)} (/${e.max})</option>`)}</select></label>
        <label class="field" style="margin:0"><span>${t('Subject')}</span><select class="input" data-sel="subject">${subs.map((s) => html`<option value="${s}" ${s === sel.subject ? 'selected' : ''}>${t(s)}</option>`)}</select></label>
      </div></div>
      <div class="grid c2" style="align-items:start">
        <form class="card" id="marks"><div class="card-h"><h3>${icon('edit', 'e')} ${t('Enter marks')} · ${t(sel.subject)}</h3><span class="chip">${t('Max')} ${exam.max}</span></div>
          ${data.students.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>${t('Roll')}</th><th>${t('Student')}</th><th class="num">${t('Marks')}</th><th class="num">${t('Grade')}</th></tr></thead><tbody>
            ${data.students.map((st) => { const g = examGrades.find((x) => x.studentId === st.id && x.subject === sel.subject); return html`<tr><td>${st.roll || ''}</td><td><div class="row">${avatar(st, 'sm')} ${st.name}</div></td><td class="num"><input class="input sm" style="width:80px;text-align:right" type="number" min="0" max="${exam.max}" step="0.5" name="${st.id}" value="${g?.marks ?? ''}"></td><td class="num">${g ? cbseGrade(Math.round((g.marks / exam.max) * 100)) : '—'}</td></tr>`; })}
          </tbody></table></div><button class="btn primary mt">${icon('check')} ${t('Save marks')}</button>` : empty('users', t('No students in this class.'))}
        </form>
        <div class="card"><h3>${icon('grades', 'e')} ${t('Class average by subject')} · ${t(exam.name)}</h3>${barChart(avg)}<p class="tiny muted">${t('Parents and students see these marks on their Grades dashboard as soon as you save.')}</p></div>
      </div></div>`);
    $('#marks', view).onsubmit = async (e) => {
      e.preventDefault();
      const entries = data.students.map((st) => ({ studentId: st.id, marks: e.target[st.id].value }));
      try { await api('/grades', { method: 'PUT', body: { exam: sel.exam, subject: sel.subject, entries } }); toast(t('Marks saved.'), { type: 'success' }); load(); }
      catch (err) { toast(errText(err), { type: 'error' }); }
    };
  }
  await load();
  const off = on(view, 'change', '[data-sel]', (e, s) => { sel[s.dataset.sel] = s.dataset.sel === 'classNum' ? Number(s.value) : s.value; load(); });
  return off;
}

export default async function (view, [sid], { setTitle }) {
  const u = state.user;
  if (isStaff()) return sid ? studentView(view, sid, setTitle) : staffView(view, setTitle);
  if (u.role === 'student') return studentView(view, u.id, setTitle);
  const child = sid || state.children[0]?.id;
  if (!child) { view.innerHTML = String(html`<div class="card">${empty('users', t('No child is linked to your account. Please contact the school office.'))}</div>`); return; }
  return studentView(view, child, setTitle);
}
