// In-app NCERT reader: chapter PDF (served through our server so it opens inside the app and can be saved offline)
// with teacher notes alongside. Reading time is recorded for the host's analytics.
import { state, t, html, icon, api, $, toast, isStaff, on, errText, bookUrl, confirmBox } from '../core.js';
import { BOOK_CACHE, chapterName, noteForm, noteCard, savedBooks } from './library.js';

export default async function (view, [code, chStr], { setTitle }) {
  const ch = Number(chStr) || 0;
  const pdfPath = `/api/books/pdf/${code}${ch === 0 ? 'ps' : String(ch).padStart(2, '0')}.pdf`;
  let timer = null;

  async function load() {
    const [{ book, notes }, saved] = await Promise.all([api(`/library/${code}`), savedBooks()]);
    setTitle(`${book.title} · ${chapterName(ch)}`);
    const isSaved = saved.some((s) => s.code === code && s.chapter === ch);
    const mine = notes.filter((n) => n.chapter === ch);
    view.innerHTML = String(html`<div class="stack" style="gap:10px">
      <div class="row wrap between">
        <div class="row wrap"><a class="btn sm" href="#/library/${code}">${icon('back', 'sm')} ${t('Chapters')}</a>
          ${ch > 0 ? html`<a class="btn sm" href="#/read/${code}/${ch - 1}">${icon('back', 'sm')} ${t('Previous')}</a>` : ''}
          ${ch < book.chapters ? html`<a class="btn sm" href="#/read/${code}/${ch + 1}">${t('Next')} ${icon('next', 'sm')}</a>` : ''}</div>
        <div class="row wrap"><button class="btn sm ${isSaved ? '' : 'primary'}" data-save>${icon(isSaved ? 'check' : 'download', 'sm')} ${isSaved ? t('Saved offline') : t('Save offline')}</button>
          <a class="btn sm" href="${bookUrl(code, ch)}" target="_blank" rel="noopener">${icon('external', 'sm')} ${t('Full screen')}</a></div>
      </div>
      <div class="reader">
        <div id="pdfBox" style="min-height:0"><div class="card empty"><div class="spinner"></div>${t('Opening chapter…')}</div></div>
        <div class="card notes"><div class="card-h"><h3>${icon('notes', 'e')} ${t('Teacher notes')}</h3>${isStaff() ? html`<button class="btn sm primary" data-addnote>${icon('plus', 'sm')} ${t('Add')}</button>` : ''}</div>
          ${mine.length ? mine.map((n) => noteCard(n, isStaff() && (n.authorId === state.user.id || ['principal', 'manager'].includes(state.user.role)))) : html`<p class="muted small">${t('No notes for this chapter yet.')}${isStaff() ? ' ' + t('Add key points for your students.') : ''}</p>`}
          <p class="tiny muted mt">${icon('book', 'e')} ${t('Source: NCERT official textbooks (ncert.nic.in).')}</p></div>
      </div></div>`);

    // Check the PDF loads (works offline if saved), then show it inside the app.
    const box = $('#pdfBox', view);
    const url = bookUrl(code, ch);
    let ok = false;
    try { ok = (await fetch(url, { method: 'HEAD' })).ok; } catch { ok = false; }
    if (!ok && isSaved) ok = true;
    box.innerHTML = String(ok
      ? html`<iframe src="${url}#view=FitH" title="${book.title} — ${chapterName(ch)}"></iframe>`
      : html`<div class="card empty"><div class="big">${icon('wifiOff', 'e')}</div><p>${navigator.onLine ? t('Could not load this chapter from NCERT right now.') : t('You are offline and this chapter is not saved.')}</p><a class="btn" href="https://ncert.nic.in/textbook.php" target="_blank" rel="noopener">${icon('external', 'sm')} ncert.nic.in</a></div>`);

    $('[data-addnote]', view)?.addEventListener('click', () => noteForm(book, ch, load));
    $('[data-save]', view).onclick = async (e) => {
      const btn = e.currentTarget;
      if (!('caches' in window)) return toast(t('Offline saving is not supported on this browser.'), { type: 'error' });
      const c = await caches.open(BOOK_CACHE);
      if (isSaved) { await c.delete(pdfPath); toast(t('Removed from offline storage.')); return load(); }
      btn.disabled = true;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('fetch');
        await c.put(pdfPath, res);
        toast(t('Saved! You can read this chapter without internet.'), { type: 'success' });
        load();
      } catch { toast(errText('ncert_unavailable'), { type: 'error' }); btn.disabled = false; }
    };
  }
  await load();

  // Record reading time every 30 s while the page is visible.
  timer = setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) api('/activity/reading', { method: 'POST', body: { bookCode: code, chapter: ch, seconds: 30 } }).catch(() => {});
  }, 30000);
  const off = on(view, 'click', '[data-delnote]', async (e, b) => { if (await confirmBox(t('Delete these notes?'))) { await api(`/library/notes/${b.dataset.delnote}`, { method: 'DELETE' }); load(); } });
  return () => { clearInterval(timer); off(); };
}
