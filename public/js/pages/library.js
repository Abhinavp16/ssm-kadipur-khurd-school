import { state, t, html, icon, api, $, toast, modal, avatar, ago, classLabel, subjStyle, isStaff, on, errText, uploadFile, fileUrl, fmtSize, empty, confirmBox } from '../core.js';

export const BOOK_CACHE = 'ssm-books';
const mediumLabel = (m) => (m === 'hi' ? 'हिन्दी' : 'English');
export const cover = (b) => { const s = subjStyle(b.subject); return html`<div class="cover" style="background:${s.grad}"><div class="ncert">NCERT · ${classLabel(b.classNum)}</div><div class="em">${s.em}</div><div class="t">${b.title}</div></div>`; };
export const chapterName = (n) => (n === 0 ? t('Prelims (contents)') : t('Chapter {n}', { n }));

export async function savedBooks() {
  if (!('caches' in window)) return [];
  const c = await caches.open(BOOK_CACHE);
  return (await c.keys()).map((r) => { const m = /\/api\/books\/pdf\/([a-z]{4}\d)(ps|\d{2})\.pdf/.exec(r.url); return m && { code: m[1], chapter: m[2] === 'ps' ? 0 : Number(m[2]) }; }).filter(Boolean);
}

export function noteForm(book, chapter, onDone) {
  const m = modal(t('Add chapter notes'), html`<form>
    <div class="field"><span>${t('Chapter')}</span><select class="input" name="chapter">${[...Array(book.chapters + 1)].map((_, i) => html`<option value="${i}" ${i === chapter ? 'selected' : ''}>${chapterName(i)}</option>`)}</select></div>
    <div class="field"><span>${t('Title')}</span><input class="input" name="title" required maxlength="140" placeholder="${t('e.g. Key points and important questions')}"></div>
    <div class="field"><span>${t('Notes')}</span><textarea class="input" name="body" style="min-height:200px" placeholder="${t('Write the important points, formulas, definitions and questions…')}"></textarea></div>
    <div class="field"><span>${t('Attach PDF / images (optional)')}</span><input class="input" type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx"></div>
    <button class="btn primary block">${icon('check')} ${t('Save notes')}</button></form>`);
  m.el.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target; const btn = f.querySelector('button'); btn.disabled = true;
    try {
      const fileIds = [];
      for (const file of [...f.files.files].slice(0, 5)) fileIds.push((await uploadFile(file)).id);
      await api('/library/notes', { method: 'POST', body: { bookCode: book.code, chapter: Number(f.chapter.value), title: f.title.value, body: f.body.value, fileIds } });
      m.close(); toast(t('Notes saved. Students can read them now.'), { type: 'success' }); onDone();
    } catch (err) { toast(errText(err), { type: 'error' }); btn.disabled = false; }
  };
}
export const noteCard = (n, canDelete) => html`<div class="note"><div class="row between top"><div><b>${n.title}</b><div class="tiny muted">${chapterName(n.chapter)} · ${n.author?.name} · ${ago(n.createdAt)}</div></div>${canDelete ? html`<button class="btn ghost icon sm" data-delnote="${n.id}">${icon('trash', 'sm')}</button>` : ''}</div>
  ${n.body ? html`<div class="body mt">${n.body}</div>` : ''}${n.files?.length ? html`<div class="row wrap mt">${n.files.map((f) => html`<a class="file-chip" href="${fileUrl(f)}" target="_blank" rel="noopener">${icon('file', 'sm')}<span>${f.name}</span><small>${fmtSize(f.size)}</small></a>`)}</div>` : ''}</div>`;

async function bookPage(view, code, setTitle) {
  const load = async () => {
    const [{ book, notes }, saved] = await Promise.all([api(`/library/${code}`), savedBooks()]);
    setTitle(book.title);
    const byCh = (i) => notes.filter((n) => n.chapter === i);
    view.innerHTML = String(html`<div class="stack">
      <a href="#/library" class="small">${icon('back', 'sm')} ${t('NCERT Library')}</a>
      <div class="card row top wrap" style="gap:20px"><div style="width:150px">${cover(book)}</div><div class="grow">
        <div class="row wrap"><span class="chip brand">${classLabel(book.classNum)}</span><span class="chip">${t(book.subject)}</span><span class="chip">${mediumLabel(book.medium)}</span></div>
        <h2 class="mt">${book.title}</h2><p class="muted">${t('Official NCERT textbook')} · ${book.chapters} ${t('chapters')} · ${notes.length} ${t('teacher notes')}</p>
        <div class="row wrap"><a class="btn primary" href="#/read/${book.code}/1">${icon('book')} ${t('Start reading')}</a>${isStaff() ? html`<button class="btn" data-addnote>${icon('plus')} ${t('Add notes')}</button>` : ''}</div></div></div>
      <div class="card"><h3>${icon('list', 'e')} ${t('Chapters')}</h3><div class="list">
        ${[...Array(book.chapters + 1)].map((_, i) => html`<a class="list-item link" href="#/read/${book.code}/${i}" style="color:inherit;text-decoration:none">
          <span class="avatar sm" style="background:${subjStyle(book.subject).color}">${i || html`${icon('file', 'e')}`}</span><div class="grow"><div class="bold">${chapterName(i)}</div>
          <div class="tiny muted">${byCh(i).length ? html`${icon('notes', 'e')} ${byCh(i).length} ${t('notes')}` : ''}${saved.some((s) => s.code === book.code && s.chapter === i) ? html` · ${icon('checkCircle', 'e')} ${t('Saved offline')}` : ''}</div></div>${icon('next', 'sm')}</a>`)}</div></div>
      ${notes.length ? html`<div class="card"><h3>${icon('notes', 'e')} ${t('Notes from teachers')}</h3>${notes.map((n) => noteCard(n, isStaff() && (n.authorId === state.user.id || ['principal', 'manager'].includes(state.user.role))))}</div>` : ''}
    </div>`);
    $('[data-addnote]', view)?.addEventListener('click', () => noteForm(book, 1, load));
  };
  await load();
  return on(view, 'click', '[data-delnote]', async (e, b) => { if (await confirmBox(t('Delete these notes?'))) { await api(`/library/notes/${b.dataset.delnote}`, { method: 'DELETE' }); load(); } });
}

