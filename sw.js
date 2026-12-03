const STATIC_CACHE = 'geonotes-static-v1';
const API_CACHE = 'geonotes-api-v1';

// Core files needed for the app to load and work offline
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// Install: pre-cache the application shell and static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

// Activate: remove old cache versions when the service worker updates
self.addEventListener('activate', (event) => {
  const allowedCaches = [STATIC_CACHE, API_CACHE];
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !allowedCaches.includes(key))
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Strategy 1: Cache First (used for icons and manifest that rarely change)
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

// Strategy 2: Stale-While-Revalidate (used for HTML, CSS, and JS app shell)
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  // Fallback to the cached entry page for navigation requests while offline
  if (request.mode === 'navigate') {
    return cache.match('./index.html');
  }

  return new Response('Offline', { status: 503, statusText: 'Offline' });
}

// Strategy 3: Network First with Cache Fallback (used for geocoding API calls)
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      return cached;
    }
    return new Response(JSON.stringify({ error: 'Offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// Route each fetch request to the appropriate caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // External reverse-geocoding API -> Network First
  if (url.hostname === 'nominatim.openstreetmap.org') {
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }

  // Only cache same-origin files
  if (url.origin !== self.location.origin) return;

  // Icons and manifest -> Cache First
  if (url.pathname.includes('/icons/') || url.pathname.endsWith('manifest.json')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // App shell (HTML, CSS, JS) -> Stale-While-Revalidate
  event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
});
