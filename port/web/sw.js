// Offline cache for the page's own code (P8.7c). build-page.mjs writes VERSION and FILES when it copies this file to
// dist/sw.js. Only the files in that list are ever cached or answered here. The user's game files are not among them:
// the pages read those from a file input and keep them in IndexedDB (fileShelf.ts).
const VERSION = 'dev';
const FILES = [];

const CACHE = `ballerburg-code-${VERSION}`;
const wanted = new Set(FILES.map((file) => new URL(file, self.location.href).pathname));
const top = new URL('./', self.location.href).pathname;

self.addEventListener('install', (event) => {
  // All or nothing, and past the HTTP cache: the cached set always comes from one build.
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('ballerburg-code-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// The network first, so that a new build shows up at once; the cache when the server or the network is away.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === top) {
    // The relay sends the bare address to the network lobby, which is of no use without the relay.
    event.respondWith(fetch(event.request).catch(() => Response.redirect(`${top}web/menu.html`)));
  } else if (wanted.has(url.pathname)) {
    event.respondWith(fetch(event.request).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(url.pathname)) ?? Response.error();
    }));
  }
});
