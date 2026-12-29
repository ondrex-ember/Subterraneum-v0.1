/** "Povrch": the whole plan of the abbey grounds as the game builds it, with brushes for paths and greenery. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Play, Redo2, RotateCcw, Save, Undo2, Upload } from 'lucide-react';
import { createInitialGameState } from '../game/engine';
import {
  KEPT_OPEN, LADDER, PLAN, PRECINCT, SHIPPED_EDITS, SITES, createPrecinct, editableGround, footing, onMap, paintedGround, woodland,
} from '../game/precinctData';
import {
  blocks, dropPrecinctDraft, editsKey, noEdits, readPrecinctDraft, readPrecinctEdits, readStaleDraft, writePrecinctDraft,
  type PrecinctBrush, type PrecinctEdits,
} from '../game/precinctEdits';
import { Dungeon3DRenderer } from '../game/renderer3d';
import { getPresetAtmosphere } from '../game/titleAtmosphere';
import type { Direction, DungeonTile, FloorMap } from '../game/types';
import type { ViewportAnimState } from '../game/viewportAnimState';

type Brush = PrecinctBrush | 'erase';
type Camera = { x: number; y: number; dir: Direction };

const BRUSHES: { id: Brush; label: string; swatch: string; hint: string }[] = [
  { id: 'way', label: 'Cesta', swatch: '#e6d3a2', hint: 'Vyšlapaná cesta: za zdí pěšina, uvnitř dvorní cesta.' },
  { id: 'clear', label: 'Proklestit', swatch: '#d3ddb6', hint: 'Volná zem: tráva uvnitř zdí, louka venku, hlína v křovinách.' },
  { id: 'bush', label: 'Křoví', swatch: '#64804a', hint: 'Neprůchozí živý plot, v křovinách trní.' },
  { id: 'tree', label: 'Strom', swatch: '#3f5c33', hint: 'Neprůchozí strom, v křovinách trní.' },
  { id: 'erase', label: 'Guma', swatch: '#8a4a3a', hint: 'Vrátí pole tak, jak ho staví hra. Totéž dělá pravé tlačítko.' },
];
const DIRS: Record<Direction, string> = { 0: 'sever', 1: 'východ', 2: 'jih', 3: 'západ' };
const STEP: Record<Direction, [number, number]> = { 0: [0, -1], 1: [1, 0], 2: [0, 1], 3: [-1, 0] };
const BUILT = new Set(['foculus', 'cella', 'hibernaculum', 'refectorium', 'kridlo']);
const GREEN = new Set(['zahradaOsetrovny', 'zelna', 'sad', 'vinohrad']);
const WATER = new Set(['piscinaI', 'piscinaII', 'piscinaIII', 'morava']);
const BLOCKING = ['wall', 'bush_wall', 'fixture', 'monastery_up'];
const open = (t: DungeonTile | undefined) => !!t && !BLOCKING.includes(t.kind);
const planOf = (i: number, j: number) => ({ x: i + PLAN.x0, y: j + PLAN.y0 });
const keyOf = (i: number, j: number) => `${i + PLAN.x0},${j + PLAN.y0}`;

function colour(t: DungeonTile, x: number, y: number): string {
  if (t.gate) return '#7b2a1d';
  if (t.site) return BUILT.has(t.site) ? '#c9826a' : GREEN.has(t.site) ? '#b9cc97' : WATER.has(t.site) ? '#a9c4cc' : '#eadfc6';
  if (t.kind === 'wall') return '#5a4936';
  if (t.kind === 'monastery_up') return '#7b2a1d';
  if (t.silva) {
    const arboretum = woodland(x, y) === 'arboretum';
    if (t.kind !== 'floor') return arboretum ? '#a8912f' : '#4d6b3f';
    return t.silva.ground === 'path' ? '#e6d3a2' : arboretum ? '#f3e27a' : '#a9c493';
  }
  if (t.yard === 'scrub') return t.kind === 'bush_wall' ? '#6d8353' : '#b9c79a';
  if (t.yard === 'wild') return t.kind === 'bush_wall' ? '#cfd3b2' : '#dfe2c4';
  return ({ path: '#e6d3a2', trail: '#e6d3a2', bed: '#93a56b', hedge: '#64804a', walk: '#dccfb4', tree: '#8da872', bank: '#d8cfa8', grass: '#d3ddb6', pond: '#a9c4cc' } as Record<string, string>)[t.yard ?? ''] ?? '#e9e0c8';
}

/** Every square a walker gets to from the ladder; ponds count as they are on the plan. */
function reached(map: FloorMap): Set<number> {
  const seen = new Set<number>(), from = onMap(LADDER.x, LADDER.y), queue = [from.y * map.width + from.x];
  while (queue.length) {
    const n = queue.pop()!, i = n % map.width, j = (n - i) / map.width;
    if (seen.has(n) || !open(map.tiles[j]?.[i])) continue;
    seen.add(n);
    if (i > 0) queue.push(n - 1);
    if (i < map.width - 1) queue.push(n + 1);
    if (j > 0) queue.push(n - map.width);
    if (j < map.height - 1) queue.push(n + map.width);
  }
  return seen;
}

