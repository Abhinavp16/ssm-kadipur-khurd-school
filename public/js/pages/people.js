// Manage the school roster. Only registered phone numbers / emails can log in.
import { state, t, html, icon, api, $, $$, toast, modal, avatar, classLabel, roleName, on, errText, empty, confirmBox } from '../core.js';

export function showCredentials(name, phone, password) {
  const text = `${t('Mobile number')}: +91 ${phone}\n${t('Password')}: ${password}`;
  const m = modal(t('Login details'), html`
    <p>${t('Share these login details with {name}:', { name })}</p>
    <div class="cred"><div><span>${t('Mobile number')}</span><b>+91 ${phone}</b></div><div><span>${t('Temporary password')}</span><b>${password}</b></div></div>
    <p class="tiny muted">${t('They will be asked to choose their own password after logging in.')}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-copy>${icon('file', 'sm')} ${t('Copy')}</button><button class="btn primary" data-close>${t('Done')}</button></div>`);
  m.el.querySelector('[data-copy]').onclick = async () => { try { await navigator.clipboard.writeText(text); toast(t('Copied.'), { type: 'success' }); } catch { toast(text); } };
}

async function userForm(u, all, onDone) {
  const students = all.filter((x) => x.role === 'student');
  const tmp = u ? '' : (await api('/users/temp-password')).password;
  const m = modal(u ? t('Edit person') : t('Add person'), html`<form>
    <div class="grid c2" style="gap:0 12px">
      <div class="field"><span>${t('Full name')}</span><input class="input" name="name" required value="${u?.name || ''}"></div>
      <div class="field"><span>${t('Role')}</span><select class="input" name="role">${['student', 'teacher', 'parent', 'manager', 'principal'].map((r) => html`<option value="${r}" ${u?.role === r ? 'selected' : ''}>${roleName(r)}</option>`)}</select></div>
      <div class="field"><span>${t('Mobile number (used to log in)')}</span><input class="input" name="phone" inputmode="numeric" maxlength="10" required value="${u?.phone || ''}"></div>
      <div class="field"><span>${t('Google email (optional)')}</span><input class="input" name="email" type="email" value="${u?.email || ''}"></div>
    </div>
    ${u ? '' : html`<div class="field"><span>${t('Temporary password')}</span><div class="row"><input class="input" name="password" minlength="8" required value="${tmp}" autocomplete="off"><button type="button" class="btn" data-gen title="${t('New password')}">${icon('refresh', 'sm')}</button></div><span class="tiny muted">${t('Give this to the person. They will choose their own password at first login.')}</span></div>`}
    <div data-for="student" class="grid c2" style="gap:0 12px">
      <div class="field"><span>${t('Class')}</span><select class="input" name="classNum">${state.meta.classNums.map((n) => html`<option value="${n}" ${u?.classNum === n ? 'selected' : ''}>${classLabel(n)}</option>`)}</select></div>
      <div class="field"><span>${t('Roll no.')}</span><input class="input" name="roll" type="number" min="1" value="${u?.roll || ''}"></div>
    </div>
    <div data-for="teacher" class="field"><span>${t('Subjects')}</span><div>${state.meta.subjects.map((s) => html`<label class="check"><input type="checkbox" name="subjects" value="${s}" ${u?.subjects?.includes(s) ? 'checked' : ''}> ${t(s)}</label>`)}</div></div>
    <div data-for="parent" class="field"><span>${t('Children')}</span><select class="input" name="childIds" multiple size="6">${students.map((s) => html`<option value="${s.id}" ${u?.childIds?.includes(s.id) ? 'selected' : ''}>${s.name} · ${classLabel(s.classNum)}</option>`)}</select><span class="tiny muted">${t('Hold Ctrl (or long-press on phone) to pick more than one.')}</span></div>
    ${u ? html`<div class="card flat row between wrap" style="padding:12px;margin-bottom:14px"><div><b>${t('Password')}</b><div class="tiny muted">${t('Forgot their password? Create a new temporary one.')}</div></div><button type="button" class="btn sm" data-reset>${icon('key', 'sm')} ${t('Reset password')}</button></div>` : ''}
    ${u ? html`<label class="check mb"><input type="checkbox" name="active" ${u.active !== false ? 'checked' : ''}> ${t('Active (can log in)')}</label>` : ''}
    <button class="btn primary block">${icon('check')} ${t('Save')}</button></form>`);
  const form = m.el.querySelector('form');
  const sync = () => $$('[data-for]', form).forEach((el) => el.classList.toggle('hidden', el.dataset.for !== form.role.value));
  form.role.onchange = sync; sync();
  form.querySelector('[data-gen]')?.addEventListener('click', async () => { form.password.value = (await api('/users/temp-password')).password; });
  form.querySelector('[data-reset]')?.addEventListener('click', async () => {
    if (!(await confirmBox(t('Create a new temporary password for {name}? They will be signed out of all devices.', { name: u.name })))) return;
    try { const r = await api(`/users/${u.id}/password`, { method: 'PUT', body: {} }); m.close(); showCredentials(u.name, u.phone, r.password); }
    catch (err) { toast(errText(err), { type: 'error' }); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = { name: form.name.value, role: form.role.value, phone: form.phone.value, email: form.email.value, classNum: Number(form.classNum.value), roll: form.roll.value,
      subjects: $$('[name=subjects]:checked', form).map((x) => x.value), childIds: [...form.childIds.selectedOptions].map((o) => o.value) };
    if (u) body.active = form.active.checked; else body.password = form.password.value;
    try { await api(u ? `/users/${u.id}` : '/users', { method: u ? 'PUT' : 'POST', body }); m.close(); onDone(); if (u) toast(t('Saved.'), { type: 'success' }); else showCredentials(body.name, body.phone.replace(/\D/g, '').slice(-10), body.password); }
    catch (err) { toast(errText(err), { type: 'error' }); }
  };
}

export default async function (view, params, { setTitle }) {
  setTitle(t('People'));
  let all = [], tab = 'student', q = '', cls = 'all';
  async function load() { all = await api('/users'); render(); }
  function render() {
    const roleOf = (u) => (['principal', 'manager'].includes(u.role) ? 'staff' : u.role);
    const list = all.filter((u) => roleOf(u) === tab && (!q || `${u.name} ${u.phone || ''} ${u.email || ''}`.toLowerCase().includes(q)) && (tab !== 'student' || cls === 'all' || u.classNum === Number(cls)))
      .sort((a, b) => (a.classNum || 0) - (b.classNum || 0) || (a.roll || 0) - (b.roll || 0) || a.name.localeCompare(b.name));
    const counts = { student: 0, teacher: 0, parent: 0, staff: 0 }; all.forEach((u) => counts[roleOf(u)]++);
    const childName = (id) => all.find((x) => x.id === id)?.name;
    view.innerHTML = String(html`<div class="stack">
      <div class="row between wrap"><p class="muted" style="margin:0">${icon('lock', 'e')} ${t('Only people listed here can log in, using their registered mobile number and password.')}</p><button class="btn primary" data-add>${icon('plus')} ${t('Add person')}</button></div>
      <div class="tabs">${[['student', 'Students'], ['teacher', 'Teachers'], ['parent', 'Parents'], ['staff', 'Principal & managers']].map(([k, l]) => html`<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${t(l)} (${counts[k]})</button>`)}</div>
      <div class="row wrap"><input class="input" style="max-width:280px" id="pq" placeholder="${t('Search name, phone or email…')}" value="${q}">
        ${tab === 'student' ? html`<select class="input" style="width:auto" data-cls><option value="all">${t('All classes')}</option>${state.meta.classNums.map((n) => html`<option value="${n}" ${String(n) === cls ? 'selected' : ''}>${classLabel(n)}</option>`)}</select>` : ''}</div>
      <div class="card" style="padding:0">${list.length ? html`<div class="table-wrap" style="border:0"><table class="table"><thead><tr><th>${t('Name')}</th><th>${t('Details')}</th><th>${t('Mobile')}</th><th>${t('Email')}</th><th>${t('Status')}</th><th></th></tr></thead><tbody>
        ${list.map((u) => html`<tr><td><div class="row">${avatar(u, 'sm')} <b>${u.name}</b></div></td>
          <td class="small">${u.role === 'student' ? `${classLabel(u.classNum)} · ${t('Roll')} ${u.roll || '—'}` : u.role === 'teacher' ? (u.subjects || []).map((s) => t(s)).join(', ') : u.role === 'parent' ? (u.childIds || []).map(childName).join(', ') : roleName(u.role)}</td>
          <td class="small">${u.phone || ''}</td><td class="small">${u.email || ''}</td>
          <td>${u.active !== false ? html`<span class="chip green">${t('Active')}</span>` : html`<span class="chip red">${t('Disabled')}</span>`}</td>
          <td><button class="btn sm ghost" data-edit="${u.id}">${icon('edit', 'sm')} ${t('Edit')}</button></td></tr>`)}
      </tbody></table></div>` : empty('users', t('Nobody here yet.'))}</div></div>`);
  }
  await load();
  const offs = [
    on(view, 'click', '[data-tab]', (e, b) => { tab = b.dataset.tab; render(); }),
    on(view, 'click', '[data-add]', () => userForm(null, all, load)),
    on(view, 'click', '[data-edit]', (e, b) => userForm(all.find((u) => u.id === b.dataset.edit), all, load)),
    on(view, 'change', '[data-cls]', (e, s) => { cls = s.value; render(); }),
    on(view, 'input', '#pq', (e) => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; render(); const el = $('#pq', view); el.focus(); el.setSelectionRange(pos, pos); }),
  ];
  return () => offs.forEach((f) => f());
}