export default async function (view, [code], { setTitle }) {
  if (code) return bookPage(view, code, setTitle);
  setTitle(t('NCERT Library'));
  const [lib, saved] = await Promise.all([api('/library'), savedBooks()]);
  const classNums = Object.keys(lib.classes).map(Number).sort((a, b) => a - b);
  if (!classNums.length) { // Nursery, LKG, UKG: NCERT has no textbooks for these classes
    view.innerHTML = String(html`<div class="card empty" style="max-width:640px;margin:0 auto"><div class="big">${icon('book')}</div>
      <h2>${t('No NCERT textbooks for pre-primary classes')}</h2>
      <p>${t('NCERT does not publish textbooks for Nursery, LKG and UKG. Your child\'s teacher shares rhymes, stories and activity sheets in Homework and Chat.')}</p>
      <div class="row" style="justify-content:center"><a class="btn primary" href="#/homework">${icon('homework', 'sm')} ${t('Homework')}</a><a class="btn" href="#/chat">${icon('chat', 'sm')} ${t('Chat')}</a></div></div>`);
    return;
  }
  let cls = Number(localStorage.getItem('ssm_lib_class')) || classNums[0];
  if (!classNums.includes(cls)) cls = classNums[0];
  let medium = localStorage.getItem('ssm_lib_medium') || (state.lang === 'hi' ? 'hi' : 'all');
  let q = '';
  const allBooks = Object.values(lib.classes).flat();

  function render() {
    const books = (lib.classes[cls] || []).filter((b) => (medium === 'all' || b.medium === medium) && (!q || `${b.title} ${b.subject} ${t(b.subject)}`.toLowerCase().includes(q)));
    const savedList = saved.map((s) => ({ ...s, book: allBooks.find((b) => b.code === s.code) })).filter((s) => s.book);
    view.innerHTML = String(html`<div class="stack">
      <div class="card row wrap" style="background:linear-gradient(135deg,var(--brand-50),var(--surface))"><div class="grow"><h2 style="margin:0">${icon('book', 'e')} ${t('NCERT books for Class 1–8')}</h2><p class="muted small" style="margin:4px 0 0">${t('Official NCERT textbooks in English and Hindi medium, chapter by chapter, with notes from our teachers. Save chapters to read offline.')}</p></div></div>
      ${classNums.length > 1 ? html`<div class="tabs">${classNums.map((n) => html`<button class="${n === cls ? 'on' : ''}" data-cls="${n}">${classLabel(n)}</button>`)}</div>` : ''}
      <div class="row wrap between"><div class="seg">${[['all', 'All'], ['en', 'English medium'], ['hi', 'Hindi medium']].map(([k, l]) => html`<button class="${medium === k ? 'on' : ''}" data-medium="${k}">${t(l)}</button>`)}</div>
        <input class="input" style="max-width:260px" id="bq" placeholder="${t('Search books…')}" value="${q}"></div>
      ${books.length ? html`<div class="books">${books.map((b) => html`<a class="book" href="#/library/${b.code}">${cover(b)}<div><div class="bold small">${b.title}</div><div class="tiny muted">${t(b.subject)} · ${b.chapters} ${t('chapters')} · ${mediumLabel(b.medium)}</div>
        <div class="row wrap" style="gap:4px;margin-top:4px">${b.noteCount ? html`<span class="chip green">${icon('notes', 'e')} ${b.noteCount}</span>` : ''}${lib.reading[b.code] ? html`<span class="chip brand">${icon('clock', 'e')} ${Math.round(lib.reading[b.code] / 60)} ${t('min')}</span>` : ''}</div></div></a>`)}</div>` : html`<div class="card">${empty('search', t('No books found.'))}</div>`}
      ${savedList.length ? html`<div class="card"><h3>${icon('checkCircle', 'e')} ${t('Saved for offline reading')}</h3><div class="list">${savedList.map((s) => html`<a class="list-item link" href="#/read/${s.code}/${s.chapter}" style="color:inherit;text-decoration:none"><span style="font-size:1.3rem">${subjStyle(s.book.subject).em}</span><div class="grow"><div class="bold small">${s.book.title}</div><div class="tiny muted">${classLabel(s.book.classNum)} · ${chapterName(s.chapter)}</div></div>${icon('next', 'sm')}</a>`)}</div></div>` : ''}
    </div>`);
  }
  render();
  const offs = [
    on(view, 'click', '[data-cls]', (e, b) => { cls = Number(b.dataset.cls); localStorage.setItem('ssm_lib_class', cls); render(); }),
    on(view, 'click', '[data-medium]', (e, b) => { medium = b.dataset.medium; localStorage.setItem('ssm_lib_medium', medium); render(); }),
    on(view, 'input', '#bq', (e) => { q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; render(); const el = $('#bq', view); el.focus(); el.setSelectionRange(pos, pos); }),
  ];
  return () => offs.forEach((f) => f());
}
