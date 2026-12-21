import { state, t, html, icon, api, $, $$, toast, modal, avatar, fmtTime, fmtDate, ago, roleName, classLabel, isStaff, listen, on, errText, uploadFile, fileUrl, fmtSize, empty, classShort } from '../core.js';

export default async function (view, [convId], { setTitle }) {
  setTitle(t('Chat'));
  const me = state.user;
  let convs = await api('/conversations');
  let current = null, filter = '', typingTimer = null, lastTypingSent = 0;

  view.innerHTML = String(html`<div class="chat" id="chat">
    <div class="chat-list"><div class="search"><input class="input" id="q" placeholder="${t('Search chats…')}"><button class="btn primary icon" data-new title="${t('New chat')}">${icon('plus')}</button></div><div class="chat-items" id="items"></div></div>
    <div class="thread" id="thread">${empty('chat', t('Select a chat to start messaging'))}</div></div>`);
  const chatEl = $('#chat', view);

  function renderList() {
    const q = filter.toLowerCase();
    const list = convs.filter((c) => !q || (c.name || '').toLowerCase().includes(q));
    $('#items', view).innerHTML = String(list.length ? list.map((c) => html`<div class="chat-item ${current?.id === c.id ? 'on' : ''}" data-conv="${c.id}">
      ${c.type === 'direct' ? avatar(c.other) : html`<span class="avatar" style="background:${c.classNum ? '#f08c00' : '#1f3a93'}">${c.classNum ? classShort(c.classNum) : html`${icon('users', 'e')}`}</span>`}
      <div class="grow"><div class="row between"><b class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.name}</b><span class="tiny muted nowrap">${c.lastMessage ? ago(c.lastMessage.createdAt) : ''}</span></div>
        <div class="row between"><div class="last">${c.type === 'direct' ? (c.other ? roleName(c.other.role) + ' · ' : '') : `${c.memberCount} ${t('members')} · `}${c.lastMessage ? `${c.lastMessage.senderName?.split(' ')[0]}: ${c.lastMessage.text}` : ''}</div>${c.unread ? html`<span class="badge">${c.unread}</span>` : ''}</div></div></div>`) : html`<div class="empty small">${t('No chats found')}</div>`);
  }

  const msgHtml = (m, prev) => {
    const mine = m.senderId === me.id;
    const showWho = !mine && current?.type === 'group' && prev?.senderId !== m.senderId;
    const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
    const f = m.file;
    return html`${newDay ? html`<div class="center tiny muted" style="margin:8px 0">${fmtDate(m.createdAt, { weekday: 'short', day: 'numeric', month: 'short' })}</div>` : ''}
      <div class="msg ${mine ? 'me' : ''}">${showWho ? html`<div class="who">${m.sender?.name}</div>` : ''}${m.text ? html`<div class="txt">${m.text}</div>` : ''}
      ${f ? (f.mime?.startsWith('image/') ? html`<a href="${fileUrl(f)}" target="_blank" rel="noopener"><img class="att" src="${fileUrl(f)}" alt="${f.name}" loading="lazy"></a>` : html`<a class="file-chip" href="${fileUrl(f)}" target="_blank" rel="noopener">${icon('file', 'sm')}<span>${f.name}</span><small>${fmtSize(f.size)}</small></a>`) : ''}
      <div class="t">${fmtTime(m.createdAt)}</div></div>`;
  };

  async function openConv(id, push = true) {
    const data = await api(`/conversations/${id}/messages`).catch((e) => { toast(errText(e), { type: 'error' }); return null; });
    if (!data) return;
    current = data.conversation;
    if (push) history.replaceState(null, '', `#/chat/${id}`);
    chatEl.classList.add('has-thread');
    const sub = current.type === 'direct' ? `${roleName(current.other?.role)}${current.other?.classNum ? ' · ' + classLabel(current.other.classNum) : ''}` : `${current.memberCount} ${t('members')}`;
    $('#thread', view).innerHTML = String(html`
      <div class="thread-h"><button class="btn ghost icon show-m" data-back>${icon('back')}</button>
        ${current.type === 'direct' ? avatar(current.other) : html`<span class="avatar" style="background:#f08c00">${current.classNum ? classShort(current.classNum) : html`${icon('users', 'e')}`}</span>`}
        <div class="grow"><b>${current.name}</b><div class="tiny muted">${sub}</div></div><span class="chip green" title="${t('Only members of this chat can see messages and files')}">${icon('lock', 'sm')} ${t('Private')}</span></div>
      <div class="msgs" id="msgs">${data.messages.length ? data.messages.map((m, i) => msgHtml(m, data.messages[i - 1])) : html`<div class="empty small">${icon('hand', 'e')} ${t('Say namaste!')}</div>`}</div>
      <div class="typing" id="typing"></div>
      <form class="composer" id="composer">
        <label class="btn ghost icon" title="${t('Attach file')}">${icon('clip')}<input type="file" id="file" hidden accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.mp3,.m4a,.mp4"></label>
        <div class="grow"><div id="filePrev" class="hidden tiny" style="margin-bottom:4px"></div><textarea class="input" name="text" rows="1" placeholder="${t('Type a message…')}"></textarea></div>
        <button class="btn primary icon" title="${t('Send')}">${icon('send')}</button></form>`);
    current._messages = data.messages;
    const msgs = $('#msgs', view); msgs.scrollTop = msgs.scrollHeight;
    const c = convs.find((x) => x.id === id); if (c) c.unread = 0;
    renderList();
    api(`/conversations/${id}/read`, { method: 'POST' }).then(() => window.dispatchEvent(new Event('ssm:refresh-unread'))).catch(() => {});

    const form = $('#composer', view), fileInput = $('#file', view), prev = $('#filePrev', view);
    fileInput.onchange = () => {
      const f = fileInput.files[0];
      prev.classList.toggle('hidden', !f);
      prev.innerHTML = f ? String(html`${icon('clip', 'e')} ${f.name} (${fmtSize(f.size)}) <a href="#" data-clear>${t('Remove')}</a>`) : '';
      prev.querySelector('[data-clear]')?.addEventListener('click', (e) => { e.preventDefault(); fileInput.value = ''; fileInput.onchange(); });
    };
    form.text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    form.text.addEventListener('input', () => {
      form.text.style.height = 'auto'; form.text.style.height = `${Math.min(140, form.text.scrollHeight)}px`;
      if (Date.now() - lastTypingSent > 2500) { lastTypingSent = Date.now(); state.socket?.emit('chat:typing', { convId: current.id }); }
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const text = form.text.value.trim(); const file = fileInput.files[0];
      if (!text && !file) return;
      const btn = form.querySelector('button.primary'); btn.disabled = true;
      try {
        let fileId = null;
        if (file) { prev.textContent = t('Uploading…'); fileId = (await uploadFile(file)).id; }
        await api(`/conversations/${current.id}/messages`, { method: 'POST', body: { text, fileId } });
        form.reset(); fileInput.value = ''; fileInput.onchange(); form.text.style.height = 'auto';
      } catch (err) { toast(errText(err), { type: 'error' }); fileInput.onchange(); }
      btn.disabled = false; form.text.focus();
    };
  }

  function appendMessage(m) {
    const msgs = $('#msgs', view); if (!msgs) return;
    $('.empty', msgs)?.remove();
    const prev = current._messages[current._messages.length - 1];
    current._messages.push(m);
    const atBottom = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 120;
    msgs.insertAdjacentHTML('beforeend', String(msgHtml(m, prev)));
    if (atBottom || m.senderId === me.id) msgs.scrollTop = msgs.scrollHeight;
  }

  async function newChat() {
    const users = (await api('/users')).filter((u) => u.id !== me.id && u.active !== false);
    const groups = ['principal', 'manager', 'teacher', 'student', 'parent'].map((r) => [r, users.filter((u) => u.role === r)]).filter(([, l]) => l.length);
    const m = modal(t('New chat'), html`
      <input class="input mb" id="uq" placeholder="${t('Search people…')}">
      <div id="ulist" style="max-height:50vh;overflow:auto">${groups.map(([r, l]) => html`<div class="label mt">${roleName(r)}</div>${l.map((u) => html`<div class="list-item link" data-user="${u.id}" data-name="${u.name.toLowerCase()}">${avatar(u, 'sm')}<div class="grow"><div class="small bold">${u.name}</div><div class="tiny muted">${u.classNum ? classLabel(u.classNum) : (u.subjects || []).map((s) => t(s)).join(', ')}</div></div>
        ${isStaff() ? html`<input type="checkbox" data-pick="${u.id}" title="${t('Add to group')}" onclick="event.stopPropagation()">` : ''}</div>`)}`)}</div>
      ${isStaff() ? html`<div class="card flat mt" style="padding:12px"><div class="label">${t('Or create a group with the ticked people')}</div><div class="row mt"><input class="input" id="gname" placeholder="${t('Group name')}"><button class="btn primary" id="gcreate">${t('Create')}</button></div></div>` : ''}`);
    $('#uq', m.el).oninput = (e) => { const q = e.target.value.toLowerCase(); $$('[data-user]', m.el).forEach((x) => x.classList.toggle('hidden', !x.dataset.name.includes(q))); };
    on(m.el, 'click', '[data-user]', async (e, el) => {
      try { const c = await api('/conversations', { method: 'POST', body: { userId: el.dataset.user } }); m.close(); if (!convs.some((x) => x.id === c.id)) convs.unshift(c); openConv(c.id); }
      catch (err) { toast(errText(err), { type: 'error' }); }
    });
    $('#gcreate', m.el)?.addEventListener('click', async () => {
      const ids = $$('[data-pick]:checked', m.el).map((x) => x.dataset.pick);
      if (!ids.length) return toast(t('Tick at least one person.'), { type: 'error' });
      const c = await api('/conversations', { method: 'POST', body: { name: $('#gname', m.el).value || t('Group'), memberIds: ids } });
      m.close(); convs.unshift(c); openConv(c.id);
    });
  }

  renderList();
  if (convId) openConv(convId, false);

  const offs = [
    on(view, 'click', '[data-conv]', (e, el) => openConv(el.dataset.conv)),
    on(view, 'click', '[data-back]', () => { chatEl.classList.remove('has-thread'); current = null; history.replaceState(null, '', '#/chat'); renderList(); }),
    on(view, 'click', '[data-new]', newChat),
    on(view, 'input', '#q', (e) => { filter = e.target.value; renderList(); }),
    listen('chat:message', (m) => {
      let c = convs.find((x) => x.id === m.convId);
      if (!c) { api('/conversations').then((l) => { convs = l; renderList(); }); return; }
      c.lastMessage = { text: m.text || t('File'), senderName: m.sender?.name, createdAt: m.createdAt };
      c.lastMessageAt = m.createdAt;
      if (current?.id === m.convId) { appendMessage(m); if (m.senderId !== me.id) api(`/conversations/${m.convId}/read`, { method: 'POST' }).catch(() => {}); $('#typing', view).textContent = ''; }
      else if (m.senderId !== me.id) c.unread = (c.unread || 0) + 1;
      convs.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
      renderList();
    }),
    listen('chat:typing', ({ convId: id, name }) => {
      if (current?.id !== id) return;
      const el = $('#typing', view); el.textContent = `${name} ${t('is typing…')}`;
      clearTimeout(typingTimer); typingTimer = setTimeout(() => (el.textContent = ''), 3000);
    }),
  ];
  return () => { offs.forEach((f) => f()); clearTimeout(typingTimer); };
}
