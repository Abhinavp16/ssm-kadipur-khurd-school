// Live video class: WebRTC with the teacher as hub (teacher <-> each student), Socket.IO signalling,
// camera/mic/screen-share controls and automatic attendance heartbeats with on-device face check.
import { state, t, html, icon, api, $, $$, toast, avatar, esc, classLabel, roleName, errText, confirmBox, listen } from '../core.js';
import { createPresenceMonitor } from '../presence.js';
import { showClassReport } from './classes.js';

const VIDEO_STUDENT = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 15 } };
const VIDEO_HOST = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 } };
const AUDIO = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

export default async function (view, [classId], { setTitle }) {
  setTitle(t('Live Class'));
  const socket = state.socket;
  const me = state.user;
  if (!socket || !navigator.onLine) { view.innerHTML = String(html`<div class="card empty"><div class="big">${icon('wifiOff', 'e')}</div>${t('Live classes need an internet connection.')}</div>`); return; }

  const list = await api('/classes');
  const info = list.find((c) => c.id === classId);
  if (!info) { view.innerHTML = String(html`<div class="card empty"><div class="big">${icon('search', 'e')}</div>${t('Class not found.')}</div>`); return; }
  setTitle(`${t(info.subject)} · ${info.title}`);

  let local = null, screenTrack = null, presence = null;
  let micOn = false, hand = false, joined = false, isHost = false, canEnd = false, iceServers = [], startedAt = 0;
  const peers = new Map(); // sid -> peer info
  const pcs = new Map(); // sid -> { pc, stream, pending, queue }
  const offs = [];
  const timers = [];
  const camTrack = () => local?.getVideoTracks()[0] || null;
  const camOn = () => { const v = camTrack(); return !!(v && v.enabled && v.readyState === 'live'); };

  async function getMedia() {
    const video = me.id === info.teacherId ? VIDEO_HOST : VIDEO_STUDENT;
    for (const c of [{ video, audio: AUDIO }, { video }, { audio: AUDIO }]) {
      try { return await navigator.mediaDevices.getUserMedia(c); } catch { /* try a smaller set */ }
    }
    return null;
  }

  // ---------- pre-join screen ----------
  if (info.status === 'ended') { view.innerHTML = String(html`<div class="card empty"><div class="big">${icon('flag', 'e')}</div>${t('This class has ended.')}<div class="mt"><a class="btn" href="#/classes">${t('Back to classes')}</a></div></div>`); return; }
  view.innerHTML = String(html`<div class="grid c2" style="align-items:start">
    <div class="stage" style="min-height:320px"><div class="tiles solo"><div class="tile"><video id="pre" autoplay muted playsinline style="transform:scaleX(-1)"></video><div class="ph hidden" id="preph">${icon('videoOff', 'lg')} ${t('Camera is off')}</div></div></div></div>
    <div class="card"><span class="chip ${info.status === 'live' ? 'live' : 'brand'}">${info.status === 'live' ? t('LIVE') : t('Not started')}</span>
      <h2 class="mt">${info.title}</h2><p class="muted">${classLabel(info.classNum)} · ${t(info.subject)} · ${info.teacher?.name}</p>
      ${me.role === 'student' ? html`<div class="demo-otp">${icon('camera', 'e')} ${t('Keep your camera on and your face visible. Attendance is marked automatically — the face check runs on your device and no video is saved.')}</div>` : ''}
      <div class="row wrap mb"><button class="btn" id="preMic">${icon('mic')} ${t('Mic')}</button><button class="btn" id="preCam">${icon('video')} ${t('Camera')}</button></div>
      <button class="btn primary block" id="joinBtn">${icon('video')} ${me.id === info.teacherId || (info.status !== 'live' && ['principal', 'manager'].includes(me.role)) ? t('Start & enter class') : t('Join class')}</button>
      <p class="tiny muted mt" id="mediaNote"></p></div></div>`);

  local = await getMedia();
  const pre = $('#pre', view);
  if (local) { pre.srcObject = local; micOn = !!local.getAudioTracks()[0]; }
  const preUpdate = () => {
    $('#preph', view)?.classList.toggle('hidden', camOn());
    $('#preMic', view).innerHTML = String(html`${icon(micOn ? 'mic' : 'micOff')} ${micOn ? t('Mic on') : t('Mic off')}`);
    $('#preCam', view).innerHTML = String(html`${icon(camOn() ? 'video' : 'videoOff')} ${camOn() ? t('Camera on') : t('Camera off')}`);
    $('#mediaNote', view).textContent = !local ? t('Camera/mic not available or permission denied. You can still join, but attendance needs your camera.') : '';
  };
  preUpdate();
  $('#preMic', view).onclick = () => { const a = local?.getAudioTracks()[0]; if (a) { a.enabled = !a.enabled; micOn = a.enabled; preUpdate(); } };
  $('#preCam', view).onclick = () => { const v = camTrack(); if (v) { v.enabled = !v.enabled; preUpdate(); } };

  const cleanup = () => {
    timers.forEach(clearInterval);
    offs.forEach((f) => f());
    if (joined) socket.emit('class:leave');
    for (const e of pcs.values()) e.pc.close();
    pcs.clear();
    local?.getTracks().forEach((tr) => tr.stop());
    screenTrack?.stop();
  };

  $('#joinBtn', view).onclick = () => join();
  return cleanup;

  // ---------- joining ----------
  function join() {
    const btn = $('#joinBtn', view); if (btn) btn.disabled = true;
    socket.emit('class:join', { classId }, (res) => {
      if (res?.error) {
        if (btn) btn.disabled = false;
        if (res.error === 'not_live') {
          toast(t('The class has not started yet. You will be notified when the teacher starts it.'));
          offs.push(listen('class:live', (c) => { if (c.id === classId) join(); }));
        } else toast(errText(res.error), { type: 'error' });
        return;
      }
      joined = true;
      isHost = me.id === res.cls.teacherId;
      canEnd = res.canHost;
      iceServers = res.iceServers || [];
      startedAt = res.cls.startedAt || Date.now();
      peers.set(res.you, { sid: res.you, userId: me.id, name: me.name, role: me.role, color: me.color, isHost, self: true });
      res.peers.forEach((p) => peers.set(p.sid, p));
      renderRoom();
      wireSocket();
      if (isHost) res.peers.filter((p) => !p.isHost).forEach((p) => callPeer(p.sid));
      sendState();
      startBeats();
    });
  }

  // ---------- WebRTC ----------
  function entry(sid) {
    let e = pcs.get(sid);
    if (e) return e;
    const pc = new RTCPeerConnection({ iceServers });
    e = { pc, stream: new MediaStream(), pending: [], queue: Promise.resolve() };
    pc.onicecandidate = (ev) => ev.candidate && socket.emit('rtc:signal', { to: sid, data: { candidate: ev.candidate } });
    pc.ontrack = (ev) => {
      e.stream.getTracks().filter((x) => x.kind === ev.track.kind).forEach((x) => e.stream.removeTrack(x));
      e.stream.addTrack(ev.track);
      attachStream(sid);
    };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && isHost) callPeer(sid, true); };
    pcs.set(sid, e);
    return e;
  }
  function myTrack(kind) { return kind === 'video' ? screenTrack || camTrack() : local?.getAudioTracks()[0] || null; }

  async function callPeer(sid, iceRestart = false) {
    const e = entry(sid);
    e.queue = e.queue.then(async () => {
      if (!e.init) {
        e.init = true;
        for (const kind of ['audio', 'video']) {
          const tr = myTrack(kind);
          e.pc.addTransceiver(tr || kind, { direction: tr ? 'sendrecv' : 'recvonly' });
        }
      }
      const offer = await e.pc.createOffer({ iceRestart });
      await e.pc.setLocalDescription(offer);
      socket.emit('rtc:signal', { to: sid, data: { sdp: e.pc.localDescription } });
    }).catch((err) => console.warn('offer failed', err));
  }

  function onSignal({ from, data }) {
    const e = entry(from);
    e.queue = e.queue.then(async () => {
      const pc = e.pc;
      if (data.sdp) {
        if (data.sdp.type === 'offer') {
          await pc.setRemoteDescription(data.sdp);
          for (const tr of pc.getTransceivers()) {
            const track = myTrack(tr.receiver.track.kind);
            if (track) { await tr.sender.replaceTrack(track); tr.direction = 'sendrecv'; } else tr.direction = 'recvonly';
          }
          await pc.setLocalDescription(await pc.createAnswer());
          socket.emit('rtc:signal', { to: from, data: { sdp: pc.localDescription } });
        } else {
          await pc.setRemoteDescription(data.sdp);
        }
        for (const c of e.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      } else if (data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {});
        else e.pending.push(data.candidate);
      } else if (data.renegotiate && isHost) {
        callPeer(from);
      }
    }).catch((err) => console.warn('signal failed', err));
  }

  // Put a (new) local track on every connection, renegotiating if the direction must change.
  async function attachTrackToAll(kind, track) {
    for (const [sid, e] of pcs) {
      const tr = e.pc.getTransceivers().find((x) => x.receiver.track.kind === kind);
      if (!tr) continue;
      await tr.sender.replaceTrack(track).catch(() => {});
      if (track && tr.direction !== 'sendrecv') {
        tr.direction = 'sendrecv';
        if (isHost) callPeer(sid); else socket.emit('rtc:signal', { to: sid, data: { renegotiate: true } });
      }
    }
  }
  function dropPeer(sid) {
    pcs.get(sid)?.pc.close(); pcs.delete(sid);
    peers.delete(sid);
    $(`.tile[data-sid="${sid}"]`, view)?.remove();
    renderTiles(); renderPeople();
  }

  // ---------- socket ----------
  function wireSocket() {
    offs.push(listen('rtc:signal', onSignal));
    offs.push(listen('class:peer-joined', (p) => {
      peers.set(p.sid, p);
      if (isHost && !p.isHost) callPeer(p.sid);
      if (isHost && p.role === 'student') toast(`${p.name} ${t('joined')}`, { timeout: 2500 });
      renderTiles(); renderPeople();
    }));
    offs.push(listen('class:peer-left', ({ sid }) => dropPeer(sid)));
    offs.push(listen('class:peer-update', (u) => {
      const p = peers.get(u.sid); if (!p) return;
      Object.assign(p, u);
      if (u.hand && isHost && !p._handToast) { p._handToast = true; toast(`${p.name} ${t('raised hand')}`, { timeout: 4000, icon: 'hand' }); }
      if (!u.hand) p._handToast = false;
      updateTile(u.sid); renderPeople();
    }));
    offs.push(listen('class:chat', (m) => {
      const log = $('#chatLog', view);
      if (log) { log.insertAdjacentHTML('beforeend', String(html`<div class="cm"><b>${m.name}</b> ${m.text}</div>`)); log.scrollTop = log.scrollHeight; }
      if (m.userId !== me.id && $('#panelChat', view)?.classList.contains('hidden')) $('[data-tab="chat"]', view)?.classList.add('has-new');
    }));
    offs.push(listen('class:ended', () => onEnded()));
    offs.push(() => socket.off('connect', rejoin));
    socket.on('connect', rejoin);
  }
  function rejoin() { // after a network drop: rejoin and rebuild connections
    for (const e of pcs.values()) e.pc.close();
    pcs.clear(); peers.clear(); joined = false; join();
  }

  // ---------- attendance heartbeats ----------
  function startBeats() {
    const selfVideo = $('#selfVideo', view);
    if (me.role === 'student') createPresenceMonitor(selfVideo).then((m) => { presence = m; beat(); }).catch(() => {});
    beat();
    timers.push(setInterval(beat, 15000));
    timers.push(setInterval(() => { const el = $('#timer', view); if (el) { const s = Math.floor((Date.now() - startedAt) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } }, 1000));
    const vis = () => beat();
    document.addEventListener('visibilitychange', vis);
    offs.push(() => document.removeEventListener('visibilitychange', vis));
  }
  async function beat() {
    if (!joined) return;
    const cam = camOn();
    const face = cam && presence && !screenTrack ? await presence.check() : null;
    socket.emit('class:beat', { camOn: cam, micOn, visible: document.visibilityState === 'visible', face });
    const chip = $('#attChip', view);
    if (chip && me.role === 'student') {
      const [cls, ic, txt] = !cam ? ['red', 'alert', t('Turn on camera for attendance')] : face === false ? ['amber', 'alert', t('Face not visible')] : face === true ? ['green', 'smile', t('Attendance: face seen')] : ['green', 'checkCircle', t('Attendance: camera on')];
      chip.className = `chip ${cls}`; chip.innerHTML = String(html`${icon(ic, 'sm')} ${txt}`);
    }
  }
  function sendState() { socket.emit('class:state', { camOn: camOn(), micOn, hand, screen: !!screenTrack }); }

  // ---------- UI ----------
  function renderRoom() {
    view.innerHTML = String(html`<div class="live-room">
      <div class="stage">
        <div class="stage-top"><span class="chip live">${t('LIVE')}</span><span class="chip">${classLabel(info.classNum)} · ${t(info.subject)}</span><span class="chip" id="timer">0:00</span>${me.role === 'student' ? html`<span class="chip" id="attChip">${t('Checking attendance…')}</span>` : ''}</div>
        <div class="tiles" id="tiles"></div>
        <div class="self-view"><video id="selfVideo" autoplay muted playsinline></video></div>
        <div class="controls">
          <button class="ctrl" id="cMic" title="${t('Mic')}"></button>
          <button class="ctrl" id="cCam" title="${t('Camera')}"></button>
          ${isHost && navigator.mediaDevices.getDisplayMedia ? html`<button class="ctrl" id="cScreen" title="${t('Share screen')}">${icon('screen')}</button>` : ''}
          ${!isHost ? html`<button class="ctrl" id="cHand" title="${t('Raise hand')}">${icon('hand')}</button>` : ''}
          ${canEnd ? html`<button class="ctrl end" id="cEnd">${icon('phoneOff')} ${t('End class')}</button>` : ''}
          <button class="ctrl end" id="cLeave" style="background:#3a4370">${icon('logout')} ${t('Leave')}</button>
        </div>
      </div>
      <div class="side-panel">
        <div class="tabs"><button class="on" data-tab="people">${t('People')} (<span id="pc">0</span>)</button><button data-tab="chat">${t('Chat')}</button></div>
        <div class="panel-body" id="panelPeople"></div>
        <div class="panel-body hidden" id="panelChat"><div class="class-chat" id="chatLog"><div class="tiny muted">${t('Messages here are visible to everyone in the class.')}</div></div></div>
        <form class="composer hidden" id="chatForm"><input class="input" name="text" maxlength="500" placeholder="${t('Type a message…')}" autocomplete="off"><button class="btn primary icon">${icon('send')}</button></form>
      </div></div>`);
    $('#selfVideo', view).srcObject = local || null;
    updateControls();
    renderTiles(); renderPeople();

    $('#cMic', view).onclick = async () => {
      let a = local?.getAudioTracks()[0];
      if (!a) {
        try { const s = await navigator.mediaDevices.getUserMedia({ audio: AUDIO }); a = s.getAudioTracks()[0]; (local ||= new MediaStream()).addTrack(a); micOn = true; await attachTrackToAll('audio', a); }
        catch { return toast(t('Microphone not available.'), { type: 'error' }); }
      } else { a.enabled = !a.enabled; micOn = a.enabled; }
      updateControls(); sendState();
    };
    $('#cCam', view).onclick = async () => {
      let v = camTrack();
      if (!v) {
        try { const s = await navigator.mediaDevices.getUserMedia({ video: isHost ? VIDEO_HOST : VIDEO_STUDENT }); v = s.getVideoTracks()[0]; (local ||= new MediaStream()).addTrack(v); $('#selfVideo', view).srcObject = local; if (!screenTrack) await attachTrackToAll('video', v); }
        catch { return toast(t('Camera not available.'), { type: 'error' }); }
      } else v.enabled = !v.enabled;
      updateControls(); sendState(); beat();
    };
    $('#cScreen', view)?.addEventListener('click', toggleScreen);
    $('#cHand', view)?.addEventListener('click', () => { hand = !hand; updateControls(); sendState(); });
    $('#cLeave', view).onclick = () => { location.hash = '#/classes'; };
    $('#cEnd', view)?.addEventListener('click', async () => { if (await confirmBox(t('End the class for everyone? Attendance will be calculated now.'))) socket.emit('class:end'); });
    $$('[data-tab]', view).forEach((b) => (b.onclick = () => {
      $$('[data-tab]', view).forEach((x) => x.classList.toggle('on', x === b));
      b.classList.remove('has-new');
      $('#panelPeople', view).classList.toggle('hidden', b.dataset.tab !== 'people');
      $('#panelChat', view).classList.toggle('hidden', b.dataset.tab !== 'chat');
      $('#chatForm', view).classList.toggle('hidden', b.dataset.tab !== 'chat');
    }));
    $('#chatForm', view).onsubmit = (e) => { e.preventDefault(); const v = e.target.text.value.trim(); if (v) socket.emit('class:chat', { text: v }); e.target.reset(); };
  }

  async function toggleScreen() {
    if (screenTrack) { screenTrack.stop(); return; }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenTrack = s.getVideoTracks()[0];
      const sv = $('#selfVideo', view);
      sv.srcObject = s; sv.style.transform = 'none';
      await attachTrackToAll('video', screenTrack);
      screenTrack.onended = async () => { screenTrack = null; sv.srcObject = local; sv.style.transform = ''; await attachTrackToAll('video', camTrack()); updateControls(); sendState(); };
      updateControls(); sendState();
    } catch { /* user cancelled */ }
  }

  function updateControls() {
    const set = (id, onState, onIcon, offIcon, offClass = 'off') => { const b = $(id, view); if (!b) return; b.innerHTML = String(icon(onState ? onIcon : offIcon)); b.classList.toggle(offClass, offClass === 'off' ? !onState : onState); };
    set('#cMic', micOn, 'mic', 'micOff');
    set('#cCam', camOn(), 'video', 'videoOff');
    set('#cHand', hand, 'hand', 'hand', 'on');
    $('#cScreen', view)?.classList.toggle('on', !!screenTrack);
  }

  function visiblePeers() {
    const others = [...peers.values()].filter((p) => !p.self);
    return isHost ? others : others.filter((p) => p.isHost);
  }
  function renderTiles() {
    const box = $('#tiles', view); if (!box) return;
    const list = visiblePeers();
    box.classList.toggle('solo', list.length <= 1);
    $$('.tile', box).forEach((el) => { if (!list.some((p) => p.sid === el.dataset.sid)) el.remove(); });
    $('.waiting', box)?.remove();
    if (!list.length) {
      box.insertAdjacentHTML('beforeend', String(html`<div class="tile waiting"><div class="ph">${icon('clock', 'lg')}${isHost ? t('Waiting for students to join…') : t('Waiting for the teacher to join…')}</div></div>`));
      return;
    }
    for (const p of list) {
      if (!$(`.tile[data-sid="${p.sid}"]`, box)) {
        box.insertAdjacentHTML('beforeend', String(html`<div class="tile" data-sid="${p.sid}"><video autoplay playsinline></video><div class="ph">${avatar(p, 'lg')}<span>${p.name}</span></div><div class="name"></div><div class="flags"></div></div>`));
        attachStream(p.sid);
      }
      updateTile(p.sid);
    }
  }
  function attachStream(sid) {
    const el = $(`.tile[data-sid="${sid}"] video`, view);
    const e = pcs.get(sid);
    if (el && e && el.srcObject !== e.stream) { el.srcObject = e.stream; el.play?.().catch(() => {}); }
    updateTile(sid);
  }
  function updateTile(sid) {
    const p = peers.get(sid); const el = $(`.tile[data-sid="${sid}"]`, view);
    if (!p || !el) return;
    const hasVideo = !!pcs.get(sid)?.stream.getVideoTracks().length && (p.camOn || p.screen);
    el.querySelector('.ph').classList.toggle('hidden', hasVideo);
    el.querySelector('video').classList.toggle('hidden', !hasVideo);
    el.classList.toggle('hand', !!p.hand);
    el.classList.toggle('screen', !!p.screen);
    el.querySelector('.name').innerHTML = String(html`${p.micOn ? '' : icon('micOff', 'sm')} ${p.name}${p.isHost ? ` · ${t('Teacher')}` : ''}`);
    el.querySelector('.flags').innerHTML = String(html`${p.hand ? html`<span>${icon('hand', 'e')}</span>` : ''}${isHost && p.role === 'student' ? html`
      ${p.visible === false ? html`<span class="warn">${t('Away')}</span>` : ''}
      ${!p.camOn ? html`<span class="warn">${icon('camera', 'e')} ${t('Off')}</span>` : p.face === true ? html`<span class="ok">${icon('smile', 'e')} ${t('Face')}</span>` : p.face === false ? html`<span class="warn">${t('No face')}</span>` : ''}` : ''}`);
  }
  function renderPeople() {
    const box = $('#panelPeople', view); if (!box) return;
    const list = [...peers.values()].sort((a, b) => (b.isHost - a.isHost) || a.name.localeCompare(b.name));
    $('#pc', view).textContent = list.length;
    box.innerHTML = String(html`<div class="list">${list.map((p) => html`<div class="list-item">${avatar(p, 'sm')}<div class="grow"><div class="small bold">${p.name}${p.self ? ` (${t('you')})` : ''}</div><div class="tiny muted">${p.isHost ? t('Teacher') : roleName(p.role)}</div></div>
      <span title="${t('Mic')}">${icon(p.self ? (micOn ? 'mic' : 'micOff') : p.micOn ? 'mic' : 'micOff', 'sm')}</span>
      <span title="${t('Camera')}">${icon(p.self ? (camOn() ? 'video' : 'videoOff') : p.camOn ? 'video' : 'videoOff', 'sm')}</span>
      ${p.hand ? html`${icon('hand', 'e')}` : ''}${isHost && p.role === 'student' ? (p.face === true ? html`${icon('smile', 'e')}` : p.face === false ? html`${icon('alert', 'e')}` : '') : ''}</div>`)}</div>`);
  }

  async function onEnded() {
    joined = false;
    cleanup();
    if (canEnd || me.role !== 'student') {
      view.innerHTML = String(html`<div class="card empty"><div class="big">${icon('flag', 'e')}</div><h2>${t('Class ended')}</h2><p>${t('Attendance has been calculated and saved in the register.')}</p>
        <div class="row" style="justify-content:center">${['principal', 'manager', 'teacher'].includes(me.role) ? html`<button class="btn primary" id="rep">${icon('grades')} ${t('View attendance report')}</button>` : ''}<a class="btn" href="#/classes">${t('Back to classes')}</a></div></div>`);
      $('#rep', view)?.addEventListener('click', () => showClassReport(classId));
    } else {
      const c = (await api('/classes').catch(() => [])).find((x) => x.id === classId);
      const r = c?.myResult;
      view.innerHTML = String(html`<div class="card empty"><div class="big">${icon('flag', 'e')}</div><h2>${t('Class ended')}</h2>
        <p>${t('Your attendance')}: <b>${{ P: html`${icon('checkCircle', 'e')} ${t('Present')}`, L: html`${icon('clock', 'e')} ${t('Late')}`, A: html`${icon('xCircle', 'e')} ${t('Absent')}` }[r] || '—'}</b></p><a class="btn primary" href="#/classes">${t('Back to classes')}</a></div>`);
    }
  }
}
