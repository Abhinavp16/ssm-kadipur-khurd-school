import { state, t, html, icon, api, $, $$, toast, modal, avatar, fmtDate, fmtDateTime, ago, classLabel, subjStyle, isStaff, isAdmin, on, errText, uploadFile, fileUrl, fmtSize, empty, confirmBox, formData, pad } from '../core.js';

const fileList = (files = []) => files.length ? html`<div class="row wrap">${files.map((f) => html`<a class="file-chip" href="${fileUrl(f)}" target="_blank" rel="noopener">${icon('file', 'sm')}<span>${f.name}</span><small>${fmtSize(f.size)}</small></a>`)}</div>` : '';
const dueChip = (a, done) => {
  const left = a.dueAt - Date.now();
  if (done) return '';
  if (left < 0) return html`<span class="chip red">${t('Overdue')}</span>`;
  if (left < 86400e3) return html`<span class="chip amber">${t('Due today')}</span>`;
  return html`<span class="chip">${t('Due')} ${fmtDate(a.dueAt, { day: 'numeric', month: 'short' })}</span>`;
};
async function uploadAll(input, note) {
  const ids = [];
  for (const f of [...(input?.files || [])].slice(0, 5)) { if (note) note.textContent = `${t('Uploading')} ${f.name}…`; ids.push((await uploadFile(f)).id); }
  if (note) note.textContent = '';
  return ids;
}
const FILE_ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip';

