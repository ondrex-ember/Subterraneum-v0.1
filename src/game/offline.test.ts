import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { HASHED, downloadOffline, offlinePrefix, syncOffline, type OfflineEnv } from './offline';
import { offlineFiles } from './offlineFiles';

const scope = 'https://example.test/Subterraneum-v0.1/';
const base = new URL(scope);

/** Just enough of CacheStorage, with bodies kept as text. */
function fakeCaches() {
  const all = new Map<string, Map<string, string>>();
  const open = (name: string) => {
    if (!all.has(name)) all.set(name, new Map());
    const entries = all.get(name)!;
    return {
      match: async (url: string) => (entries.has(url) ? new Response(entries.get(url)) : undefined),
      put: async (url: string, response: Response) => { entries.set(url, await response.text()); },
      delete: async (url: string) => entries.delete(url),
    };
  };
  const storage = { open: async (name: string) => open(name), keys: async () => [...all.keys()], delete: async (name: string) => all.delete(name) };
  return { all, storage: storage as unknown as CacheStorage };
}

/** A server with one build of the game; `site.files` and `site.down` can change between steps. */
function server(version: string, files: Record<string, string>) {
  const site = { version, files, down: false, asked: [] as string[] };
  const fetch = (async (url: string) => {
    if (site.down) throw new TypeError('offline');
    const path = url.slice(scope.length);
    site.asked.push(path);
    if (path === 'offline-files.json') {
      return Response.json({
        version: site.version,
        index: createHash('sha256').update(site.files['index.html']).digest('hex'),
        files: Object.entries(site.files).map(([u, text]) => ({ u, s: text.length })),
      });
    }
    return path in site.files ? new Response(site.files[path]) : new Response('', { status: 404 });
  }) as typeof globalThis.fetch;
  return { site, fetch };
}

const first = { 'index.html': 'page 1', 'assets/main-AAAAAAAA.js': 'engine 1', 'assets/crypt-BBBBBBBB.glb': 'model' };
const second = { 'index.html': 'page 2', 'assets/main-CCCCCCCC.js': 'engine 2', 'assets/crypt-BBBBBBBB.glb': 'model' };
const index = scope + 'index.html';

test('one download stores every file and reports the whole size', async () => {
  const { all, storage } = fakeCaches();
  const { fetch } = server('v1', { ...first });
  let last: number[] = [];
  await downloadOffline({ base, caches: storage, fetch }, (done, total) => { last = [done, total]; });
  const stored = all.get(offlinePrefix(base) + 'v1')!;
  assert.deepEqual([...stored.keys()].sort(), Object.keys(first).map((u) => scope + u).sort());
  assert.equal(last[0], last[1]);
});

test('a broken download never leaves an index, so it cannot pass for a copy', async () => {
  const { all, storage } = fakeCaches();
  const { site, fetch } = server('v1', { ...first });
  const failing = (async (url: string) => (url.endsWith('.glb') ? new Response('', { status: 500 }) : fetch(url))) as typeof globalThis.fetch;
  await assert.rejects(downloadOffline({ base, caches: storage, fetch: failing }));
  assert.equal(all.get(offlinePrefix(base) + 'v1')!.has(index), false);
  assert.equal(await syncOffline({ base, caches: storage, fetch }, false), 'partial');
  site.down = true;
  assert.equal(await syncOffline({ base, caches: storage, fetch }, false), 'partial');
});

test('nobody who did not ask gets a download', async () => {
  const { all, storage } = fakeCaches();
  const { site, fetch } = server('v1', { ...first });
  assert.equal(await syncOffline({ base, caches: storage, fetch }, true), 'none');
  assert.equal(all.size, 0);
  assert.deepEqual(site.asked, []);
});

test('a newer version on the server replaces the copy and reuses unchanged hashed files', async () => {
  const { all, storage } = fakeCaches();
  const { site, fetch } = server('v1', { ...first });
  const env: OfflineEnv = { base, caches: storage, fetch };
  await downloadOffline(env);

  // the data saver: the old engine is withdrawn at once, even without the new one
  site.version = 'v2'; site.files = { ...second };
  assert.equal(await syncOffline(env, false), 'partial');
  assert.equal(all.get(offlinePrefix(base) + 'v1')!.has(index), false);

  site.asked.length = 0;
  assert.equal(await syncOffline(env, true), 'ready');
  assert.deepEqual([...all.keys()], [offlinePrefix(base) + 'v2']);
  assert.equal(all.get(offlinePrefix(base) + 'v2')!.get(index), 'page 2');
  assert.ok(!site.asked.includes('assets/crypt-BBBBBBBB.glb'));

  site.down = true;
  assert.equal(await syncOffline(env, true), 'ready');
});

test('a copy of another edition on the same site is left alone', async () => {
  const { all, storage } = fakeCaches();
  const other = offlinePrefix(new URL('verejna/', base)) + 'x';
  all.set(other, new Map([[scope + 'verejna/index.html', 'public']]));
  const { fetch } = server('v1', { ...first });
  await downloadOffline({ base, caches: storage, fetch });
  assert.ok(all.has(other));
});

test('the worker serves the stored game without a network', async () => {
  const { storage } = fakeCaches();
  const { site, fetch } = server('v1', { ...first });
  await downloadOffline({ base, caches: storage, fetch });
  const listeners = new Map<string, (event: any) => void>();
  runInNewContext(readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8'), {
    self: { registration: { scope }, addEventListener: (type: string, handler: (event: any) => void) => listeners.set(type, handler) },
    URL, Response, caches: storage, fetch: (request: { url: string }) => fetch(request.url),
  });
  const get = async (path: string, mode = 'cors') => {
    let answer: Promise<Response> | undefined;
    listeners.get('fetch')!({ request: { url: scope + path, method: 'GET', mode }, respondWith: (r: Promise<Response>) => { answer = r; } });
    return (await answer!).text();
  };
  site.down = true;
  assert.equal(await get('', 'navigate'), 'page 1');
  assert.equal(await get('assets/main-AAAAAAAA.js'), 'engine 1');
  assert.equal(await get('assets/crypt-BBBBBBBB.glb'), 'model');
});

test('the file list follows names from the page and drops editor, source copy and unused pictures', () => {
  const texts: Record<string, string> = {
    'index.html': 'assets/main-AAAAAAAA.js manifest.webmanifest',
    'manifest.webmanifest': './pwa/icon-192.png',
    'assets/main-AAAAAAAA.js': 'new URL("crypt-BBBBBBBB.glb") "sw.js" "editor.html"',
  };
  const all = [...Object.keys(texts), 'assets/crypt-BBBBBBBB.glb', 'pwa/icon-192.png', 'editor.html', 'sw.js', 'src/assets/big.glb', 'assets/aistudio/unused.png'];
  assert.deepEqual(offlineFiles(all, (file) => texts[file]), ['assets/crypt-BBBBBBBB.glb', 'assets/main-AAAAAAAA.js', 'index.html', 'manifest.webmanifest', 'pwa/icon-192.png']);
});

test('the worker and the page agree on which names carry a content hash', () => {
  assert.ok(readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8').includes(`const HASHED = ${HASHED};`));
  assert.ok(!HASHED.test('assets/aistudio/icon-512__3__f9df9db8.png'));
});

test('the game page asks no other site for fonts', () => {
  assert.ok(!readFileSync(new URL('../../index.html', import.meta.url), 'utf8').includes('fonts.g'));
});
