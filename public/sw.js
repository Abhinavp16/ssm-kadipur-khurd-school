// Service worker: offline app shell, cached API reads, saved NCERT chapters, and push notifications.
const VERSION = 'ssm-shell-v6';
const FONT_CACHE = 'ssm-fonts';
const API_CACHE = 'ssm-api';
const BOOK_CACHE = 'ssm-books';
const SHELL = [
  '/', '/index.html', '/app', '/app.html', '/manifest.webmanifest',
  '/css/app.css', '/css/site.css',
  '/js/app.js', '/js/core.js', '/js/i18n.js', '/js/theme-init.js', '/js/push.js', '/js/presence.js', '/js/site.js',
  '/js/pages/dashboard.js', '/js/pages/classes.js', '/js/pages/live.js', '/js/pages/chat.js', '/js/pages/homework.js',
  '/js/pages/grades.js', '/js/pages/attendance.js', '/js/pages/notices.js', '/js/pages/library.js', '/js/pages/reader.js',
  '/js/pages/analytics.js', '/js/pages/people.js', '/js/pages/settings.js',
  '/socket.io/socket.io.js',
  '/assets/logo.webp', '/assets/logo-round.png', '/assets/icon-192.png', '/assets/icon-512.png', '/assets/icon-180.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => ![VERSION, API_CACHE, BOOK_CACHE, FONT_CACHE].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const offlineJson = () => new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'Content-Type': 'application/json' } });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Cabinet Grotesk from Fontshare: cache-first so the font also works offline.
  if (url.hostname.endsWith('fontshare.com') && req.method === 'GET') {
    e.respondWith(caches.open(FONT_CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/socket.io/') && url.pathname !== '/socket.io/socket.io.js') return;

  // Saved NCERT chapters: serve from the offline store first.
  if (url.pathname.startsWith('/api/books/pdf/')) {
    e.respondWith((async () => {
      const hit = await caches.match(url.pathname, { cacheName: BOOK_CACHE });
      if (hit) return req.method === 'HEAD' ? new Response(null, { status: 200, headers: hit.headers }) : hit;
      try { return await fetch(req); } catch { return offlineJson(); }
    })());
    return;
  }
  if (req.method !== 'GET') return;

  // API reads: network first, fall back to the last saved copy when offline.
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname.startsWith('/api/files/')) return;
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) { const c = await caches.open(API_CACHE); c.put(url.pathname + url.search, res.clone()); }
        return res;
      } catch {
        const hit = await caches.match(url.pathname + url.search, { cacheName: API_CACHE });
        if (!hit) return offlineJson();
        const headers = new Headers(hit.headers); headers.set('X-From-Cache', '1');
        return new Response(await hit.blob(), { status: 200, headers });
      }
    })());
    return;
  }

  // App shell & static files: network first (always fresh), cache fallback offline.
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') { const c = await caches.open(VERSION); c.put(req, res.clone()); }
      return res;
    } catch {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match(url.pathname.startsWith('/app') ? '/app.html' : '/index.html');
      return new Response('', { status: 504 });
    }
  })());
});

// ---------- push notifications ----------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Saraswati Shishu Mandir', body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Saraswati Shishu Mandir', {
    body: d.body || '', icon: '/assets/icon-192.png', badge: '/assets/icon-192.png', tag: d.tag, renotify: !!d.tag,
    requireInteraction: !!d.important, data: { url: d.url || '/app' }, vibrate: d.important ? [200, 100, 200] : undefined,
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || '/app', location.origin);
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = all.find((c) => new URL(c.url).pathname.startsWith('/app'));
    if (client) { await client.focus(); client.postMessage({ type: 'navigate', hash: target.hash || '#/dashboard' }); return; }
    await self.clients.openWindow(target.href);
  })());
});
