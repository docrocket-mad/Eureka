// Web (PWA) only — the store builds bundle every file and never register this.
const CACHE_NAME = 'eureka-v3';
const ASSETS = [
  '/',
  '/data.js',
  '/icons.js',
  '/privacy.html',
  '/manifest.json',
  '/fonts/nunito-latin.woff2',
  '/fonts/fredoka-one-latin.woff2',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/images/dr-rocket.png',
  '/images/eureka-mark.svg',
];

// Install — cache the core game. The music track is several MB, so it is
// cached the first time it actually plays instead of blocking install.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// [ticket-644] Push notifications
self.addEventListener('push', e => {
  let data = { title: 'Eureka', body: 'Dr. Rocket has news for you.', url: '/' };
  try { if (e.data) data = Object.assign(data, e.data.json()); } catch (_) {}
  e.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-192x192.png',
    data: { url: data.url || '/' },
    tag: 'eureka-reengage',
    renotify: true
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(clients => {
    for (const c of clients) {
      if (c.url.includes(self.location.origin)) { c.focus(); if (c.navigate) c.navigate(url); return; }
    }
    return self.clients.openWindow(url);
  }));
});

// Fetch — network first, fall back to cache
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Only same-origin GETs; API calls need the live server, and ranged media
  // requests (the music) can't be answered from a cached full response.
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || e.request.headers.has('range')) return;

  e.respondWith(
    fetch(e.request)
      .then(resp => {
        if (resp.ok && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        }
        return resp;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || Response.error()))
  );
});
