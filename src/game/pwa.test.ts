import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const publicDir = new URL('../../public/', import.meta.url);
const scope = 'https://example.test/Subterraneum-v0.1/';

test('manifest is relative to deployment folder and icon sizes match the real PNGs', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', publicDir), 'utf8'));
  assert.equal(new URL(manifest.start_url, scope).href, scope);
  assert.equal(new URL(manifest.scope, scope).href, scope);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.ok(!manifest.display_override?.includes('fullscreen'));
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(icon.src, publicDir));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(icon.sizes, `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`);
  }
});

test('worker leaves editor, linked launch, writes, source assets and other sites alone', async () => {
  const listeners = new Map<string, (event: any) => void>();
  let offline = false;
  const online = new Response('online game');
  runInNewContext(readFileSync(new URL('sw.js', publicDir), 'utf8'), {
    self: { registration: { scope }, addEventListener: (type: string, handler: (event: any) => void) => listeners.set(type, handler) },
    URL, Response, caches: { keys: async () => [] },
    fetch: async () => { if (offline) throw new Error('offline'); return online; }
  });
  const navigate = (url: string, method = 'GET', mode = 'navigate') => {
    let answer: Promise<Response> | undefined;
    listeners.get('fetch')!({ request: { url, method, mode }, respondWith: (response: Promise<Response>) => { answer = response; } });
    return answer;
  };
  assert.equal(await navigate(scope), online);
  assert.equal(await navigate(scope + 'index.html'), online);
  assert.equal(navigate(scope + '?expedition=abc'), undefined);
  assert.equal(navigate(scope + 'editor.html'), undefined);
  assert.equal(navigate(scope + 'src/assets/scene.glb', 'GET', 'cors'), undefined);
  assert.equal(navigate(scope + '__editor/save-cave-rooms', 'POST'), undefined);
  assert.equal(navigate('https://other.example/'), undefined);
  offline = true;
  const fallback = await navigate(scope);
  assert.equal(fallback?.status, 503);
  assert.match(await fallback!.text(), /nedostupné/);
});
