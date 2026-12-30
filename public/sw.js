/*
 * Installable online-first PWA. No game state, linked Scriptorium URL, editor
 * write or giant 3D asset is cached. Offline play is a separate, versioned-asset
 * project; never serve a stale JS engine against a newer save.
 */
self.addEventListener('install', () => {
  // Do not skipWaiting: future SW revisions should not replace a running game.
});
self.addEventListener('activate', () => {
  // Do not force clients.claim: the running session remains undisturbed.
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  const index = new URL('index.html', scope);
  if (url.origin !== scope.origin || url.search || (url.pathname !== scope.pathname && url.pathname !== index.pathname)) return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Subterraneum – offline</title><style>body{background:#120e0b;color:#e8dcc4;font:1rem/1.6 Georgia,serif;padding:2rem;max-width:35rem;margin:auto}button{background:#302418;color:#e8dcc4;border:1px solid #c5a059;border-radius:4px;padding:.7rem 1rem;font:inherit}</style><h1>Podzemí je zatím nedostupné</h1><p>Pro načtení 3D hry je v této verzi potřeba připojení. Tvoje uložené hry jsme nijak neměnili.</p><button onclick="location.reload()">Zkusit znovu</button></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
