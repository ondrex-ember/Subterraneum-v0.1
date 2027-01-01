import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'child_process';
import {createHash} from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {readCellaLayout} from './src/game/cellaLayout';
import {offlineFiles} from './src/game/offlineFiles';

// Číslo verze na úvodní obrazovce. Poslední číslice = počet commitů nad základ, takže roste sama.
// Novou řadu (0.10, 1.0) určuje autor: přepíše RADA a ZAKLAD na tehdejší počet commitů.
const RADA = '0.9';
const ZAKLAD = 114; // commit „Revert sonus“ byl 115.

function appVersion(): string {
  try {
    const git = (...args: string[]) =>
      execFileSync('git', args, {cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim();
    // Mělký klon by ukázal nesmyslně malé číslo.
    if (git('rev-parse', '--is-shallow-repository') === 'true') return RADA;
    const build = Number(git('rev-list', '--count', 'HEAD')) - ZAKLAD;
    return build > 0 ? `${RADA}.${build}` : RADA;
  } catch {
    return RADA; // rozbalený ZIP bez gitu
  }
}

export default defineConfig(({mode}) => {
  const version = appVersion();
  return {
    define:{__APP_VERSION__: JSON.stringify(version)},
    base:'./',
    build:{
      // Keep every authored Subterraneum PNG/JPG/WebP directly inside the shipped JS/CSS,
      // with no distinct HTTP request for a sprite, model material or UI icon.
      // WAV clips are left out: as separate files they no longer hold up the first screen.
      assetsInlineLimit: (filePath) => /[\\/]subterraneum[\\/].*\.(png|jpe?g|webp|vox)$/i.test(filePath) ? true : undefined,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          // the public edition ships without the map editor
          ...(mode === 'public' ? {} : {editor: path.resolve(__dirname, 'editor.html')}),
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'subterraneum-version-in-title',
        transformIndexHtml: (html: string) => html.replace('%APP_VERSION%', version),
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Offline play: the list of files that make up this build (see docs/OFFLINE.md).
      {
        name: 'subterraneum-offline-files',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const dist = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(dist)) return;
          const all = (fs.readdirSync(dist, {recursive: true}) as string[])
            .map((file) => file.split(path.sep).join('/'))
            .filter((file) => fs.statSync(path.join(dist, file)).isFile());
          const sha = (file: string) => createHash('sha256').update(fs.readFileSync(path.join(dist, file))).digest('hex');
          const listed = offlineFiles(all, (file) => fs.readFileSync(path.join(dist, file), 'utf8'));
          const files = listed.map((u) => ({u, s: fs.statSync(path.join(dist, u)).size}));
          const stamp = createHash('sha256').update(listed.map((u) => u + sha(u)).join()).digest('hex').slice(0, 16);
          fs.writeFileSync(path.join(dist, 'offline-files.json'), JSON.stringify({version: stamp, index: sha('index.html'), files}));
        },
      },
      {
        name: 'subterraneum-map-editor-api',
        apply: 'serve',
        configureServer(server) {
          const mapsDir = path.resolve(__dirname, 'src/maps');
          const staticFloorsFile = path.join(mapsDir, 'static-floors.json');
          const caveRoomsFile = path.join(mapsDir, 'cave-rooms.json');

          const readBody = (req: NodeJS.ReadableStream): Promise<string> =>
            new Promise((resolve, reject) => {
              let data = '';
              req.on('data', (chunk) => {
                data += chunk;
                if (data.length > 5 * 1024 * 1024) reject(new Error('Payload too large'));
              });
              req.on('end', () => resolve(data));
              req.on('error', reject);
            });

          server.middlewares.use(async (req, res, next) => {
            if (!req.url || !req.url.startsWith('/__editor/')) return next();
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            try {
              if (req.method === 'GET' && req.url === '/__editor/maps') {
                const staticFloors = JSON.parse(fs.readFileSync(staticFloorsFile, 'utf8'));
                const caveRooms = JSON.parse(fs.readFileSync(caveRoomsFile, 'utf8'));
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, staticFloors, caveRooms }));
                return;
              }
              if (req.method === 'GET' && req.url === '/__editor/cella-layout') {
                const value=readCellaLayout(JSON.parse(fs.readFileSync(path.join(mapsDir,'monastery-interiors.json'),'utf8')));
                if(!value){res.statusCode=400;res.end(JSON.stringify({ok:false,error:'Neplatný interiér Celly'}));return;}
                res.end(JSON.stringify({ok:true,layout:value}));return;
              }
              if (req.method === 'POST' && req.url === '/__editor/save-cella-layout') {
                const value=readCellaLayout(JSON.parse(await readBody(req)));
                if(!value){res.statusCode=400;res.end(JSON.stringify({ok:false,error:'Neplatné rozmístění Celly'}));return;}
                fs.writeFileSync(path.join(mapsDir,'monastery-interiors.json'),JSON.stringify(value,null,2)+'\n','utf8');
                res.end(JSON.stringify({ok:true,path:'src/maps/monastery-interiors.json'}));return;
              }
              if (req.method === 'POST' && req.url === '/__editor/save-static-floors') {
                const raw = await readBody(req);
                const parsed = JSON.parse(raw);
                if (parsed?.schemaVersion !== 1 || !Array.isArray(parsed.floors)) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ ok: false, error: 'Neplatná struktura static-floors.json' }));
                  return;
                }
                fs.mkdirSync(mapsDir, { recursive: true });
                fs.writeFileSync(staticFloorsFile, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, path: 'src/maps/static-floors.json' }));
                return;
              }
              if (req.method === 'POST' && req.url === '/__editor/save-precinct-edits') {
                const parsed = JSON.parse(await readBody(req));
                if (parsed?.schemaVersion !== 1 || typeof parsed.squares !== 'object' || parsed.squares === null) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ ok: false, error: 'Neplatná struktura precinct-edits.json' }));
                  return;
                }
                fs.mkdirSync(mapsDir, { recursive: true });
                fs.writeFileSync(path.join(mapsDir, 'precinct-edits.json'), JSON.stringify(parsed, null, 2) + '\n', 'utf8');
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, path: 'src/maps/precinct-edits.json' }));
                return;
              }
              if (req.method === 'POST' && req.url === '/__editor/save-cave-rooms') {
                const raw = await readBody(req);
                const parsed = JSON.parse(raw);
                if (parsed?.schemaVersion !== 1 || !Array.isArray(parsed.rooms)) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({ ok: false, error: 'Neplatná struktura cave-rooms.json' }));
                  return;
                }
                fs.mkdirSync(mapsDir, { recursive: true });
                fs.writeFileSync(caveRoomsFile, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, path: 'src/maps/cave-rooms.json' }));
                return;
              }
              next();
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
            }
          });
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
