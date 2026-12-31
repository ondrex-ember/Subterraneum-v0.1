/** Build side of offline play: which files of dist/ belong to one version of the game. */

const ROOTS = ['index.html', 'manifest.webmanifest'];
const TEXT = /\.(js|css|html|webmanifest)$/;
const NEVER = /^(src\/|editor\.html$|sw\.js$|offline-files\.json$)/;

/**
 * Everything reachable by file name from the game page and the manifest.
 * The editor, the unbundled source copy and pictures nothing asks for stay out.
 */
export function offlineFiles(all: string[], read: (file: string) => string): string[] {
  const candidates = all.filter((file) => !NEVER.test(file));
  const found = new Set(ROOTS.filter((root) => candidates.includes(root)));
  const queue = [...found];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (!TEXT.test(file)) continue;
    const text = read(file);
    for (const next of candidates) {
      if (found.has(next) || !text.includes(next.slice(next.lastIndexOf('/') + 1))) continue;
      found.add(next);
      queue.push(next);
    }
  }
  return [...found].sort();
}
