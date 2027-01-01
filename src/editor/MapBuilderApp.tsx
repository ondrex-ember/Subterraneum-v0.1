import {SilvaBrushPanel} from './SilvaPanel';
import {applySilvaBrush,type SilvaBrush} from './silvaBrush';
import {appendSilvaBlueprint} from '../game/mapBlueprints';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  ExternalLink,
  Layers,
  LayoutGrid,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Pipette,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Skull,
  Square,
  Tag,
  Undo2,
  Upload,
} from 'lucide-react';
import staticFloorsFallback from '../maps/static-floors.json';
import caveRoomsFallback from '../maps/cave-rooms.json';
import {dropOldStaticDraft,dropStaticDraft,openStaticDraft,packKey,writeStaticDraft} from './staticDraft';
import {isInfillProjection,protectInfillBlueprint} from '../game/staticInfill';
import {
  buildFloorFromBlueprint,
  CORE_PROTECTED_FLOOR_IDS,
  createNewFloorBlueprint,
  findPortalGhostAlignment,
  linkPortalsBidirectional,
  resizeFloorBlueprint,
  ROOM_STAMP_PRESETS,
  ROOM_ZONE_COLORS,
  serializeFloorToBlueprint,
  stampRoomOnBlueprint,
  validateCaveRoom,
  validateStaticFloor,
  type CaveRoomBlueprint,
  type CaveRoomsPack,
  type CreateNewFloorOptions,
  type StaticFloorBlueprint,
  type StaticFloorsPack,
} from '../game/mapBlueprints';
import type {
  Direction,
  DungeonEnemy,
  DungeonTile,
  FloorId,
  FloorRoomZone,
  TileKind,
  WorldContainer,
} from '../game/types';
import { createEnemyPreset, type SpeciesId } from '../game/enemyCatalog';
import type { EnemyCrate } from '../game/enemyCrates';
import { DEFAULT_CREATURE_BRUSH, placeCreature, type CreatureBrush } from './creatureBrush';
import { CreaturePanel } from './CreaturePanel';
import { InspectorPanel } from './InspectorPanel';
import { Live3DPreview } from './Live3DPreview';
import { PrecinctEditor } from './PrecinctEditor';
import { CellaEditor } from './CellaEditor';
import { type CameraMarker, type CanvasLayerVisibility, MapCanvas2D } from './MapCanvas2D';
import { NewFloorModal } from './NewFloorModal';
import {
  CAVE_CELL_BRUSHES,
  type EditorTool,
  brushTile,
  CAT_HOLE,
  sameAsBrush,
  type TileBrush,
  TILE_PALETTE,
  VERTICAL_ALIGNMENT_OFFSETS,
} from './palette';

interface EditorSnapshot {
  staticPack: StaticFloorsPack;
  cavePack: CaveRoomsPack;
}

