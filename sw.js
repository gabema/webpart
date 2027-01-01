// Cache-first, so the page opens with no network after one online visit.
// Bump VERSION whenever any file changes.
const VERSION = 'pairing-7';
const FILES = ['./', 'index.html', 'app.js', 'codec.js', 'vendor/jsQR.js', 'vendor/qrcode.js'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('pairing-') && key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).searchParams.has('probe')) return;
  event.respondWith((async () =>
    (await caches.match(event.request, { ignoreSearch: true })) ?? fetch(event.request))());
});