function newForm(onDone) {
  const d = new Date(Date.now() + 86400e3); d.setHours(20, 0, 0, 0);
  const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T20:00`;
  const m = modal(t('New homework / assignment'), html`<form>
    <div class="grid c2" style="gap:0 12px">
      <div class="field"><span>${t('Type')}</span><select class="input" name="type"><option value="homework">${t('Homework')}</option><option value="assignment">${t('Assignment')}</option></select></div>
      <div class="field"><span>${t('Class')}</span><select class="input" name="classNum">${state.meta.classNums.map((n) => html`<option value="${n}">${classLabel(n)}</option>`)}</select></div>
      <div class="field"><span>${t('Subject')}</span><select class="input" name="subject">${state.meta.subjects.map((s) => html`<option value="${s}" ${state.user.subjects?.[0] === s ? 'selected' : ''}>${t(s)}</option>`)}</select></div>
      <div class="field"><span>${t('Due date')}</span><input class="input" type="datetime-local" name="dueAt" value="${local}" required></div>
    </div>
    <div class="field"><span>${t('Title')}</span><input class="input" name="title" required maxlength="140"></div>
    <div class="field"><span>${t('Instructions')}</span><textarea class="input" name="description" maxlength="5000"></textarea></div>
    <div class="field"><span>${t('Attach files (optional, up to 5)')}</span><input class="input" type="file" name="files" multiple accept="${FILE_ACCEPT}"></div>
    <p class="tiny muted" id="upnote"></p>
    <button class="btn primary block">${icon('send')} ${t('Post to students')}</button></form>`);
  m.el.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try {
      const f = formData(e.target);
      const fileIds = await uploadAll(e.target.files, $('#upnote', m.el));
      await api('/assignments', { method: 'POST', body: { ...f, files: undefined, fileIds, dueAt: new Date(f.dueAt).getTime() } });
      m.close(); toast(t('Posted! Students have been notified.'), { type: 'success' }); onDone();
    } catch (err) { toast(errText(err), { type: 'error' }); btn.disabled = false; }
  };
}

async function detail(view, id, setTitle) {
  const u = state.user;
  const a = await api(`/assignments/${id}`);
  setTitle(a.title);
  const s = subjStyle(a.subject);
  let body = '';
  if (u.role === 'student') {
    const sub = a.mySubmission;
    body = html`<div class="card"><h3>${icon('upload', 'e')} ${t('Your submission')}</h3>
      ${sub ? html`<div class="row wrap mb"><span class="chip green">${icon('checkCircle', 'e')} ${t('Submitted')} ${ago(sub.submittedAt)}</span>${sub.late ? html`<span class="chip amber">${t('Late')}</span>` : ''}${sub.grade ? html`<span class="chip brand">${t('Grade')}: ${sub.grade}</span>` : html`<span class="chip">${t('Waiting for teacher')}</span>`}</div>
        ${sub.text ? html`<p style="white-space:pre-wrap">${sub.text}</p>` : ''}${fileList(sub.files)}
        ${sub.feedback ? html`<div class="demo-otp mt">${icon('chat', 'e')} <b>${t('Teacher feedback')}:</b> ${sub.feedback}</div>` : ''}` : ''}
      ${!sub || sub.grade == null ? html`<form id="subForm" class="mt">
        <div class="field"><span>${sub ? t('Update your answer') : t('Your answer')}</span><textarea class="input" name="text" maxlength="5000">${sub?.text || ''}</textarea></div>
        <div class="field"><span>${t('Upload your work (photo or PDF, up to 5 files)')}</span><input class="input" type="file" name="files" multiple accept="${FILE_ACCEPT}" capture="environment"></div>
        <p class="tiny muted" id="upnote"></p>
        <button class="btn primary">${icon('send')} ${sub ? t('Resubmit') : t('Submit')}</button></form>` : ''}</div>`;
  } else if (u.role === 'parent') {
    body = html`<div class="card"><h3>${icon('users', 'e')} ${t('Your child')}</h3>${state.children.filter((c) => c.classNum === a.classNum).map((c) => {
      const sub = a.childSubmissions?.find((x) => x.studentId === c.id);
      return html`<div class="list-item">${avatar(c)}<div class="grow"><b>${c.name}</b><div class="small muted">${sub ? `${t('Submitted')} ${ago(sub.submittedAt)}${sub.grade ? ` · ${t('Grade')}: ${sub.grade}` : ''}` : t('Not submitted yet')}</div>${sub?.feedback ? html`<div class="small">${icon('chat', 'e')} ${sub.feedback}</div>` : ''}</div>${sub ? html`<span class="chip green">${icon('checkCircle', 'e')}</span>` : html`<span class="chip amber">${icon('clock', 'e')}</span>`}</div>`;
    })}</div>`;
  } else {
    const subs = a.submissions || [];
    const classStudents = await api(`/users?role=student&classNum=${a.classNum}`);
    const missing = classStudents.filter((st) => !subs.some((x) => x.studentId === st.id));
    body = html`<div class="card"><div class="card-h"><h3>${icon('inbox', 'e')} ${t('Submissions')} (${subs.length}/${a.classSize})</h3></div>
      ${subs.length ? subs.map((sb) => html`<div class="note" data-sub="${sb.id}"><div class="row between wrap"><div class="row">${avatar(sb.student, 'sm')}<div><b>${sb.student.name}</b><div class="tiny muted">${fmtDateTime(sb.submittedAt)} ${sb.late ? html`<span class="chip amber">${t('Late')}</span>` : ''}</div></div></div>${sb.grade ? html`<span class="chip brand">${t('Grade')}: ${sb.grade}</span>` : html`<span class="chip amber">${t('To check')}</span>`}</div>
        ${sb.text ? html`<p class="mt" style="white-space:pre-wrap">${sb.text}</p>` : ''}${fileList(sb.files)}
        <form class="row wrap mt" data-grade="${sb.id}"><input class="input sm" style="width:110px" name="grade" placeholder="${t('Grade e.g. A / 9/10')}" value="${sb.grade || ''}"><input class="input sm grow" name="feedback" placeholder="${t('Feedback for the student')}" value="${sb.feedback || ''}"><button class="btn sm primary">${icon('check', 'sm')} ${t('Save')}</button></form></div>`) : empty('inbox', t('No submissions yet.'))}
      ${missing.length ? html`<div class="mt"><div class="label">${t('Not submitted')} (${missing.length})</div><div class="row wrap mt">${missing.map((st) => html`<span class="chip">${st.name}</span>`)}</div></div>` : ''}</div>`;
  }
  view.innerHTML = String(html`<div class="stack">
    <a href="#/homework" class="small">${icon('back', 'sm')} ${t('All homework')}</a>
    <div class="card"><div class="row top"><div class="stat-ico" style="background:${s.color}1a;color:${s.color};font-size:1.4rem">${s.em}</div><div class="grow">
      <div class="row wrap"><span class="chip brand">${t(a.type === 'assignment' ? 'Assignment' : 'Homework')}</span><span class="chip">${classLabel(a.classNum)} · ${t(a.subject)}</span>${dueChip(a, false)}</div>
      <h2 class="mt">${a.title}</h2><p class="small muted">${a.teacher?.name} · ${t('Due')} ${fmtDateTime(a.dueAt)}</p>
      ${a.description ? html`<p style="white-space:pre-wrap">${a.description}</p>` : ''}${fileList(a.files)}</div>
      ${isStaff() && (a.teacherId === u.id || isAdmin()) ? html`<button class="btn ghost icon" data-delete title="${t('Delete')}">${icon('trash')}</button>` : ''}</div></div>
    ${body}</div>`);

  $('#subForm', view)?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try {
      const fileIds = await uploadAll(e.target.files, $('#upnote', view));
      const keep = a.mySubmission?.fileIds || [];
      await api(`/assignments/${a.id}/submit`, { method: 'POST', body: { text: e.target.text.value, fileIds: fileIds.length ? fileIds : keep } });
      toast(t('Submitted! Your teacher will check it.'), { type: 'success' });
      detail(view, id, setTitle);
    } catch (err) { toast(errText(err), { type: 'error' }); btn.disabled = false; }
  });
  const offs = [
    on(view, 'submit', '[data-grade]', async (e, f) => {
      e.preventDefault();
      try { await api(`/submissions/${f.dataset.grade}/grade`, { method: 'PUT', body: formData(f) }); toast(t('Saved. The student has been notified.'), { type: 'success' }); }
      catch (err) { toast(errText(err), { type: 'error' }); }
    }),
    on(view, 'click', '[data-delete]', async () => { if (await confirmBox(t('Delete this homework and all submissions?'))) { await api(`/assignments/${a.id}`, { method: 'DELETE' }); location.hash = '#/homework'; } }),
  ];
  return () => offs.forEach((f) => f());
}

export default async function (view, [id], { setTitle }) {
  if (id) return detail(view, id, setTitle);
  setTitle(t('Homework'));
  const u = state.user;
  let tab = u.role === 'student' ? 'pending' : 'all';
  let list = [];
  const isDone = (a) => (u.role === 'student' ? !!a.mySubmission : false);

  async function load() { list = await api('/assignments'); render(); }
  function render() {
    let items = list;
    if (tab === 'pending') items = list.filter((a) => !isDone(a));
    if (tab === 'done') items = list.filter(isDone);
    if (tab === 'mine') items = list.filter((a) => a.teacherId === u.id);
    const tabs = u.role === 'student' ? [['pending', 'Pending'], ['done', 'Submitted'], ['all', 'All']] : isStaff() ? [['all', 'All'], ['mine', 'Posted by me']] : [];
    view.innerHTML = String(html`<div class="stack">
      <div class="row between wrap">${tabs.length ? html`<div class="seg">${tabs.map(([k, l]) => html`<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t(l)}</button>`)}</div>` : html`<span></span>`}
        ${isStaff() ? html`<button class="btn primary" data-new>${icon('plus')} ${t('New homework')}</button>` : ''}</div>
      ${items.length ? html`<div class="grid c3">${items.map((a) => {
        const s = subjStyle(a.subject); const sub = a.mySubmission;
        const status = u.role === 'student' ? (sub ? (sub.grade ? html`<span class="chip brand">${t('Grade')}: ${sub.grade}</span>` : html`<span class="chip green">${icon('checkCircle', 'e')} ${t('Submitted')}</span>`) : dueChip(a))
          : u.role === 'parent' ? (a.childSubmissions?.length ? html`<span class="chip green">${icon('checkCircle', 'e')} ${t('Submitted')}</span>` : dueChip(a))
          : html`<span class="chip brand">${a.submissionCount}/${a.classSize} ${t('submitted')}</span>`;
        return html`<a class="card" href="#/homework/${a.id}" style="color:inherit;text-decoration:none;border-top:4px solid ${s.color}">
          <div class="row between"><span class="chip">${s.em} ${t(a.subject)}</span><span class="tiny muted">${classLabel(a.classNum)}</span></div>
          <h3 class="mt">${a.title}</h3><p class="small muted" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${a.description}</p>
          <div class="row between wrap"><span class="tiny muted">${t(a.type === 'assignment' ? 'Assignment' : 'Homework')} · ${a.teacher?.name}</span>${status}</div></a>`;
      })}</div>` : html`<div class="card">${empty(tab === 'pending' ? 'checkCircle' : 'inbox', tab === 'pending' ? t('All homework done!') : t('No homework here yet.'))}</div>`}
    </div>`);
  }
  await load();
  const offs = [
    on(view, 'click', '[data-tab]', (e, b) => { tab = b.dataset.tab; render(); }),
    on(view, 'click', '[data-new]', () => newForm(load)),
  ];
  return () => offs.forEach((f) => f());
}
