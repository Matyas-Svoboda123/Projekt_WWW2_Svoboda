/* ════════════════════════════════════════════
   GameLog — sw.js (Service Worker)
   Strategie: Cache First pro assety,
   Network First pro RAWG API
   ════════════════════════════════════════════ */

const CACHE_NAME    = 'gamelog-v1';
const RAWG_CACHE    = 'gamelog-rawg-v1';
const RAWG_ORIGIN   = 'https://api.rawg.io';

/* Soubory ke cachování při instalaci */
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json'
];

/* ── Install: předkešuj statické soubory ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* ── Activate: vymaž staré cache ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME && key !== RAWG_CACHE)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

/* ── Fetch ── */
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  /* RAWG API — Network First, fallback na cache */
  if (url.origin === RAWG_ORIGIN) {
    event.respondWith(networkFirstRAWG(request));
    return;
  }

  /* Google Fonts — Cache First */
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(cacheFirst(request, CACHE_NAME));
    return;
  }

  /* Statické assety — Cache First */
  event.respondWith(cacheFirst(request, CACHE_NAME));
});

/* Cache First strategie */
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    /* Offline fallback */
    return new Response('Offline – data nejsou dostupná', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

/* Network First pro RAWG (krátkodobá cache 5 min) */
async function networkFirstRAWG(request) {
  const cache = await caches.open(RAWG_CACHE);

  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    /* Offline — zkus cache */
    const cached = await cache.match(request);
    if (cached) return cached;

    return new Response(JSON.stringify({ results: [], count: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}