/** The squares between two points of a drag, one step east–west or north–south at a time, as the party walks. */
function line(a: [number, number], b: [number, number]): [number, number][] {
  const out: [number, number][] = [];
  let [i, j] = a;
  const dx = Math.abs(b[0] - i), dy = Math.abs(b[1] - j);
  let e = dx - dy;
  while (i !== b[0] || j !== b[1]) {
    if (j === b[1] || (i !== b[0] && e > 0)) { i += Math.sign(b[0] - i); e -= dy; } else { j += Math.sign(b[1] - j); e += dx; }
    out.push([i, j]);
  }
  return out;
}

const download = (data: unknown) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }));
  a.download = 'precinct-edits.json';
  a.click();
  URL.revokeObjectURL(a.href);
};

function Preview({ map, camera }: { map: FloorMap; camera: Camera }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const base = useRef(createInitialGameState(1465, true));
  const stateRef = useRef(base.current);
  stateRef.current = {
    ...base.current, floors: { ...base.current.floors, [PRECINCT]: map }, floor: PRECINCT, x: camera.x, y: camera.y, dir: camera.dir,
    enemies: [], containers: [], crates: [], torchFuel: 92,
  };
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const renderer = new Dungeon3DRenderer(), noon = getPresetAtmosphere('sunny_day');
    const anim: ViewportAnimState = { stepPulse: 0, turnPulse: 0, shake: 0, hitFlash: 0, weaponSwing: null, floatingText: null };
    mount.appendChild(renderer.domElement);
    const resize = () => renderer.setViewportSize(mount.clientWidth, mount.clientHeight);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    let last = performance.now(), cancel: (() => void) | null = null, active = true;
    const tick = () => {
      if (!active) return;
      const now = performance.now(), dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      renderer.render(stateRef.current, now / 1000, dt, anim, undefined, noon);
      renderer.drainActorContacts();
      cancel = renderer.scheduleNextFrame(tick);
    };
    tick();
    return () => {
      active = false;
      cancel?.();
      observer.disconnect();
      renderer.domElement.remove();
      renderer.dispose();
    };
  }, []);
  return <div ref={mountRef} className="pixelated h-[260px] w-full overflow-hidden bg-[#090706]" />;
}

