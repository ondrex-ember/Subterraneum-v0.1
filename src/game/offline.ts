/**
 * Page side of offline play: the whole game stored as one version.
 *
 * index.html is written last, so its presence means the copy is complete.
 * When the server has a newer version, the index of the old copy is removed
 * first: an old engine must never open a newer save.
 */

export interface OfflineManifest { version: string; index: string; files: { u: string; s: number }[] }
export interface OfflineEnv { base: URL; caches: CacheStorage; fetch: typeof fetch }
export type OfflineStatus = 'none' | 'ready' | 'partial';
export type OfflineProgress = (done: number, total: number) => void;

/** Vite names with a content hash: the same name is always the same file. public/sw.js has the same rule. */
export const HASHED = /^assets\/[^/]+-[A-Za-z0-9_-]{8}\.\w+$/;
export const offlinePrefix = (base: URL) => `subterra-offline:${base.pathname}:`;

export async function offlineManifest(env: OfflineEnv): Promise<OfflineManifest> {
  const response = await env.fetch(new URL('offline-files.json', env.base).href, { cache: 'no-store' });
  if (!response.ok) throw new Error(`offline-files.json ${response.status}`);
  return response.json();
}

const copies = async (env: OfflineEnv) =>
  (await env.caches.keys()).filter((name) => name.startsWith(offlinePrefix(env.base)));

async function complete(env: OfflineEnv, name: string): Promise<boolean> {
  return !!(await (await env.caches.open(name)).match(new URL('index.html', env.base).href, { ignoreVary: true }));
}

const sha256 = async (data: ArrayBuffer) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function downloadOffline(env: OfflineEnv, onProgress: OfflineProgress = () => {}): Promise<void> {
  const manifest = await offlineManifest(env);
  const name = offlinePrefix(env.base) + manifest.version;
  const older = (await copies(env)).filter((other) => other !== name);
  const cache = await env.caches.open(name);
  const total = manifest.files.reduce((sum, file) => sum + file.s, 0);
  let done = 0;
  onProgress(done, total);

  const store = async ({ u, s }: { u: string; s: number }) => {
    const url = new URL(u, env.base).href;
    if (!(await cache.match(url, { ignoreVary: true }))) {
      let kept: Response | undefined;
      if (HASHED.test(u)) {
        for (const other of older) kept ??= await (await env.caches.open(other)).match(url, { ignoreVary: true });
      }
      const response = kept ?? await env.fetch(url, HASHED.test(u) ? undefined : { cache: 'no-cache' });
      if (!response.ok) throw new Error(`${u} ${response.status}`);
      await cache.put(url, response);
    }
    onProgress(done += s, total);
  };
  const queue = manifest.files.filter((file) => file.u !== 'index.html');
  let failed = false;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let file = queue.shift(); file && !failed; file = queue.shift()) {
      try { await store(file); } catch (error) { failed = true; throw error; }
    }
  }));

  const url = new URL('index.html', env.base).href;
  const index = await env.fetch(url, { cache: 'no-store' });
  if (!index.ok || await sha256(await index.clone().arrayBuffer()) !== manifest.index) {
    throw new Error('The game changed during the download');
  }
  await cache.put(url, index);
  onProgress(total, total);
  for (const other of older) await env.caches.delete(other);
}

/**
 * Keeps an existing copy in step with the server. Does nothing for a player who
 * never asked for one. Without a network the copy stays as it is.
 */
export async function syncOffline(env: OfflineEnv, mayDownload: boolean, onProgress?: OfflineProgress): Promise<OfflineStatus> {
  const names = await copies(env);
  if (!names.length) return 'none';
  let manifest: OfflineManifest;
  try { manifest = await offlineManifest(env); }
  catch {
    for (const name of names) if (await complete(env, name)) return 'ready';
    return 'partial';
  }
  const current = offlinePrefix(env.base) + manifest.version;
  const older = names.filter((name) => name !== current);
  if (names.includes(current) && await complete(env, current)) {
    for (const name of older) await env.caches.delete(name);
    return 'ready';
  }
  for (const name of older) await (await env.caches.open(name)).delete(new URL('index.html', env.base).href, { ignoreVary: true });
  if (!mayDownload) return 'partial';
  await downloadOffline(env, onProgress);
  return 'ready';
}
