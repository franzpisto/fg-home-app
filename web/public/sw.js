// Service worker scritto a mano. L'elenco SHELL e la VERSION vengono riscritti da vite.config.js in fase di build.
const VERSION = '__VERSION__';
const CACHE = 'fg-home-' + VERSION;
const SHELL = /*PRECACHE*/['/']/*END*/;

// risposta presa dalla cache perche' il server non risponde: la si marca, cosi' l'app mostra che i dati sono fermi
const markCached = (r) => { const h = new Headers(r.headers); h.set('x-fg-cache', '1'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fg-home-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname === '/api/stream' || url.pathname.startsWith('/api/push/')) return; // SSE e push: mai dalla cache

  if (url.pathname.startsWith('/api/')) { // network-first, ultimo dato noto se offline
    e.respondWith(withTimeout(fetch(req), 6000).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req).then((r) => r ? markCached(r) : new Response('{"error":"offline"}', { status: 503, headers: { 'Content-Type': 'application/json' } }))));
    return;
  }

  if (req.mode === 'navigate') { // shell dalla cache subito (la nuova versione arriva con il nuovo service worker)
    e.respondWith(caches.match('/').then((r) => r || fetch(req)));
    return;
  }

  if (SHELL.includes(url.pathname)) { // asset precaricati (nomi con hash): cache first
    e.respondWith(caches.match(req).then((r) => r || fetch(req)));
  }
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'F&G Home', {
    body: d.body || '',
    tag: d.tag || undefined,
    data: { url: d.url || '/' },
    icon: '/icons/fg-icon-192.png',
    badge: '/icons/badge-96.png',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
    for (const c of list) {
      if (new URL(c.url).origin === location.origin) {
        await c.focus();
        if ('navigate' in c) { try { await c.navigate(url); } catch { /* ignora */ } }
        return;
      }
    }
    return self.clients.openWindow(url);
  }));
});

// iscrizione push scaduta/rinnovata dal browser: si rinnova e si riregistra sul server, senza intervento
self.addEventListener('pushsubscriptionchange', (e) => {
  const b64 = (s) => { const r = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  e.waitUntil((async () => {
    const { key } = await (await fetch('/api/push/key')).json();
    const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    await post('/api/push/subscribe', sub.toJSON());
    if (e.oldSubscription) await post('/api/push/unsubscribe', { endpoint: e.oldSubscription.endpoint });
  })().catch(() => {}));
});
