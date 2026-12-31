/*
 * Installable PWA with offline play on request. The page stores the whole game
 * as one version (src/game/offline.ts); this worker only reads it. Online the
 * game page always comes from the server, so a stale JS engine never opens a
 * newer save. No game state, linked Scriptorium URL or editor write is touched.
 */
const scopeUrl = () => new URL(self.registration.scope);
const HASHED = /^assets\/[^/]+-[A-Za-z0-9_-]{8}\.\w+$/; // same rule as HASHED in src/game/offline.ts

const stored = async (url) => {
  const prefix = `subterra-offline:${scopeUrl().pathname}:`;
  for (const name of await caches.keys()) {
    if (!name.startsWith(prefix)) continue;
    const hit = await (await caches.open(name)).match(url, { ignoreVary: true });
    if (hit) return hit;
  }
};

const unavailable = () => new Response(
  '<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Subterraneum – offline</title><style>body{background:#120e0b;color:#e8dcc4;font:1rem/1.6 Georgia,serif;padding:2rem;max-width:35rem;margin:auto}button{background:#302418;color:#e8dcc4;border:1px solid #c5a059;border-radius:4px;padding:.7rem 1rem;font:inherit}</style><h1>Podzemí je zatím nedostupné</h1><p>V zařízení není stažená aktuální verze hry. Připoj se a na úvodní obrazovce zvol stažení pro hraní offline. Tvoje uložené hry jsme nijak neměnili.</p><button onclick="location.reload()">Zkusit znovu</button></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
);

self.addEventListener('install', () => {
  // Do not skipWaiting here: a new worker takes over only when the page asks.
});
self.addEventListener('message', (event) => {
  if (event.data === 'subterra-activate') self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  // The first download must work offline without restarting the app.
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const scope = scopeUrl();
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);

  if (request.mode === 'navigate') {
    if (url.search || (path !== '' && path !== 'index.html')) return;
    event.respondWith(fetch(request).catch(async () => (await stored(new URL('index.html', scope).href)) || unavailable()));
  } else if (HASHED.test(path)) {
    event.respondWith(stored(url.href).then((hit) => hit || fetch(request)));
  } else if (path === 'manifest.webmanifest' || path.startsWith('pwa/') || path.startsWith('assets/')) {
    event.respondWith(fetch(request).catch(async () => (await stored(url.href)) || Response.error()));
  }
});
