/** One download at a time, shared by the start of the app and the panel on the title screen. */
import { downloadOffline, offlineManifest, syncOffline, type OfflineEnv, type OfflineStatus } from './offline';

export interface OfflineView {
  status: OfflineStatus | 'unknown' | 'loading' | 'error';
  done: number;
  total: number;
}

let view: OfflineView = { status: 'unknown', done: 0, total: 0 };
const listeners = new Set<() => void>();
const set = (next: Partial<OfflineView>) => { view = { ...view, ...next }; listeners.forEach((listener) => listener()); };

export const offlineView = () => view;
export const subscribeOffline = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Only the built, top-level game over https (or localhost) can keep a copy. */
function environment(): OfflineEnv | null {
  if (!import.meta.env?.PROD || typeof window === 'undefined' || window.top !== window.self) return null;
  if (!('serviceWorker' in navigator) || !('caches' in window) || !crypto.subtle) return null;
  return { base: new URL(import.meta.env.BASE_URL, document.baseURI), caches: window.caches, fetch: window.fetch.bind(window) };
}

const progress = (done: number, total: number) => set({ status: 'loading', done, total });

/** A worker waiting behind the old one takes over now, so the copy works without restarting the app. */
function activateWorker() {
  void navigator.serviceWorker.ready.then((registration) => registration.waiting?.postMessage('subterra-activate'));
}

let running: Promise<void> | null = null;
function run(work: (env: OfflineEnv) => Promise<OfflineStatus>): Promise<void> {
  const env = environment();
  if (!env) return Promise.resolve();
  running ??= work(env)
    .then((status) => { set({ status }); if (status === 'ready') activateWorker(); })
    .catch((error) => { console.warn('Subterraneum offline:', error); set({ status: 'error' }); })
    .finally(() => { running = null; });
  return running;
}

/** At start: a new version on the server replaces the stored copy (unless the device asks to save data). */
export const refreshOffline = () => run(async (env) => {
  const saveData = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  const status = await syncOffline(env, !saveData, progress);
  if (status === 'none') {
    const manifest = await offlineManifest(env).catch(() => null);
    if (manifest) set({ total: manifest.files.reduce((sum, file) => sum + file.s, 0) });
  }
  return status;
});

/** The button. */
export const storeOffline = () => run(async (env) => {
  void navigator.storage?.persist?.();
  set({ status: 'loading', done: 0 });
  await downloadOffline(env, progress);
  return 'ready';
});
