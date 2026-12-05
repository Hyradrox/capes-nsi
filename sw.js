/* Service worker : application et contenus disponibles hors ligne.
 * - fichiers de l'application : mis en cache à l'installation (liste générée par tools/prepare.py) ;
 * - Pyodide (cdn.jsdelivr.net) : mis en cache au premier exercice, puis servi depuis le cache.
 * Les données de progression ne passent jamais par ici (IndexedDB).
 */
/* global importScripts */
importScripts('./sw-manifest.js');

const { version, files } = self.__PRECACHE;
const APP_CACHE = `capes-nsi-app-${version}`;
const PYODIDE_CACHE = 'capes-nsi-pyodide';
const INDEX_URL = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE).then((cache) => cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('capes-nsi-app-') && key !== APP_CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function cacheFirst(cacheName, request) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(
        caches.match(INDEX_URL, { cacheName: APP_CACHE }).then((hit) => hit || fetch(request)),
      );
      return;
    }
    event.respondWith(
      caches.match(request, { cacheName: APP_CACHE, ignoreSearch: true }).then((hit) => hit || fetch(request)),
    );
    return;
  }

  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/pyodide/')) {
    event.respondWith(cacheFirst(PYODIDE_CACHE, request));
  }
});