export function PrecinctEditor({ scrub }: { scrub?: FloorMap }) {
  const [edits, setEdits] = useState<PrecinctEdits>(() => readPrecinctDraft(SHIPPED_EDITS) ?? SHIPPED_EDITS);
  const [stale, setStale] = useState(() => readStaleDraft(SHIPPED_EDITS));
  /** What the 3D view shows: it is rebuilt when a stroke ends, not at every square of it. */
  const [shown, setShown] = useState(edits);
  /** The file as it is now: the one the game was built with, or what was last saved from here. */
  const file = useRef(SHIPPED_EDITS);
  const [saved, setSaved] = useState(() => editsKey(SHIPPED_EDITS));
  const [brush, setBrush] = useState<Brush>('way');
  const [cell, setCell] = useState(10);
  const [locks, setLocks] = useState(true);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const [status, setStatus] = useState('');
  const [camera, setCamera] = useState<Camera>(() => ({ ...onMap(0, 11), dir: 2 }));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const stroke = useRef<{ at: [number, number]; brush: Brush } | null>(null);
  const editsRef = useRef(edits);
  const undo = useRef<PrecinctEdits[]>([]);
  const redo = useRef<PrecinctEdits[]>([]);
  const touched = useRef(false);

  const built = useMemo(() => createPrecinct(scrub, noEdits()), [scrub]);
  const map = useMemo(() => createPrecinct(scrub, edits), [scrub, edits]);
  const preview = useMemo(() => createPrecinct(scrub, shown), [scrub, shown]);
  const editable = useMemo(() => built.tiles.map((row, j) => row.map((t, i) => { const p = planOf(i, j); return editableGround(t, p.x, p.y); })), [built]);
  const reachedBuilt = useMemo(() => reached(built), [built]);
  const cutOff = useMemo(() => {
    const now = reached(map);
    return [...reachedBuilt].filter((n) => !now.has(n) && open(map.tiles[Math.floor(n / map.width)][n % map.width]));
  }, [map, reachedBuilt]);
  const woods = useMemo(() => {
    const count = { forest: 0, arboretum: 0 };
    map.tiles.forEach((row, j) => row.forEach((t, i) => { const p = planOf(i, j), w = woodland(p.x, p.y); if (w && t.kind === 'floor') count[w]++; }));
    return count;
  }, [map]);
  const dirty = editsKey(edits) !== saved;

  const put = useCallback((next: PrecinctEdits) => {
    touched.current = true;
    editsRef.current = next;
    setEdits(next);
  }, []);
  // The browser keeps the work in hand, for the playtest and for the next visit
  useEffect(() => {
    if (!touched.current) return;
    if (editsKey(edits) === editsKey(file.current)) dropPrecinctDraft(); else writePrecinctDraft(edits, file.current);
  }, [edits]);

  const remember = useCallback(() => {
    undo.current.push(editsRef.current);
    if (undo.current.length > 100) undo.current.shift();
    redo.current = [];
  }, []);
  const replace = useCallback((next: PrecinctEdits) => { remember(); put(next); setShown(next); setStale(null); }, [remember, put]);
  const travel = useCallback((from: React.MutableRefObject<PrecinctEdits[]>, to: React.MutableRefObject<PrecinctEdits[]>) => {
    const next = from.current.pop();
    if (!next) return;
    to.current.push(editsRef.current);
    put(next);
    setShown(next);
  }, [put]);

  const paint = useCallback((squares: [number, number][], tool: Brush) => {
    const next = { ...editsRef.current.squares };
    let changed = false, refused = '';
    for (const [i, j] of squares) {
      const base = built.tiles[j]?.[i];
      if (!base) continue;
      const k = keyOf(i, j), p = planOf(i, j);
      if (!editable[j][i]) { if (tool !== 'erase') refused = 'Zamčené pole: stavba, zeď, voda nebo pevný prvek.'; continue; }
      if (tool !== 'erase' && blocks(tool) && KEPT_OPEN.has(k)) { refused = 'Sem vede vchod nebo stavidlo, nesmí zarůst.'; continue; }
      // A brush that would make what is there anyway leaves no trace in the file
      const value = tool === 'erase' || JSON.stringify(paintedGround(base, tool, p.x, p.y)) === JSON.stringify(base) ? undefined : tool;
      if (next[k] === value) continue;
      if (value) next[k] = value; else delete next[k];
      changed = true;
    }
    setStatus(refused);
    if (changed) put({ schemaVersion: 1, squares: next });
  }, [built, editable, put]);

  const at = (e: React.PointerEvent): [number, number] | null => {
    const r = e.currentTarget.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / cell), j = Math.floor((e.clientY - r.top) / cell);
    return i >= 0 && j >= 0 && i < map.width && j < map.height ? [i, j] : null;
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const to = at(e);
    if (!to) return;
    if (e.shiftKey) { setCamera((c) => ({ ...c, x: to[0], y: to[1] })); return; }
    if (e.button !== 0 && e.button !== 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const tool = e.button === 2 ? 'erase' : brush;
    stroke.current = { at: to, brush: tool };
    remember();
    setStale(null);
    paint([to], tool);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const to = at(e);
    setHover(to);
    const s = stroke.current;
    if (!s || !to || (s.at[0] === to[0] && s.at[1] === to[1])) return;
    paint(line(s.at, to), s.brush);
    s.at = to;
  };
  const up = () => {
    if (!stroke.current) return;
    stroke.current = null;
    // A stroke that changed nothing is no step back
    if (undo.current[undo.current.length - 1] === editsRef.current) undo.current.pop();
    setShown(editsRef.current);
  };

  const save = useCallback(async () => {
    const data = editsRef.current;
    try {
      const res = await fetch('/__editor/save-precinct-edits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!res.ok || !(await res.json())?.ok) throw new Error('no editor server');
      file.current = data;
      setSaved(editsKey(data));
      setStatus('Uloženo do src/maps/precinct-edits.json');
    } catch {
      download(data);
      setStatus('Tady se do repa zapsat nedá. Stáhl jsem precinct-edits.json, ulož ho do src/maps/ a commitni.');
    }
  }, []);

  const playtest = () => {
    writePrecinctDraft(editsRef.current, file.current);
    const from = footing(map, camera.x, camera.y);
    window.location.href = `./?playtest=${PRECINCT},${from.x},${from.y},${camera.dir}&draft=1`;
  };

  const load = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void file.text().then((text) => {
      let data: PrecinctEdits | null = null;
      try { data = readPrecinctEdits(JSON.parse(text)); } catch { /* not JSON */ }
      if (data) { replace(data); setStatus(`Načteno ${Object.keys(data.squares).length} polí`); } else setStatus('Soubor není precinct-edits.json');
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(), command = e.ctrlKey || e.metaKey;
      if (command && k === 's') { e.preventDefault(); void save(); return; }
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      if (command && k === 'z' && !e.shiftKey) { e.preventDefault(); travel(undo, redo); return; }
      if (command && (k === 'y' || k === 'z')) { e.preventDefault(); travel(redo, undo); return; }
      const n = BRUSHES[Number(e.key) - 1];
      if (n) setBrush(n.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, travel]);

  // Open on the garden, where the work usually is
  useEffect(() => {
    const el = scrollRef.current, to = onMap(0, 8);
    if (el) { el.scrollLeft = to.x * cell - el.clientWidth / 2; el.scrollTop = to.y * cell - el.clientHeight / 2; }
  }, [cell]);

  useEffect(() => {
    const canvas = canvasRef.current, g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const ratio = window.devicePixelRatio || 1, w = map.width * cell, h = map.height * cell;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    map.tiles.forEach((row, j) => row.forEach((t, i) => {
      const x = i * cell, y = j * cell, p = planOf(i, j);
      g.fillStyle = colour(t, p.x, p.y);
      g.fillRect(x, y, cell, cell);
      if (t.kind === 'bush_wall' && (t.yard === 'tree' || t.silva)) {
        g.fillStyle = '#3f5c33';
        g.beginPath();
        g.arc(x + cell / 2, y + cell / 2, cell * 0.34, 0, Math.PI * 2);
        g.fill();
      }
      if (locks && !editable[j][i]) {
        g.strokeStyle = 'rgba(46,28,16,.28)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, y + cell);
        g.lineTo(x + cell, y);
        g.stroke();
      }
      if (edits.squares[keyOf(i, j)]) {
        g.strokeStyle = '#c0271b';
        g.lineWidth = 1.5;
        g.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }));
    g.fillStyle = 'rgba(192,39,27,.5)';
    for (const n of cutOff) g.fillRect((n % map.width) * cell, Math.floor(n / map.width) * cell, cell, cell);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#2e1c10';
    for (const s of SITES) {
      if (s.id === 'dvur' || s.id === 'ambit') continue;
      const size = Math.min(15, (s.w * cell - 4) / (s.name.length * 0.55));
      if (size < 7) continue;
      const c = onMap(s.x + s.w / 2, s.y + s.h / 2);
      g.font = `600 ${size}px Georgia, serif`;
      g.fillText(s.name, c.x * cell, c.y * cell);
    }
    const cx = (camera.x + 0.5) * cell, cy = (camera.y + 0.5) * cell, [dx, dy] = STEP[camera.dir], r = Math.max(6, cell * 0.8);
    g.fillStyle = '#1557b0';
    g.beginPath();
    g.moveTo(cx + dx * r, cy + dy * r);
    g.lineTo(cx - dx * r * 0.5 - dy * r * 0.6, cy - dy * r * 0.5 + dx * r * 0.6);
    g.lineTo(cx - dx * r * 0.5 + dy * r * 0.6, cy - dy * r * 0.5 - dx * r * 0.6);
    g.fill();
    if (hover) {
      g.strokeStyle = editable[hover[1]][hover[0]] ? '#1557b0' : '#c0271b';
      g.lineWidth = 2;
      g.strokeRect(hover[0] * cell, hover[1] * cell, cell, cell);
    }
  }, [map, edits, cell, locks, editable, cutOff, camera, hover]);

  const turn = (d: number) => setCamera((c) => ({ ...c, dir: ((c.dir + d + 4) % 4) as Direction }));
  const walk = (d: number) => setCamera((c) => ({
    ...c, x: Math.max(0, Math.min(map.width - 1, c.x + STEP[c.dir][0] * d)), y: Math.max(0, Math.min(map.height - 1, c.y + STEP[c.dir][1] * d)),
  }));
  const count = Object.keys(edits.squares).length;
  const button = 'flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/25 bg-[#1b1510] px-2.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059]';
  const where = hover && planOf(...hover);

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="precinct-editor">
      <div className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-[#c5a059]/20 bg-[#130f0c] px-4 text-xs">
        <div className="flex items-center gap-1.5" role="group" aria-label="Štětce">
          {BRUSHES.map((b, n) => (
            <button key={b.id} type="button" data-testid={'brush-' + b.id} aria-pressed={brush === b.id} title={`${b.hint} (${n + 1})`}
              onClick={() => setBrush(b.id)} className={`${button} ${brush === b.id ? 'border-[#c5a059] bg-[#3a2c1c] text-[#f7ecd7]' : ''}`}>
              <span className="h-3 w-3 border border-black/40" style={{ background: b.swatch }} aria-hidden="true" />
              {b.label}
            </button>
          ))}
          <label className="ml-3 flex items-center gap-1.5 text-[#a8987f]">
            Měřítko
            <select value={cell} onChange={(e) => setCell(Number(e.target.value))} className="border border-[#c5a059]/35 bg-[#1a1410] px-1.5 py-0.5 text-[#f0e2c8]">
              <option value={8}>malé</option>
              <option value={10}>celý plán</option>
              <option value={14}>větší</option>
              <option value={20}>detail</option>
            </select>
          </label>
          <label className="ml-2 flex items-center gap-1.5 text-[#a8987f]">
            <input type="checkbox" checked={locks} onChange={(e) => setLocks(e.target.checked)} />
            šrafovat zamčené
          </label>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className={button} onClick={() => travel(undo, redo)} title="Zpět (Ctrl+Z)"><Undo2 size={13} /> Zpět</button>
          <button type="button" className={button} onClick={() => travel(redo, undo)} title="Znovu (Ctrl+Y)"><Redo2 size={13} /> Znovu</button>
          <button type="button" className={button} onClick={() => replace(file.current)} title="Zahodit neuložené úpravy"><RotateCcw size={12} /> Jako v souboru</button>
          <button type="button" className={button} onClick={() => fileRef.current?.click()}><Upload size={12} /> Import</button>
          <button type="button" className={button} onClick={() => download(editsRef.current)}><Download size={12} /> Export JSON</button>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={load} className="hidden" />
          <button type="button" data-testid="save-precinct" onClick={() => void save()}
            className="flex h-7 cursor-pointer items-center gap-1.5 border border-[#c5a059] bg-[#6e241b] px-3 text-xs font-medium text-[#f7ecd7] hover:bg-[#822c21]">
            <Save size={13} /> {dirty ? 'Uložit do repa *' : 'Uložit do repa'}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <main ref={scrollRef} className="min-w-0 flex-1 overflow-auto bg-[#0d0a08] p-3">
          <canvas ref={canvasRef} data-testid="precinct-canvas" className="mx-auto block cursor-crosshair touch-none"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onPointerLeave={() => setHover(null)} onContextMenu={(e) => e.preventDefault()} />
        </main>

        <aside className="flex w-[388px] shrink-0 flex-col overflow-y-auto border-l border-[#c5a059]/25 bg-[#16110d] text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#c5a059]/20 bg-[#17120e] px-3 py-1.5">
            <span className="font-mono text-[11px] tabular-nums text-[#b5a389]">
              ({planOf(camera.x, camera.y).x}, {planOf(camera.x, camera.y).y}) · {DIRS[camera.dir]}
            </span>
            <button type="button" data-testid="playtest-precinct" onClick={playtest} className={button}><Play size={10} /> Hrát odsud</button>
          </div>
          <Preview map={preview} camera={camera} />
          <div className="flex items-center justify-center gap-1 border-b border-[#c5a059]/20 py-1.5">
            {([['↺', 'Otočit vlevo', () => turn(-1)], ['↑', 'Krok vpřed', () => walk(1)], ['↓', 'Krok vzad', () => walk(-1)], ['↻', 'Otočit vpravo', () => turn(1)]] as const).map(([sign, title, act]) => (
              <button key={title} type="button" title={title} onClick={act} className="h-7 w-9 cursor-pointer border border-[#c5a059]/30 font-mono text-[#e8dcc4] hover:bg-[#2a2018]">{sign}</button>
            ))}
          </div>
          <div className="space-y-2.5 p-3 leading-relaxed text-[#c4b399]">
            <p>Tah myší kreslí, pravé tlačítko gumuje, Shift + klik přesune kameru.</p>
            <p>Upravených polí: <strong className="text-[#f0e2c8]">{count}</strong> (v mapě červeně orámovaná)</p>
            <p className="min-h-[2.5em] font-mono text-[11px] tabular-nums">
              {where && hover ? `(${where.x}, ${where.y}) · ${editable[hover[1]][hover[0]] ? (open(map.tiles[hover[1]][hover[0]]) ? 'průchozí' : 'neprůchozí') : 'zamčené'}` : ''}
            </p>
            {status && <p className="text-[#e0b45c]" role="status">{status}</p>}
            {cutOff.length > 0 && <p className="text-[#e8705f]" role="alert">Odříznuto {cutOff.length} polí, kam se dřív dalo dojít (v mapě červeně).</p>}
            {(woods.forest < 58 || woods.arboretum < 56) && (
              <p className="text-[#e8705f]" role="alert">Zámek jádra: les má {woods.forest} volných polí (nejméně 58), arboretum {woods.arboretum} (nejméně 56). Test hry neprojde.</p>
            )}
            {stale && (
              <p className="text-[#e0b45c]">
                V prohlížeči leží koncept kreslený nad starší mapou.{' '}
                <button type="button" className="cursor-pointer underline" onClick={() => replace(stale)}>Načíst ho</button>
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
