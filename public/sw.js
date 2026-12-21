// Minimal app-shell service worker. Scope is deliberately narrow: cache
// static assets and already-visited pages for offline reloads, and fall
// back to /offline for a navigation that was never cached. It does NOT
// intercept API/data requests, mutations, or Server Actions — those need a
// live server. The one exception to "no offline writes" is POS order
// creation, which has its own separate offline path (IndexedDB queue, see
// src/features/pos/offline/order-queue.ts) that this service worker isn't
// involved in.

// One cache per app version (see next.config.ts / service-worker-registration):
// a new version installs a new worker whose activate step deletes every
// older cache, so stale pages / JS / CSS from a previous release are never
// served again.
const CACHE_VERSION = new URL(self.location.href).searchParams.get('v') || 'v1';
const CACHE_NAME = `hrms-shell-${CACHE_VERSION}`;
const PRECACHE_URLS = ['/offline', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/_next/image') ||
    /\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // never intercept mutations

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // same-origin only

  // Never touch API routes or Server Actions — always go live.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(
          () =>
            caches.match(request).then((cached) => cached) ||
            caches.match('/offline').then((cached) => cached),
        ),
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});
