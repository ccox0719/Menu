// Offline support: the page is network-first; built assets are cache-first.
// Every time the page is fetched, the exact files it references are cached and
// files from older builds are removed, so the app always opens offline after
// one online visit, including right after an update.
const CACHE = 'family-table-shell-v2';
const STATIC = ['/icon.svg', '/manifest.webmanifest', '/apple-touch-icon.png'];

const assetsIn = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);

async function cachePage(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const assets = assetsIn(html);
  await cache.put('/', response);
  await Promise.all(assets.map((url) => cache.match(url, { ignoreVary: true }).then((hit) => hit || cache.add(url))));
  // Drop assets from previous builds.
  const keep = new Set(assets);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/assets/') && !keep.has(path)) await cache.delete(request);
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(STATIC))
      .then(() => fetch('/', { cache: 'no-cache' }))
      .then((r) => r.ok && cachePage(r)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          if (r.ok) e.waitUntil(cachePage(r.clone()));
          return r;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }
  e.respondWith(
    // ignoreVary: module scripts send an Origin header, so a `Vary: Origin`
    // response cached during install would otherwise never match offline.
    caches.match(e.request, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(e.request).then((r) => {
          if (r.ok) {
            const copy = r.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return r;
        }),
    ),
  );
});