function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const MapBuilderApp: React.FC = () => {
  const [mode, setMode] = useState<'floors' | 'caveRooms'>('floors');
  const [staticPack, setStaticPack] = useState<StaticFloorsPack>(
    () => structuredClone(staticFloorsFallback) as unknown as StaticFloorsPack
  );
  // the static floors as the game has them now (the file in dev, the built copy on the web)
  const [shipped, setShipped] = useState<StaticFloorsPack>(
    () => structuredClone(staticFloorsFallback) as unknown as StaticFloorsPack
  );
  const [oldDraft, setOldDraft] = useState<StaticFloorsPack | null>(null);
  const changed = useMemo(() => packKey(staticPack) !== packKey(shipped), [staticPack, shipped]);
  const [cavePack, setCavePack] = useState<CaveRoomsPack>(
    () => structuredClone(caveRoomsFallback) as unknown as CaveRoomsPack
  );
  const [activeFloorId, setActiveFloorId] = useState<FloorId>(1);
  const [activeRoomId, setActiveRoomId] = useState<string>('camp');
  const [ghostFloorId, setGhostFloorId] = useState<FloorId | 'none'>('none');

  const [tool, setTool] = useState<EditorTool>('brush');
  const [activeTileBrush, setActiveTileBrush] = useState<TileBrush>('floor');
  const [creatureBrush, setCreatureBrush] = useState<CreatureBrush>(DEFAULT_CREATURE_BRUSH);
  const [silvaBrush,setSilvaBrush]=useState<SilvaBrush|null>(null);
  const [activeCaveBrush, setActiveCaveBrush] = useState<'#' | '.' | '~'>('.');
  const [activeRoomStampId, setActiveRoomStampId] = useState<string>(ROOM_STAMP_PRESETS[1].id);
  const [showNewFloorModal, setShowNewFloorModal] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{ x: number; y: number } | null>({ x: 3, y: 8 });
  const [camera, setCamera] = useState<CameraMarker>({ x: 3, y: 7, dir: 0 });
  const [layers, setLayers] = useState<CanvasLayerVisibility>({
    grid: true,
    entities: true,
    notesAndLoot: true,
    proceduralZone: true,
    rooms: true,
  });

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const undoStackRef = useRef<EditorSnapshot[]>([]);
  const redoStackRef = useRef<EditorSnapshot[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // "Povrch" is a tool of its own; the address remembers it, so that coming back from a playtest lands there again
  const [surface, setSurface] = useState(() => window.location.hash === '#povrch');
  const [interiors,setInteriors]=useState(()=>window.location.hash==='#cella');
  useEffect(() => {
    window.history.replaceState(null, '', interiors ? '#cella' : surface ? '#povrch' : window.location.pathname + window.location.search);
  }, [surface,interiors]);
  const scrubBp = staticPack.floors.find((f) => f.id === 0);
  const scrub = useMemo(() => (surface && scrubBp ? buildFloorFromBlueprint(scrubBp) : undefined), [surface, scrubBp]);

  // Pull freshest JSON from disk via Vite dev middleware on startup;
  // on static hosting (e.g. GitHub Pages) recover local draft if present.
  useEffect(() => {
    fetch('/__editor/maps')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.ok && payload.staticFloors && payload.caveRooms) {
          setStaticPack(payload.staticFloors);
          setShipped(payload.staticFloors);
          setCavePack(payload.caveRooms);
        } else throw new Error('Editor API unavailable');
      })
      .catch(() => {
        const kept = openStaticDraft(staticFloorsFallback as unknown as StaticFloorsPack);
        if (kept.current) {
          setStaticPack(kept.current);
          setStatusMessage('Obnoven rozpracovaný koncept z prohlížeče');
        }
        setOldDraft(kept.old);
      });
  }, []);

  // Keep a local browser draft in sync whenever static floors are edited (enables GitHub Pages Playtest)
  useEffect(() => {
    if (dirty) writeStaticDraft(staticPack, shipped);
  }, [staticPack, shipped, dirty]);

  const pushHistory = useCallback(() => {
    undoStackRef.current.push({
      staticPack: structuredClone(staticPack),
      cavePack: structuredClone(cavePack),
    });
    if (undoStackRef.current.length > 40) undoStackRef.current.shift();
    redoStackRef.current = [];
  }, [staticPack, cavePack]);

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    redoStackRef.current.push({
      staticPack: structuredClone(staticPack),
      cavePack: structuredClone(cavePack),
    });
    setStaticPack(prev.staticPack);
    setCavePack(prev.cavePack);
    setDirty(true);
  }, [staticPack, cavePack]);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push({
      staticPack: structuredClone(staticPack),
      cavePack: structuredClone(cavePack),
    });
    setStaticPack(next.staticPack);
    setCavePack(next.cavePack);
    setDirty(true);
  }, [staticPack, cavePack]);

  const activeFloorBp = useMemo(
    () => staticPack.floors.find((f) => f.id === activeFloorId) ?? staticPack.floors[0] ?? null,
    [staticPack.floors, activeFloorId]
  );

  const activeCaveRoom = useMemo(
    () => cavePack.rooms.find((r) => r.id === activeRoomId) ?? cavePack.rooms[0] ?? null,
    [cavePack.rooms, activeRoomId]
  );

  // Move camera to sensible starting tile when switching floor/room
  useEffect(() => {
    if (mode === 'floors' && activeFloorBp) {
      const start =
        activeFloorBp.entryFromAbove ??
        activeFloorBp.entryFromBelow ?? { x: 1, y: 1, dir: 1 as Direction };
      setCamera({ x: start.x, y: start.y, dir: start.dir });
      setSelectedCell({ x: start.x, y: start.y });
      setGhostFloorId('none');
    } else if (mode === 'caveRooms' && activeCaveRoom) {
      setCamera({ x: activeCaveRoom.anchor[0], y: activeCaveRoom.anchor[1], dir: 0 });
      setSelectedCell({ x: activeCaveRoom.anchor[0], y: activeCaveRoom.anchor[1] });
    }
  }, [mode, activeFloorId, activeRoomId]);

  const floorEnemies = useMemo(
    () => (activeFloorBp ? staticPack.enemies.filter((e) => e.floor === activeFloorBp.id) : []),
    [staticPack.enemies, activeFloorBp]
  );

  const floorCrates = useMemo(
    () => (activeFloorBp ? (staticPack.crates ?? []).filter((c) => c.floor === activeFloorBp.id) : []),
    [staticPack.crates, activeFloorBp]
  );

  const floorContainers = useMemo(
    () => (activeFloorBp ? staticPack.containers.filter((c) => c.floor === activeFloorBp.id) : []),
    [staticPack.containers, activeFloorBp]
  );

  const activeRoomStamp = useMemo(
    () => ROOM_STAMP_PRESETS.find((r) => r.id === activeRoomStampId) ?? ROOM_STAMP_PRESETS[0],
    [activeRoomStampId]
  );

  const ghostFloor = useMemo(() => {
    if (mode !== 'floors' || ghostFloorId === 'none' || !activeFloorBp) return null;
    const gbp = staticPack.floors.find((f) => f.id === ghostFloorId);
    if (!gbp) return null;
    const key = `${activeFloorBp.id}<-${gbp.id}`;
    const portalAlign = findPortalGhostAlignment(activeFloorBp, gbp);
    const align = portalAlign ?? VERTICAL_ALIGNMENT_OFFSETS[key] ?? { dx: 0, dy: 0, label: gbp.name };
    return {
      floor: buildFloorFromBlueprint(gbp),
      dx: align.dx,
      dy: align.dy,
      label: align.label,
    };
  }, [mode, ghostFloorId, activeFloorBp, staticPack.floors]);

  // Live validation & balance metrics (including cross-floor portal checks)
  const validation = useMemo(() => {
    if (mode === 'floors' && activeFloorBp) {
      const res = validateStaticFloor(activeFloorBp, staticPack.enemies, staticPack.containers, staticPack.floors, staticPack.crates);
      return { issues: res.issues, stats: res.stats, caveOpenCount: 0 };
    }
    if (mode === 'caveRooms' && activeCaveRoom) {
      const res = validateCaveRoom(activeCaveRoom);
      return { issues: res.issues, stats: null, caveOpenCount: res.openCount };
    }
    return { issues: [], stats: null, caveOpenCount: 0 };
  }, [mode, activeFloorBp, activeCaveRoom, staticPack.enemies, staticPack.containers, staticPack.crates, staticPack.floors]);

  const mutateActiveFloor = useCallback(
    (mutator: (floorBp: StaticFloorBlueprint) => StaticFloorBlueprint) => {
      setStaticPack((prev) => ({
        ...prev,
        floors: prev.floors.map((f) => (f.id === activeFloorId ? protectInfillBlueprint(f,mutator(f)) : f)),
      }));
      setDirty(true);
    },
    [activeFloorId]
  );

  const mutateActiveCaveRoom = useCallback(
    (mutator: (room: CaveRoomBlueprint) => CaveRoomBlueprint) => {
      setCavePack((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => (r.id === activeRoomId ? mutator(r) : r)),
      }));
      setDirty(true);
    },
    [activeRoomId]
  );

  const handleUpdateTile = useCallback(
    (x: number, y: number, updater: (tile: DungeonTile) => DungeonTile) => {
      pushHistory();
      mutateActiveFloor((bp) => {
        const floor = buildFloorFromBlueprint(bp);
        if (y < 0 || x < 0 || y >= floor.height || x >= floor.width) return bp;
        floor.tiles[y][x] = updater(floor.tiles[y][x]);
        return serializeFloorToBlueprint(floor, bp.wallKind, bp.proceduralZone);
      });
    },
    [mutateActiveFloor, pushHistory]
  );

  const paintFloorCell = useCallback(
    (x: number, y: number) => {
      mutateActiveFloor((bp) => {
        const floor = buildFloorFromBlueprint(bp);
        if (y < 0 || x < 0 || y >= floor.height || x >= floor.width) return bp;
        const cur = floor.tiles[y][x];
        if(bp.isOutdoors&&silvaBrush){floor.tiles[y][x]=applySilvaBrush(cur,silvaBrush);return serializeFloorToBlueprint(floor,bp.wallKind,bp.proceduralZone);}
        if (sameAsBrush(cur, activeTileBrush)) return bp;
        const next: DungeonTile = { ...brushTile(activeTileBrush), ...(bp.isOutdoors&&cur.silva&&['floor','wall','bush_wall'].includes(activeTileBrush)?{silva:{...cur.silva}}:{}) };
        // Preserve note/loot when tweaking walkable tiles
        if (cur.note && !['wall', 'bush_wall', CAT_HOLE.brush].includes(activeTileBrush)) next.note = cur.note;
        if (cur.loot && !['wall', 'bush_wall', CAT_HOLE.brush].includes(activeTileBrush)) next.loot = cur.loot;
        if (activeTileBrush === 'door_locked') next.lockDc = cur.lockDc ?? 13;
        if (activeTileBrush === 'secret_wall') next.secretDc = cur.secretDc ?? 12;
        floor.tiles[y][x] = next;
        return serializeFloorToBlueprint(floor, bp.wallKind, bp.proceduralZone);
      });
    },
    [mutateActiveFloor, activeTileBrush,silvaBrush]
  );

  const paintCaveCell = useCallback(
    (x: number, y: number) => {
      mutateActiveCaveRoom((room) => {
        if (y < 0 || x < 0 || y >= 16 || x >= 16) return room;
        const row = room.rows[y];
        if (row[x] === activeCaveBrush) return room;
        const nextRows = [...room.rows];
        nextRows[y] = row.slice(0, x) + activeCaveBrush + row.slice(x + 1);
        return { ...room, rows: nextRows };
      });
    },
    [mutateActiveCaveRoom, activeCaveBrush]
  );

  const handlePaintCell = useCallback(
    (x: number, y: number) => {
      if (mode === 'floors') paintFloorCell(x, y);
      else paintCaveCell(x, y);
    },
    [mode, paintFloorCell, paintCaveCell]
  );

  const handlePaintRect = useCallback(
    (x0: number, y0: number, x1: number, y1: number) => {
      const minX = Math.min(x0, x1);
      const maxX = Math.max(x0, x1);
      const minY = Math.min(y0, y1);
      const maxY = Math.max(y0, y1);

      if (mode === 'floors') {
        mutateActiveFloor((bp) => {
          const floor = buildFloorFromBlueprint(bp);
          for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              if (y >= 0 && x >= 0 && y < floor.height && x < floor.width) {
                if(bp.isOutdoors&&silvaBrush){floor.tiles[y][x]=applySilvaBrush(floor.tiles[y][x],silvaBrush);continue;}
                floor.tiles[y][x] = {
                  ...brushTile(activeTileBrush),
                  ...(bp.isOutdoors&&floor.tiles[y][x].silva&&['floor','wall','bush_wall'].includes(activeTileBrush)?{silva:{...floor.tiles[y][x].silva!}}:{}),
                  ...(activeTileBrush === 'door_locked' ? { lockDc: 13 } : {}),
                  ...(activeTileBrush === 'secret_wall' ? { secretDc: 12 } : {}),
                };
              }
            }
          }
          return serializeFloorToBlueprint(floor, bp.wallKind, bp.proceduralZone);
        });
      } else {
        mutateActiveCaveRoom((room) => {
          const nextRows = room.rows.map((row, y) => {
            if (y < minY || y > maxY) return row;
            const chars = row.split('');
            for (let x = minX; x <= maxX; x++) {
              if (x >= 0 && x < 16) chars[x] = activeCaveBrush;
            }
            return chars.join('');
          });
          return { ...room, rows: nextRows };
        });
      }
    },
    [mode, mutateActiveFloor, mutateActiveCaveRoom, activeTileBrush, activeCaveBrush,silvaBrush]
  );

  const handleFloodFill = useCallback(
    (sx: number, sy: number) => {
      if (mode === 'floors') {
        mutateActiveFloor((bp) => {
          const floor = buildFloorFromBlueprint(bp);
          const targetKind = floor.tiles[sy]?.[sx]?.kind;
          const brush=bp.isOutdoors?silvaBrush:null;const startGround=floor.tiles[sy]?.[sx]?.silva?.ground;
          if (!targetKind || (!brush&&sameAsBrush(floor.tiles[sy][sx],activeTileBrush))) return bp;
          const queue: [number, number][] = [[sx, sy]];
          const seen = new Set<string>([`${sx},${sy}`]);
          while (queue.length > 0) {
            const [cx, cy] = queue.shift()!;
            floor.tiles[cy][cx] = brush?applySilvaBrush(floor.tiles[cy][cx],brush):{...brushTile(activeTileBrush),...(bp.isOutdoors&&floor.tiles[cy][cx].silva&&['floor','wall','bush_wall'].includes(activeTileBrush)?{silva:{...floor.tiles[cy][cx].silva!}}:{})};
            for (const [dx, dy] of [
              [0, -1],
              [1, 0],
              [0, 1],
              [-1, 0],
            ]) {
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) continue;
              const k = `${nx},${ny}`;
              if (seen.has(k) || floor.tiles[ny][nx].kind !== targetKind || brush&&floor.tiles[ny][nx].silva?.ground!==startGround) continue;
              seen.add(k);
              queue.push([nx, ny]);
            }
          }
          return serializeFloorToBlueprint(floor, bp.wallKind, bp.proceduralZone);
        });
      } else {
        mutateActiveCaveRoom((room) => {
          const target = room.rows[sy]?.[sx];
          if (!target || target === activeCaveBrush) return room;
          const grid = room.rows.map((r) => r.split(''));
          const queue: [number, number][] = [[sx, sy]];
          const seen = new Set<string>([`${sx},${sy}`]);
          while (queue.length > 0) {
            const [cx, cy] = queue.shift()!;
            grid[cy][cx] = activeCaveBrush;
            for (const [dx, dy] of [
              [0, -1],
              [1, 0],
              [0, 1],
              [-1, 0],
            ]) {
              const nx = cx + dx;
              const ny = cy + dy;
              if (nx < 0 || ny < 0 || nx >= 16 || ny >= 16) continue;
              const k = `${nx},${ny}`;
              if (seen.has(k) || grid[ny][nx] !== target) continue;
              seen.add(k);
              queue.push([nx, ny]);
            }
          }
          return { ...room, rows: grid.map((r) => r.join('')) };
        });
      }
    },
    [mode, mutateActiveFloor, mutateActiveCaveRoom, activeTileBrush, activeCaveBrush,silvaBrush]
  );

  const handleEyedropper = useCallback(
    (x: number, y: number) => {
      if (mode === 'floors' && activeFloorBp) {
        const floor = buildFloorFromBlueprint(activeFloorBp);
        const t = floor.tiles[y]?.[x];
        if (t) {
          setActiveTileBrush(t.kind);
          setSilvaBrush(t.silva?{type:'ground',ground:t.silva.ground,density:t.silva.density,pathWidth:t.silva.pathWidth,pathCurve:t.silva.pathCurve,bank:t.silva.bank}:null);
          setTool('brush');
        }
      } else if (mode === 'caveRooms' && activeCaveRoom) {
        const ch = activeCaveRoom.rows[y]?.[x];
        if (ch === '#' || ch === '.' || ch === '~') {
          setActiveCaveBrush(ch);
          setTool('brush');
        }
      }
    },
    [mode, activeFloorBp, activeCaveRoom]
  );

  const handleSaveToRepo = useCallback(async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const endpoint = mode === 'floors' ? '/__editor/save-static-floors' : '/__editor/save-cave-rooms';
      const body = mode === 'floors' ? staticPack : cavePack;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Chyba zápisu');
      }
      if (mode === 'floors') {
        setShipped(staticPack);
        dropStaticDraft();
      }
      setDirty(false);
      setStatusMessage(`Uloženo do ${json.path}`);
    } catch {
      // Fallback: download JSON if running outside Vite dev server
      downloadJson(
        mode === 'floors' ? 'static-floors.json' : 'cave-rooms.json',
        mode === 'floors' ? staticPack : cavePack
      );
      setStatusMessage('Dev server neběží — JSON stažen do počítače');
    } finally {
      setSaving(false);
    }
  }, [mode, staticPack, cavePack]);

  /** Throws the browser draft away; "Zpět" still brings it back until the page is left. */
  const handleLoadShipped = () => {
    pushHistory();
    setStaticPack(structuredClone(shipped));
    setDirty(false);
    dropStaticDraft();
    setStatusMessage('Načtena mapa z repa, „Zpět“ vrátí tvé úpravy');
  };

  const handleOpenOldDraft = () => {
    if (!oldDraft) return;
    pushHistory();
    setStaticPack(oldDraft);
    setDirty(true);
    dropOldStaticDraft();
    setOldDraft(null);
    setStatusMessage('Otevřen starý koncept, „Jako v repu“ ho zahodí');
  };

  const handleDeleteOldDraft = () => {
    if (!window.confirm('Smazat starý koncept? Nejde to vrátit.')) return;
    dropOldStaticDraft();
    setOldDraft(null);
  };

  // Global desktop keyboard shortcuts
  useEffect(() => {
    if (surface) return; // the surface editor has its own keys
    const onKeyDown = (e: KeyboardEvent) => {
      const inInput = e.target instanceof HTMLElement && e.target.closest('input, textarea, select');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveToRepo();
        return;
      }
      if (inInput) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handleRedo();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'b') setTool('brush');
      else if (k === 'r') setTool('rect');
      else if (k === 'g') setTool('fill');
      else if (k === 'm' && mode === 'floors') setTool('roomStamp');
      else if (k === 'z' && mode === 'floors') setTool('roomZone');
      else if (k === 'n' && mode === 'floors') setTool('creature');
      else if (k === 'v') setTool('select');
      else if (k === 'i') setTool('eyedropper');
      else if (k === 'c') setTool('camera');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSaveToRepo, handleUndo, handleRedo, mode, surface]);

  const handleCreateNewFloor = (opts: CreateNewFloorOptions) => {
    pushHistory();
    const fresh = createNewFloorBlueprint(opts);
    setStaticPack((prev) => ({
      ...prev,
      floors: [...prev.floors, fresh].sort((a, b) => a.id - b.id),
    }));
    setActiveFloorId(fresh.id);
    setMode('floors');
    setShowNewFloorModal(false);
    setDirty(true);
    setStatusMessage(`Založeno Patro ${fresh.id}: ${fresh.name}`);
  };

  const handleDuplicateActiveFloor = (newId: FloorId, newName: string) => {
    if (!activeFloorBp) return;
    pushHistory();
    const copy: StaticFloorBlueprint = {
      ...structuredClone(activeFloorBp),
      id: newId,
      name: newName,
    };
    delete copy.proceduralZone;
    setStaticPack((prev) => ({
      ...prev,
      floors: [...prev.floors, copy].sort((a, b) => a.id - b.id),
    }));
    setActiveFloorId(newId);
    setMode('floors');
    setShowNewFloorModal(false);
    setDirty(true);
    setStatusMessage(`Zkopírováno jako Patro ${newId}`);
  };

  const handleDeleteFloor = (floorId: FloorId) => {
    if (CORE_PROTECTED_FLOOR_IDS.has(floorId)) return;
    pushHistory();
    setStaticPack((prev) => ({
      ...prev,
      floors: prev.floors.filter((f) => f.id !== floorId),
      enemies: prev.enemies.filter((e) => e.floor !== floorId),
      containers: prev.containers.filter((c) => c.floor !== floorId),
      ...(prev.crates && { crates: prev.crates.filter((c) => c.floor !== floorId) }),
    }));
    setActiveFloorId(1);
    setDirty(true);
    setStatusMessage(`Patro ${floorId} bylo odstraněno`);
  };

  const handlePlaceCreature = (x: number, y: number) => {
    if(isInfillProjection(activeFloorBp,x,y)){setStatusMessage('K4 patří studničním chodbám (P4). Zde je jen jejich projekce.');return;}
    const placed = placeCreature(staticPack, activeFloorId, creatureBrush, x, y);
    setStatusMessage(placed.message);
    if (!placed.pack) return;
    pushHistory();
    setStaticPack(placed.pack);
    setDirty(true);
  };

  const mutateCrates = (change: (crates: EnemyCrate[]) => EnemyCrate[]) => {
    pushHistory();
    setStaticPack((prev) => ({ ...prev, crates: change(prev.crates ?? []) }));
    setDirty(true);
  };

  const handleStampRoom = (cx: number, cy: number) => {
    mutateActiveFloor((bp) => stampRoomOnBlueprint(bp, activeRoomStamp, cx, cy, true));
    setStatusMessage(`Vložena šablona: ${activeRoomStamp.label}`);
  };

  const handleAddRoomZone = (x0: number, y0: number, x1: number, y1: number) => {
    const rx0 = Math.min(x0, x1);
    const ry0 = Math.min(y0, y1);
    const rx1 = Math.max(x0, x1);
    const ry1 = Math.max(y0, y1);
    mutateActiveFloor((bp) => {
      const existing = bp.rooms ? [...bp.rooms] : [];
      const idx = existing.length + 1;
      const fresh: FloorRoomZone = {
        id: `room_${bp.id}_${Date.now().toString(36).slice(-4)}_${idx}`,
        name: `Místnost ${idx}`,
        color: ROOM_ZONE_COLORS[(idx - 1) % ROOM_ZONE_COLORS.length],
        x0: rx0,
        y0: ry0,
        x1: rx1,
        y1: ry1,
      };
      return { ...bp, rooms: [...existing, fresh] };
    });
    setStatusMessage(`Označena zóna místnosti (${rx1 - rx0 + 1}×${ry1 - ry0 + 1})`);
  };

  const handleLinkPortalBidirectional = (
    fromX: number,
    fromY: number,
    toFloorId: FloorId,
    toX: number,
    toY: number,
    toDir: Direction,
    label?: string
  ) => {
    if (!activeFloorBp) return;
    if(isInfillProjection(activeFloorBp,fromX,fromY)||isInfillProjection(staticPack.floors.find(f=>f.id===toFloorId),toX,toY)){setStatusMessage('Do projekce K4 nelze umístit portál.');return;}
    pushHistory();
    setStaticPack((prev) =>
      linkPortalsBidirectional(prev, activeFloorBp.id, fromX, fromY, toFloorId, toX, toY, {
        toDir,
        forwardLabel: label,
      })
    );
    setDirty(true);
    setStatusMessage(`Obousměrně propojeno Patro ${activeFloorBp.id} ↔ Patro ${toFloorId}`);
  };

  const handlePlaytestFromHere = async () => {
    if (!activeFloorBp) return;
    if(isInfillProjection(activeFloorBp,camera.x,camera.y)){setStatusMessage('Playtest K4 začni před studnou nebo na studniční straně původní spojky.');return;}
    writeStaticDraft(staticPack, shipped);
    if (dirty) {
      try {
        await fetch('/__editor/save-static-floors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(staticPack),
        });
      } catch {
        // Static hosting (GitHub Pages) will read the draft from localStorage via &draft=1
      }
    }
    const url = `./?playtest=${activeFloorBp.id},${camera.x},${camera.y},${camera.dir}&draft=1`;
    window.location.href = url;
  };

  const handleAddCaveRoom = () => {
    const idx = cavePack.rooms.length + 1;
    const id = `custom_room_${idx}`;
    const blankRow = '################';
    const midRow = '####........####';
    const rows = Array.from({ length: 16 }, (_, y) => (y >= 4 && y <= 11 ? midRow : blankRow));
    const fresh: CaveRoomBlueprint = {
      id,
      name: `Nová místnost #${idx}`,
      anchor: [7, 7],
      note: {
        title: `Nová místnost #${idx}`,
        body: 'Popis nového statického prostoru v podzemí.',
      },
      rows,
    };
    pushHistory();
    setCavePack((prev) => ({ ...prev, rooms: [...prev.rooms, fresh] }));
    setActiveRoomId(id);
    setDirty(true);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?.schemaVersion === 1 && Array.isArray(parsed.floors)) {
          pushHistory();
          setStaticPack(parsed);
          setMode('floors');
          setDirty(true);
          setStatusMessage('Načten soubor static-floors.json');
        } else if (parsed?.schemaVersion === 1 && Array.isArray(parsed.rooms)) {
          pushHistory();
          setCavePack(parsed);
          setMode('caveRooms');
          setDirty(true);
          setStatusMessage('Načten soubor cave-rooms.json');
        } else {
          setStatusMessage('Neznámý formát JSON souboru');
        }
      } catch {
        setStatusMessage('Chyba čtení JSON souboru');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const enemyAtCell = useMemo(
    () =>
      selectedCell && activeFloorBp
        ? floorEnemies.find((e) => e.x === selectedCell.x && e.y === selectedCell.y) ?? null
        : null,
    [selectedCell, activeFloorBp, floorEnemies]
  );

  const containerAtCell = useMemo(
    () =>
      selectedCell && activeFloorBp
        ? floorContainers.find((c) => c.x === selectedCell.x && c.y === selectedCell.y) ?? null
        : null,
    [selectedCell, activeFloorBp, floorContainers]
  );

  const toolButtons: { id: EditorTool; label: string; key: string; icon: React.ReactNode }[] = [
    { id: 'brush', label: 'Štětec', key: 'B', icon: <Paintbrush size={14} /> },
    { id: 'rect', label: 'Obdélník', key: 'R', icon: <Square size={14} /> },
    { id: 'fill', label: 'Výplň', key: 'G', icon: <PaintBucket size={14} /> },
    ...(mode === 'floors'
      ? [
          { id: 'roomStamp' as EditorTool, label: 'Šablona', key: 'M', icon: <LayoutGrid size={14} /> },
          { id: 'roomZone' as EditorTool, label: 'Zóna', key: 'Z', icon: <Tag size={14} /> },
          { id: 'creature' as EditorTool, label: 'Nepřátelé', key: 'N', icon: <Skull size={14} /> },
        ]
      : []),
    { id: 'select', label: 'Výběr', key: 'V', icon: <MousePointer2 size={14} /> },
    { id: 'eyedropper', label: 'Kapátko', key: 'I', icon: <Pipette size={14} /> },
    { id: 'camera', label: '3D kamera', key: 'C', icon: <Camera size={14} /> },
  ];

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#110d0a] text-[#e8dcc4]">
      {/* Clean 3-Zone Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-8 border-b border-[#c5a059]/30 bg-[#17120e] px-5">
        <span className="font-display text-sm font-semibold tracking-wider text-[#f3e4c6] whitespace-nowrap shrink-0">
          Subterraneum · Map Builder
        </span>

        <nav className="flex items-center gap-5 text-xs overflow-x-auto min-w-0">
          <button
            type="button"
            onClick={() => { setMode('floors'); setSurface(false); setInteriors(false); }}
            className={`cursor-pointer pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
              !interiors && !surface && mode === 'floors'
                ? 'border-b border-[#c5a059] font-semibold text-[#f5e6c8]'
                : 'text-[#a8987f] hover:text-[#e8dcc4]'
            }`}
          >
            Statická patra
          </button>
          <button
            type="button"
            onClick={() => { setMode('caveRooms'); setSurface(false); setInteriors(false); }}
            className={`cursor-pointer pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
              !interiors && !surface && mode === 'caveRooms'
                ? 'border-b border-[#c5a059] font-semibold text-[#f5e6c8]'
                : 'text-[#a8987f] hover:text-[#e8dcc4]'
            }`}
          >
            Jeskynní místnosti 16×16
          </button>
          <button
            type="button"
            data-testid="tab-surface"
            onClick={() => {setSurface(true);setInteriors(false);}}
            className={`cursor-pointer pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
              surface && !interiors
                ? 'border-b border-[#c5a059] font-semibold text-[#f5e6c8]'
                : 'text-[#a8987f] hover:text-[#e8dcc4]'
            }`}
          >
            Povrch
          </button>
          <button type="button" data-testid="tab-cella" onClick={()=>{setInteriors(true);setSurface(false);}}
            className={`cursor-pointer pb-0.5 whitespace-nowrap ${interiors?'border-b border-[#c5a059] font-semibold text-[#f5e6c8]':'text-[#a8987f] hover:text-[#e8dcc4]'}`}>Cella · Interiéry</button>
          <a
            href="./"
            className="flex items-center gap-1 text-[#a8987f] hover:text-[#e8dcc4] whitespace-nowrap shrink-0"
          >
            Otevřít hru <ExternalLink size={12} />
          </a>
        </nav>

        {!surface && !interiors && (
        <div className="flex items-center gap-3 shrink-0">
            {statusMessage && (
              <span className="text-xs text-[#c5a059] whitespace-nowrap">{statusMessage}</span>
            )}
            <button
              type="button"
              onClick={() => void handleSaveToRepo()}
              disabled={saving}
              data-testid="save-to-repo-btn"
              className="flex cursor-pointer items-center gap-1.5 border border-[#c5a059] bg-[#6e241b] px-4 py-1.5 text-xs font-medium text-[#f7ecd7] transition-colors hover:bg-[#822c21] whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Save size={13} />
              {saving ? 'Ukládám...' : dirty ? 'Uložit do repa *' : 'Uložit do repa'}
            </button>
          </div>
        )}
      </header>

      {interiors ? <CellaEditor/> : surface ? <PrecinctEditor scrub={scrub} /> : (<>
      {/* Secondary Workspace Toolbar (map selector, new floor, ghost overlay, undo/redo, import/export) */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-[#c5a059]/20 bg-[#130f0c] px-4 text-xs">
        <div className="flex items-center gap-2.5">
          {mode === 'floors' ? (
            <>
              <label className="flex items-center gap-2">
                <span className="text-[#a8987f]">Patro:</span>
                <select
                  value={activeFloorId}
                  onChange={(e) => setActiveFloorId(Number(e.target.value) as FloorId)}
                  data-testid="floor-selector"
                  className="border border-[#c5a059]/35 bg-[#1a1410] px-2.5 py-1 text-xs text-[#f0e2c8]"
                >
                  {staticPack.floors.map((f) => (
                    <option key={f.id} value={f.id}>
                      Patro {f.id}: {f.name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => setShowNewFloorModal(true)}
                data-testid="new-floor-btn"
                className="flex cursor-pointer items-center gap-1 border border-[#c5a059]/45 bg-[#241b14] px-2.5 py-1 text-xs font-medium text-[#f3e3c2] hover:border-[#c5a059] hover:bg-[#2f2319] whitespace-nowrap"
              >
                <Plus size={13} /> Nové patro
              </button>

              <label className="flex items-center gap-2 border-l border-[#c5a059]/20 pl-3">
                <Layers size={13} className="text-[#8fc2e6]" />
                <span className="text-[#a8987f]">Průsvit patra:</span>
                <select
                  value={String(ghostFloorId)}
                  onChange={(e) =>
                    setGhostFloorId(e.target.value === 'none' ? 'none' : (Number(e.target.value) as FloorId))
                  }
                  data-testid="ghost-floor-selector"
                  className="border border-[#c5a059]/30 bg-[#1a1410] px-2 py-1 text-xs text-[#cfe3f2]"
                >
                  <option value="none">Vypnuto</option>
                  {staticPack.floors
                    .filter((f) => f.id !== activeFloorId)
                    .map((f) => (
                      <option key={f.id} value={String(f.id)}>
                        Patro {f.id} ({f.name})
                      </option>
                    ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label className="flex items-center gap-2">
                <span className="text-[#a8987f]">Místnost 16×16:</span>
                <select
                  value={activeRoomId}
                  onChange={(e) => setActiveRoomId(e.target.value)}
                  data-testid="room-selector"
                  className="border border-[#c5a059]/35 bg-[#1a1410] px-2.5 py-1 text-xs text-[#f0e2c8]"
                >
                  {cavePack.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.id})
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={handleAddCaveRoom}
                className="flex cursor-pointer items-center gap-1 border border-[#c5a059]/40 bg-[#221a14] px-2.5 py-1 text-xs text-[#f0e2c8] hover:border-[#c5a059]"
              >
                <Plus size={13} /> Nová místnost
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStackRef.current.length === 0}
            className="flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/25 bg-[#1b1510] px-2.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059] disabled:opacity-40"
            title="Zpět (Ctrl+Z)"
          >
            <Undo2 size={13} /> Zpět
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStackRef.current.length === 0}
            className="flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/25 bg-[#1b1510] px-2.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059] disabled:opacity-40"
            title="Znovu (Ctrl+Y)"
          >
            <Redo2 size={13} /> Znovu
          </button>

          <span className="mx-1 h-4 w-px bg-[#c5a059]/20" aria-hidden="true" />

          {mode === 'floors' && (
            <button
              type="button"
              onClick={handleLoadShipped}
              disabled={!changed}
              data-testid="load-shipped-btn"
              className="flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/25 bg-[#1b1510] px-2.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059] disabled:opacity-40"
              title="Zahodit koncept v prohlížeči a načíst mapu z repa"
            >
              <RotateCcw size={12} /> Jako v repu
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/25 bg-[#1b1510] px-2.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059]"
          >
            <Upload size={12} /> Import
          </button>
          <button
            type="button"
            onClick={() =>
              downloadJson(
                mode === 'floors' ? 'static-floors.json' : 'cave-rooms.json',
                mode === 'floors' ? staticPack : cavePack
              )
            }
            className="flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/25 bg-[#1b1510] px-2.5 text-[11px] text-[#dcd0b8] hover:border-[#c5a059]"
          >
            <Download size={12} /> Export JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>
      </div>

      {mode === 'floors' && oldDraft && (
        <div data-testid="old-draft-bar" className="flex shrink-0 items-center gap-3 border-b border-[#c5a059]/30 bg-[#2a1d12] px-4 py-1.5 text-xs text-[#f0e2c8]">
          <span>Vidíš mapu z repa. V prohlížeči zůstal starší koncept, novější úpravy mapy v něm chybí.</span>
          <button type="button" onClick={handleOpenOldDraft} data-testid="old-draft-open" className="cursor-pointer border border-[#c5a059]/40 px-2.5 py-0.5 hover:border-[#c5a059]">Otevřít starý koncept</button>
          <button type="button" onClick={handleDeleteOldDraft} data-testid="old-draft-delete" className="cursor-pointer border border-[#c5a059]/40 px-2.5 py-0.5 hover:border-[#c5a059]">Smazat ho</button>
        </div>
      )}

      {/* Main 3-Column Desktop Workbench */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT SIDEBAR: Tools, Layers & Tile Palette */}
        <aside className="flex w-[264px] shrink-0 flex-col border-r border-[#c5a059]/25 bg-[#16110d]">
          {/* Tool Buttons */}
          <div className="border-b border-[#c5a059]/20 p-3">
            <div className="mb-2 text-[11px] font-medium text-[#b5a389]">Nástroje</div>
            <div className="grid grid-cols-2 gap-1.5">
              {toolButtons.map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setTool(tb.id)}
                  className={`flex cursor-pointer items-center justify-between border px-2.5 py-1.5 text-xs transition-colors ${
                    tool === tb.id
                      ? 'border-[#c5a059] bg-[#302318] text-[#f7e7c6]'
                      : 'border-[#c5a059]/20 bg-[#120e0b] text-[#bfb097] hover:border-[#c5a059]/50 hover:text-[#f0e2c8]'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {tb.icon}
                    <span>{tb.label}</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#9c8b73]">{tb.key}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Palette */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {mode === 'floors' ? (
              <div className="space-y-4">
                {tool === 'creature' && <CreaturePanel brush={creatureBrush} onBrush={setCreatureBrush} />}
                {/* Room Stamp Picker (visible when Šablona tool is active) */}
                {tool === 'roomStamp' && (
                  <div className="border border-[#c5a059]/35 bg-[#1b1510] p-2.5">
                    <div className="mb-1.5 text-[11px] font-medium text-[#f0ddb8]">
                      Šablona místnosti (klikni do mapy)
                    </div>
                    <div className="space-y-1">
                      {ROOM_STAMP_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setActiveRoomStampId(preset.id)}
                          className={`flex w-full cursor-pointer items-center justify-between border px-2 py-1.5 text-left text-[11px] ${
                            activeRoomStampId === preset.id
                              ? 'border-[#c5a059] bg-[#302318] text-[#f7e7c6]'
                              : 'border-[#c5a059]/18 bg-[#120e0b] text-[#cfc1a8] hover:border-[#c5a059]/45'
                          }`}
                        >
                          <div>
                            <div className="font-medium">{preset.label}</div>
                            <div className="text-[10px] text-[#9c8b73]">{preset.subtitle}</div>
                          </div>
                          <span
                            className="h-3 w-3 shrink-0 border border-black/50"
                            style={{ backgroundColor: preset.color }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {tool === 'roomZone' && (
                  <div className="border border-[#c5a059]/35 bg-[#1b1510] p-2.5 text-[11px] text-[#cfc1a8]">
                    Tažením myši po mapě vyznač obdélník pojmenované místnosti. Názvy pak upravíš v záložce{' '}
                    <b className="text-[#f5e6c8]">Patro</b>.
                  </div>
                )}

                {activeFloorBp?.isOutdoors&&<SilvaBrushPanel brush={silvaBrush}
                  hasForest={Object.values(activeFloorBp.tileProps??{}).some(p=>!!p.silva)}
                  canAppendArboretum={activeFloorBp.id===0&&activeFloorBp.rows.length===16&&activeFloorBp.rows[0]?.length===9}
                  onArboretum={activeFloorBp.rooms?.some(r=>r.id==='silva_arboretum')?()=>{setCamera({x:4,y:16,dir:2});setSelectedCell({x:4,y:16});}:undefined}
                  onBrush={b=>{setSilvaBrush(b);if(!['brush','rect','fill'].includes(tool))setTool('brush');}}
                  onGo={()=>{const found=Object.entries(activeFloorBp.tileProps??{}).find(([key,p])=>p.silva?.ground==='path'&&p.kind!=='wall'&&activeFloorBp.rows[+key.split(',')[1]]?.[+key.split(',')[0]]!== '#');if(found){const [x,y]=found[0].split(',').map(Number);setCamera({x,y,dir:2});setSelectedCell({x,y});}}}
                  onAppend={()=>{const next=appendSilvaBlueprint(activeFloorBp);if(next===activeFloorBp){setStatusMessage('Ukázkový les / arboretum lze připojit pouze k původnímu Kraji nebo nezměněnému lesu SILVA. Vlastní mapu ponecháváme beze změny.');return;}pushHistory();const previouslyForest=activeFloorBp.rows.length===16;mutateActiveFloor(()=>next);const x=previouslyForest?4:6,y=previouslyForest?16:7;setCamera({x,y,dir:2});setSelectedCell({x,y});}}
                />}
                {(
                  [
                    ['architecture', 'Stavba a průchody'],
                    ['hazards', 'Prostředí a překážky'],
                    ['interactive', 'Interaktivní body'],
                    ['transitions', 'Schody a přechody pater'],
                  ] as const
                ).map(([group, title]) => (
                  <div key={group}>
                    <div className="mb-1.5 text-[11px] font-medium text-[#b5a389]">{title}</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[...TILE_PALETTE.filter((item) => item.group === group), ...(group === 'architecture' && !activeFloorBp?.isOutdoors ? [{ ...CAT_HOLE, kind: CAT_HOLE.brush }] : [])].map((item) => {
                        const active =
                          (!silvaBrush||!activeFloorBp?.isOutdoors) && activeTileBrush === item.kind &&
                          tool !== 'select' &&
                          tool !== 'camera' &&
                          tool !== 'roomStamp' &&
                          tool !== 'roomZone';
                        return (
                          <button
                            key={item.kind}
                            type="button"
                            onClick={() => {
                              setSilvaBrush(null);setActiveTileBrush(item.kind);
                              if (
                                tool === 'select' ||
                                tool === 'eyedropper' ||
                                tool === 'camera' ||
                                tool === 'roomStamp' ||
                                tool === 'roomZone' ||
                                tool === 'creature'
                              ) {
                                setTool('brush');
                              }
                            }}
                            className={`flex cursor-pointer items-center gap-2 border px-2 py-1.5 text-left text-[11px] transition-colors ${
                              active
                                ? 'border-[#c5a059] bg-[#2f2217] text-[#f7e7c6]'
                                : 'border-[#c5a059]/18 bg-[#120e0b] text-[#cfc1a8] hover:border-[#c5a059]/45'
                            }`}
                            title={item.label}
                          >
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center border font-mono text-[11px] font-semibold"
                              style={{
                                backgroundColor: item.fill,
                                borderColor: item.stroke,
                                color: item.textColor,
                              }}
                            >
                              {item.glyph}
                            </span>
                            <span className="truncate">{item.short}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="mb-1.5 text-[11px] font-medium text-[#b5a389]">Štětec jeskynní místnosti</div>
                {CAVE_CELL_BRUSHES.map((b) => (
                  <button
                    key={b.char}
                    type="button"
                    onClick={() => {
                      setActiveCaveBrush(b.char);
                      if (tool === 'select' || tool === 'eyedropper' || tool === 'camera') setTool('brush');
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2.5 border px-2.5 py-2 text-xs ${
                      activeCaveBrush === b.char
                        ? 'border-[#c5a059] bg-[#2f2217] text-[#f7e7c6]'
                        : 'border-[#c5a059]/20 bg-[#120e0b] text-[#cfc1a8] hover:border-[#c5a059]/50'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center border font-mono text-xs"
                      style={{ backgroundColor: b.fill, borderColor: b.stroke }}
                    >
                      {b.glyph}
                    </span>
                    <span>{b.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Layer visibility switches */}
          <div className="border-t border-[#c5a059]/20 p-3 text-[11px]">
            <div className="mb-1.5 font-medium text-[#b5a389]">Zobrazení vrstev</div>
            <div className="grid grid-cols-2 gap-1.5 text-[#cfc1a8]">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={layers.grid}
                  onChange={(e) => setLayers((l) => ({ ...l, grid: e.target.checked }))}
                />
                <span>Mřížka</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={layers.entities}
                  onChange={(e) => setLayers((l) => ({ ...l, entities: e.target.checked }))}
                />
                <span>Nepřátelé</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={layers.notesAndLoot}
                  onChange={(e) => setLayers((l) => ({ ...l, notesAndLoot: e.target.checked }))}
                />
                <span>Nápisy & kořist</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={layers.proceduralZone}
                  onChange={(e) => setLayers((l) => ({ ...l, proceduralZone: e.target.checked }))}
                />
                <span>Dynamická zóna</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={layers.rooms}
                  onChange={(e) => setLayers((l) => ({ ...l, rooms: e.target.checked }))}
                />
                <span>Místnosti</span>
              </label>
            </div>
          </div>
        </aside>

        {/* CENTER: Interactive 2D Tilemap Canvas */}
        <main className="min-w-0 flex-1">
          <MapCanvas2D
            mode={mode}
            floorBp={activeFloorBp}
            ghostFloor={ghostFloor}
            enemies={floorEnemies}
            crates={floorCrates}
            onPlaceCreature={handlePlaceCreature}
            containers={floorContainers}
            caveRoom={activeCaveRoom}
            tool={tool}
            activeRoomStamp={activeRoomStamp}
            layers={layers}
            selectedCell={selectedCell}
            camera={camera}
            onStrokeStart={pushHistory}
            onPaintCell={handlePaintCell}
            onPaintRect={handlePaintRect}
            onStampRoom={handleStampRoom}
            onAddRoomZone={handleAddRoomZone}
            onFloodFill={handleFloodFill}
            onSelectCell={(x, y) => setSelectedCell({ x, y })}
            onEyedropper={handleEyedropper}
            onPlaceCamera={(x, y) => setCamera((c) => ({ ...c, x, y }))}
          />
        </main>

        {/* RIGHT PANEL: Live 3D WebGL Preview + Inspector & Validator */}
        <aside className="flex w-[388px] shrink-0 flex-col border-l border-[#c5a059]/25 bg-[#16110d]">
          <Live3DPreview
            mode={mode}
            floorBp={activeFloorBp}
            allFloorBps={staticPack.floors}
            enemies={staticPack.enemies}
            crates={staticPack.crates ?? []}
            containers={staticPack.containers}
            caveRoom={activeCaveRoom}
            camera={camera}
            onMoveCamera={setCamera}
            onPlaytestFromHere={() => void handlePlaytestFromHere()}
          />
          {selectedCell&&isInfillProjection(activeFloorBp,selectedCell.x,selectedCell.y)&&mode==='floors'&&(
            <p className="px-3 py-2 text-xs text-[#c5a059]">K4 · projekce studničních chodeb. Geometrii a obsah upravuj na P4.</p>
          )}
          <InspectorPanel
            mode={mode}
            floorBp={activeFloorBp}
            allFloors={staticPack.floors}
            caveRoom={activeCaveRoom}
            selectedCell={selectedCell}
            enemyAtCell={enemyAtCell}
            crateAtCell={floorCrates.find((c) => c.x === selectedCell?.x && c.y === selectedCell?.y) ?? null}
            onUpdateCrate={(updated) => {if(!isInfillProjection(staticPack.floors.find(f=>f.id===updated.floor),updated.x,updated.y))mutateCrates((all) => all.map((c) => (c.id === updated.id ? updated : c)));}}
            onDeleteCrate={(id) => mutateCrates((all) => all.filter((c) => c.id !== id))}
            containerAtCell={containerAtCell}
            issues={validation.issues}
            stats={validation.stats}
            caveOpenCount={validation.caveOpenCount}
            onUpdateTile={handleUpdateTile}
            onUpdateFloorMeta={(patch) => {
              pushHistory();
              mutateActiveFloor((bp) => ({ ...bp, ...patch }));
            }}
            onResizeFloor={(w, h) => {
              pushHistory();
              mutateActiveFloor((bp) => resizeFloorBlueprint(bp, w, h));
            }}
            onSetFloorEntry={(which, x, y, dir) => {
              pushHistory();
              mutateActiveFloor((bp) => ({ ...bp, [which]: { x, y, dir } }));
            }}
            onLinkPortalBidirectional={handleLinkPortalBidirectional}
            onJumpToFloorCell={(targetFloorId, x, y) => {
              setActiveFloorId(targetFloorId);
              setTimeout(() => {
                setSelectedCell({ x, y });
                setCamera((c) => ({ ...c, x, y }));
              }, 0);
            }}
            onUpdateRoomZones={(rooms) => {
              pushHistory();
              mutateActiveFloor((bp) => ({ ...bp, rooms }));
            }}
            onOpenNewFloorModal={() => setShowNewFloorModal(true)}
            onDeleteFloor={handleDeleteFloor}
            onUpdateEnemy={(updated) => {
              if(isInfillProjection(staticPack.floors.find(f=>f.id===updated.floor),updated.x,updated.y))return;
              pushHistory();
              setStaticPack((prev) => ({
                ...prev,
                enemies: prev.enemies.map((e) => (e.id === updated.id ? updated : e)),
              }));
              setDirty(true);
            }}
            onDeleteEnemy={(id) => {
              pushHistory();
              setStaticPack((prev) => ({
                ...prev,
                enemies: prev.enemies.filter((e) => e.id !== id),
              }));
              setDirty(true);
            }}
            onAddEnemyAtCell={(species: SpeciesId, x: number, y: number) => {
              if (!activeFloorBp || isInfillProjection(activeFloorBp,x,y)) return;
              pushHistory();
              const fresh = createEnemyPreset(
                species,
                activeFloorBp.id,
                x,
                y,
                String(staticPack.enemies.length + 1)
              );
              setStaticPack((prev) => ({ ...prev, enemies: [...prev.enemies, fresh] }));
              setDirty(true);
            }}
            onUpdateContainer={(updated: WorldContainer) => {
              if(isInfillProjection(staticPack.floors.find(f=>f.id===updated.floor),updated.x,updated.y))return;
              pushHistory();
              setStaticPack((prev) => ({
                ...prev,
                containers: prev.containers.map((c) => (c.id === updated.id ? updated : c)),
              }));
              setDirty(true);
            }}
            onDeleteContainer={(id: string) => {
              pushHistory();
              setStaticPack((prev) => ({
                ...prev,
                containers: prev.containers.filter((c) => c.id !== id),
              }));
              setDirty(true);
            }}
            onAddContainerAtCell={(x: number, y: number) => {
              if (!activeFloorBp || isInfillProjection(activeFloorBp,x,y)) return;
              pushHistory();
              const id = `container_${activeFloorBp.id}_${x}_${y}_${staticPack.containers.length + 1}`;
              const fresh: WorldContainer = {
                id,
                kind: 'corpse',
                label: 'Tělo: Neznámý poutník',
                subtitle: 'Zůstalo po něm jen pár věcí.',
                floor: activeFloorBp.id,
                x,
                y,
                items: [{ id: `${id}_0`, item: 'grose', amount: 5 }],
                looted: false,
              };
              setStaticPack((prev) => ({ ...prev, containers: [...prev.containers, fresh] }));
              setDirty(true);
            }}
            onUpdateCaveRoom={(updater) => {
              pushHistory();
              mutateActiveCaveRoom(updater);
            }}
            onJumpToCell={(x, y) => {
              setSelectedCell({ x, y });
              setCamera((c) => ({ ...c, x, y }));
            }}
          />
        </aside>
      </div>

      </>)}
      {showNewFloorModal && (
        <NewFloorModal
          existingFloors={staticPack.floors}
          activeFloorBp={activeFloorBp}
          onClose={() => setShowNewFloorModal(false)}
          onCreate={handleCreateNewFloor}
          onDuplicateActive={handleDuplicateActiveFloor}
        />
      )}
    </div>
  );
};
