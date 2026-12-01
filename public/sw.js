/* XSplitter service worker.
 * Strategy: network-first for pages (HTML) and API so clients always get the
 * latest UI; cache-first only for static assets (images, fonts, manifest).
 * Navigations fall back to /offline when the network is down. */
const CACHE = 'xsplitter-v3';
const ASSETS = [
  '/', '/offline', '/login', '/groups', '/create-group',
  '/manifest.json', '/logo.png', '/logo-192.png', '/logo-512.png', '/logo.svg',
  '/favicon.ico', '/apple-touch-icon.png', '/og-image.png', '/sample-splitwise.csv',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;

  // API: network-first, fall back to cache when offline
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request).then((hit) => hit || Response.error()))
    );
    return;
  }

  // Pages (HTML navigations): network-first so new UI ships immediately
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    e.respondWith(
      fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      }).catch(() =>
        caches.match(e.request).then((hit) => hit || caches.match('/offline') || Response.error())
      )
    );
    return;
  }

  // Static assets: cache-first, then network (and cache the result)
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && (url.pathname.startsWith('/_next/static/') || /\.(png|svg|ico|woff2?|webmanifest|json)$/.test(url.pathname))) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => Response.error()))
  );
});
