import { holeAxis } from './catWays';
import {validSilva, silvaSampleTile, SILVA_ORIGINAL_ROWS, SILVA_EXTENSION_ROWS, SILVA_ARBORETUM_ROWS, silvaArboretumTile, type SilvaTile} from './silvaData';
import {crateLabel,type EnemyCrate} from './enemyCrates';
import {itemName,type ItemId} from './itemCatalog';
import {isSpider,planSpiderNest,linkStaticSpiders,type SpiderNestDraft} from './spiderNest';
/**
 * Single Source of Truth for static floor blueprints (Floors 0, 1, 2)
 * and authored 16x16 cave room templates (Floor 3).
 *
 * Pure TypeScript: shared identically between the runtime game engine,
 * unit tests, and the desktop Map Builder (/editor.html).
 */
import type {
  Direction,
  DungeonEnemy,
  DungeonTile,
  FloorId,
  FloorMap,
  FloorRoomZone,
  FloorVisualTheme,
  LootEntry,
  TileKind,
  TileNote,
  TilePortal,
  WorldContainer,
} from './types';

export interface TileLootBlueprint {
  id: string;
  label: string;
  items: LootEntry[];
}

export interface TileBlueprintProps {
  kind?: TileKind;
  silva?: SilvaTile;
  note?: TileNote;
  loot?: TileLootBlueprint;
  portal?: TilePortal;
  lockDc?: number;
  lockKey?: ItemId;
  looseBrick?: true;
  catHole?: true;
  barred?: true;
  barFrom?: Direction;
  catLever?: string;
  lamp?: true;
  secretDc?: number;
}

export interface ProceduralZoneRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface StaticFloorBlueprint {
  id: FloorId;
  name: string;
  subtitle: string;
  era: string;
  isOutdoors: boolean;
  visualTheme?: FloorVisualTheme;
  wallKind: 'wall' | 'bush_wall';
  rows: string[];
  legend?: Record<string, TileKind>;
  tileProps?: Record<string, TileBlueprintProps>;
  entryFromAbove?: { x: number; y: number; dir: Direction };
  entryFromBelow?: { x: number; y: number; dir: Direction };
  proceduralZone?: ProceduralZoneRect;
  rooms?: FloorRoomZone[];
}

export interface StaticFloorsPack {
  schemaVersion: 1;
  floors: StaticFloorBlueprint[];
  enemies: DungeonEnemy[];
  containers: WorldContainer[];
  /** Boxed enemies; missing in packs made before them. */
  crates?: EnemyCrate[];
}

export interface CaveRoomBlueprint {
  id: string;
  name: string;
  anchor: [number, number];
  note: { title: string; body: string };
  /** 16 rows of 16 characters: '#' = rock wall, '.' = carved floor, '~' = water */
  rows: string[];
  spiderNest?: SpiderNestDraft;
}

export interface CaveRoomsPack {
  schemaVersion: 1;
  rooms: CaveRoomBlueprint[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  message: string;
  floorId?: FloorId;
  roomId?: string;
  x?: number;
  y?: number;
}

export interface FloorStatsSummary {
  walkableTiles: number;
  enemies: number;
  containers: number;
  secrets: number;
  lockedDoors: number;
  antimonyCount: number;
  groseCount: number;
  totalXp: number;
}

/** Standard single-character ASCII encoding for readable Git diffs */
export const TILE_KIND_TO_CHAR: Partial<Record<TileKind, string>> = {
  wall: '#',
  bush_wall: '#',
  floor: '.',
  water: 'W',
  cave_pool: 'P',
  gas: 'G',
  door_locked: 'L',
  door_open: 'O',
  secret_wall: 'S',
  secret_open: 's',
  hatch_up: 'U',
  hatch_down: 'H',
  stairs_down: 'D',
  stairs_up: 'u',
  alcove: 'A',
  inscription: 'I',
  shrine: 'M',
  sealed_deep: 'X',
  breachable_wall: 'B',
  breach: 'b',
  breach_return: 'r',
  monastery_up: 'm',
  monastery_down: 'n',
  foculus_up: 'f',
};

export const CHAR_TO_TILE_KIND: Record<string, TileKind> = {
  '.': 'floor',
  W: 'water',
  P: 'cave_pool',
  G: 'gas',
  L: 'door_locked',
  O: 'door_open',
  S: 'secret_wall',
  s: 'secret_open',
  U: 'hatch_up',
  H: 'hatch_down',
  D: 'stairs_down',
  u: 'stairs_up',
  A: 'alcove',
  I: 'inscription',
  M: 'shrine',
  X: 'sealed_deep',
  B: 'breachable_wall',
  b: 'breach',
  r: 'breach_return',
  m: 'monastery_up',
  n: 'monastery_down',
  f: 'foculus_up',
};

function emptyExplored(w: number, h: number): boolean[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => false));
}

export function tileCoordKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function buildFloorFromBlueprint(bp: StaticFloorBlueprint): FloorMap {
  const height = bp.rows.length;
  const width = height > 0 ? bp.rows[0].length : 0;
  const legend = bp.legend ?? {};
  const propsMap = bp.tileProps ?? {};

  const tiles: DungeonTile[][] = bp.rows.map((row, y) =>
    row.split('').map((ch, x) => {
      let kind: TileKind;
      if (ch === '#') {
        kind = bp.wallKind;
      } else if (ch === '.') {
        kind = 'floor';
      } else if (legend[ch]) {
        kind = legend[ch];
      } else if (CHAR_TO_TILE_KIND[ch]) {
        kind = CHAR_TO_TILE_KIND[ch];
      } else {
        kind = 'floor';
      }

      const props = propsMap[tileCoordKey(x, y)];
      const tile: DungeonTile = { kind: props?.kind ?? kind };
      if (bp.isOutdoors && ['floor','wall','bush_wall'].includes(tile.kind) && validSilva(props?.silva)) tile.silva = { ...props.silva };
      if (props?.note) tile.note = { ...props.note };
      if (props?.loot) {
        tile.loot = {
          id: props.loot.id,
          label: props.loot.label,
          items: props.loot.items.map((it) => ({ ...it })),
          collected: false,
        };
      }
      if (props?.portal) {
        tile.portal = { ...props.portal };
      }
      if (typeof props?.lockDc === 'number') tile.lockDc = props.lockDc;
      if (props?.lockKey) tile.lockKey = props.lockKey;
      if (props?.looseBrick) tile.looseBrick = true;
      if (props?.catHole) tile.catHole = true;
      if (props?.barred) tile.barred = true;
      if (props?.barFrom !== undefined) tile.barFrom = props.barFrom;
      if (props?.catLever) tile.catLever = props.catLever;
      if (props?.lamp) tile.lamp = true;
      if (typeof props?.secretDc === 'number') tile.secretDc = props.secretDc;
      return tile;
    })
  );

  return {
    id: bp.id,
    name: bp.name,
    subtitle: bp.subtitle,
    era: bp.era,
    isOutdoors: bp.isOutdoors,
    ...(bp.visualTheme ? { visualTheme: bp.visualTheme } : {}),
    width,
    height,
    tiles,
    explored: emptyExplored(width, height),
    ...(bp.entryFromAbove ? { entryFromAbove: { ...bp.entryFromAbove } } : {}),
    ...(bp.entryFromBelow ? { entryFromBelow: { ...bp.entryFromBelow } } : {}),
    ...(bp.rooms && bp.rooms.length > 0 ? { rooms: bp.rooms.map((r) => ({ ...r })) } : {}),
  };
}

/**
 * Serializes a FloorMap (or edited tile grid) back into a clean, Git-diff-friendly
 * StaticFloorBlueprint. Preserves compact ASCII rows + minimal tileProps overrides.
 */
export function serializeFloorToBlueprint(
  floor: FloorMap,
  wallKind: 'wall' | 'bush_wall',
  proceduralZone?: ProceduralZoneRect
): StaticFloorBlueprint {
  const legend: Record<string, TileKind> = {};
  const tileProps: Record<string, TileBlueprintProps> = {};

  const rows: string[] = floor.tiles.map((row, y) =>
    row
      .map((tile, x) => {
        let ch = '.';
        if (tile.kind === wallKind) {
          ch = '#';
        } else {
          const mapped = TILE_KIND_TO_CHAR[tile.kind];
          if (mapped && mapped !== '#') {
            ch = mapped;
            if (ch !== '.') legend[ch] = tile.kind;
          } else {
            ch = '.';
          }
        }

        const props: TileBlueprintProps = {};
        if (floor.isOutdoors && ['floor','wall','bush_wall'].includes(tile.kind) && validSilva(tile.silva)) props.silva = {...tile.silva};
        // Store explicit kind override when tile kind cannot be represented by ASCII char (e.g. wall in bush_wall floor)
        const decodedKind =
          ch === '#' ? wallKind : ch === '.' ? 'floor' : legend[ch] ?? 'floor';
        if (decodedKind !== tile.kind) {
          props.kind = tile.kind;
        }
        if (tile.note) {
          props.note = {
            title: tile.note.title,
            ...(tile.note.latin ? { latin: tile.note.latin } : {}),
            body: tile.note.body,
            ...(tile.note.book ? { book: tile.note.book } : {}),
          };
        }
        if (tile.loot) {
          props.loot = {
            id: tile.loot.id,
            label: tile.loot.label,
            items: tile.loot.items.map((it) => ({ item: it.item, amount: it.amount })),
          };
        }
        if (tile.portal) {
          props.portal = {
            targetFloor: tile.portal.targetFloor,
            targetX: tile.portal.targetX,
            targetY: tile.portal.targetY,
            ...(tile.portal.targetDir !== undefined ? { targetDir: tile.portal.targetDir } : {}),
            ...(tile.portal.label ? { label: tile.portal.label } : {}),
            ...(tile.portal.narrative ? { narrative: tile.portal.narrative } : {}),
          };
        }
        if (typeof tile.lockDc === 'number') props.lockDc = tile.lockDc;
        if (tile.lockKey) props.lockKey = tile.lockKey;
        if (tile.looseBrick) props.looseBrick = true;
        if (tile.catHole && tile.kind === 'wall') props.catHole = true;
        if (tile.barred && tile.kind === 'door_locked') props.barred = true;
        if (tile.barred && tile.kind === 'door_locked' && tile.barFrom !== undefined) props.barFrom = tile.barFrom;
        if (tile.catLever && tile.kind === 'floor') props.catLever = tile.catLever;
        if (tile.lamp) props.lamp = true;
        if (typeof tile.secretDc === 'number') props.secretDc = tile.secretDc;

        if (Object.keys(props).length > 0) {
          tileProps[tileCoordKey(x, y)] = props;
        }
        return ch;
      })
      .join('')
  );

  return {
    id: floor.id,
    name: floor.name,
    subtitle: floor.subtitle,
    era: floor.era,
    isOutdoors: floor.isOutdoors,
    ...(floor.visualTheme ? { visualTheme: floor.visualTheme } : {}),
    wallKind,
    rows,
    ...(Object.keys(legend).length > 0 ? { legend } : {}),
    ...(Object.keys(tileProps).length > 0 ? { tileProps } : {}),
    ...(floor.entryFromAbove ? { entryFromAbove: { ...floor.entryFromAbove } } : {}),
    ...(floor.entryFromBelow ? { entryFromBelow: { ...floor.entryFromBelow } } : {}),
    ...(proceduralZone ? { proceduralZone: { ...proceduralZone } } : {}),
    ...(floor.rooms && floor.rooms.length > 0 ? { rooms: floor.rooms.map((r) => ({ ...r })) } : {}),
  };
}

export function cloneEnemies(enemies: DungeonEnemy[]): DungeonEnemy[] {
  return linkStaticSpiders(structuredClone(enemies));
}

export function cloneContainers(containers: WorldContainer[]): WorldContainer[] {
  return structuredClone(containers);
}

/** Converts a 16x16 CaveRoomBlueprint into the Uint8Array(256) mask consumed by worldLayout/generateV2. */
export function buildCaveRoomMask(room: CaveRoomBlueprint): Uint8Array {
  const mask = new Uint8Array(16 * 16);
  for (let y = 0; y < 16; y++) {
    const row = room.rows[y] ?? '';
    for (let x = 0; x < 16; x++) {
      const ch = row[x] ?? '#';
      mask[y * 16 + x] = ch === '#' ? 0 : 1;
    }
  }
  return mask;
}

/** Resize a StaticFloorBlueprint cleanly, padding new cells with its wallKind */
export function resizeFloorBlueprint(
  bp: StaticFloorBlueprint,
  newW: number,
  newH: number
): StaticFloorBlueprint {
  const w = Math.max(5, Math.min(32, Math.round(newW)));
  const h = Math.max(5, Math.min(32, Math.round(newH)));
  const floor = buildFloorFromBlueprint(bp);
  const tiles: DungeonTile[][] = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      if (y < floor.height && x < floor.width) {
        return structuredClone(floor.tiles[y][x]);
      }
      return { kind: bp.wallKind };
    })
  );
  const clampPos = (pos?: { x: number; y: number; dir: Direction }) =>
    pos ? { ...pos, x: Math.min(w - 1, Math.max(0, pos.x)), y: Math.min(h - 1, Math.max(0, pos.y)) } : undefined;
  const clampedRooms = floor.rooms
    ?.map((r) => ({
      ...r,
      x0: Math.min(w - 1, Math.max(0, r.x0)),
      y0: Math.min(h - 1, Math.max(0, r.y0)),
      x1: Math.min(w - 1, Math.max(0, r.x1)),
      y1: Math.min(h - 1, Math.max(0, r.y1)),
    }))
    .filter((r) => r.x1 >= r.x0 && r.y1 >= r.y0);
  return serializeFloorToBlueprint(
    {
      ...floor,
      width: w,
      height: h,
      tiles,
      explored: emptyExplored(w, h),
      entryFromAbove: clampPos(floor.entryFromAbove),
      entryFromBelow: clampPos(floor.entryFromBelow),
      rooms: clampedRooms,
    },
    bp.wallKind,
    bp.proceduralZone
  );
}

/** Solid wall tiles that cannot be walked through during BFS reachability */
function isTileEditorWalkable(kind: TileKind, includeLockedAndSecret: boolean): boolean {
  if (kind === 'wall' || kind === 'bush_wall' || kind === 'sealed_deep' || kind === 'breachable_wall' || kind === 'fixture' || kind === 'cave_pit' || kind === 'cave_pool' || kind === 'cave_rock') {
    return false;
  }
  if (!includeLockedAndSecret && (kind === 'door_locked' || kind === 'secret_wall')) {
    return false;
  }
  return true;
}

/** Computes reachability, structural sanity, portal integrity, and economy metrics for a static floor */
export function validateStaticFloor(
  bp: StaticFloorBlueprint,
  allEnemies: DungeonEnemy[],
  allContainers: WorldContainer[],
  allFloors?: StaticFloorBlueprint[],
  allCrates: EnemyCrate[] = []
): { issues: ValidationIssue[]; stats: FloorStatsSummary } {
  const floor = buildFloorFromBlueprint(bp);
  const issues: ValidationIssue[] = [];
  const floorEnemies = allEnemies.filter((e) => e.floor === bp.id);
  const floorContainers = allContainers.filter((c) => c.floor === bp.id);

  let walkableTiles = 0;
  let secrets = 0;
  let lockedDoors = 0;
  let antimonyCount = 0;
  let groseCount = 0;

  for (let y = 0; y < floor.height; y++) {
    for (let x = 0; x < floor.width; x++) {
      const t = floor.tiles[y][x];
      const rawSilva=bp.tileProps?.[tileCoordKey(x,y)]?.silva;
      if(rawSilva!==undefined&&(!bp.isOutdoors||!validSilva(rawSilva))) issues.push({severity:'error',floorId:bp.id,x,y,message:'Neplatný lesní materiál / model SILVA.'});
      if (isTileEditorWalkable(t.kind, true)) walkableTiles++;
      if (t.kind === 'secret_wall') secrets++;
      if (t.kind === 'door_locked') lockedDoors++;
      if (t.loot) {
        for (const it of t.loot.items) {
          if (it.item === 'antimony') antimonyCount += it.amount;
          if (it.item === 'grose') groseCount += it.amount;
        }
      }
    }
  }

  for (const e of floorEnemies) {
    for (const it of e.loot) {
      if (it.item === 'antimony') antimonyCount += it.amount;
      if (it.item === 'grose') groseCount += it.amount;
    }
  }
  for (const c of floorContainers) {
    for (const it of c.items) {
      if (it.item === 'antimony') antimonyCount += it.amount;
      if (it.item === 'grose') groseCount += it.amount;
    }
  }

  const totalXp = floorEnemies.reduce((sum, e) => sum + e.xpReward, 0);

  // Entry anchor check
  const start =
    floor.entryFromAbove ??
    floor.entryFromBelow ??
    (bp.id === 1 ? { x: 3, y: 8, dir: 0 as Direction } : undefined);

  if (!start) {
    issues.push({
      severity: 'error',
      floorId: bp.id,
      message: 'Patru chybí vstupní bod (entryFromAbove / entryFromBelow).',
    });
  } else {
    const startTile = floor.tiles[start.y]?.[start.x];
    if (!startTile || !isTileEditorWalkable(startTile.kind, false)) {
      issues.push({
        severity: 'error',
        floorId: bp.id,
        x: start.x,
        y: start.y,
        message: `Vstupní bod (${start.x}, ${start.y}) stojí na neprůchozí dlaždici.`,
      });
    } else {
      // BFS reachability allowing doors & secret walls (full floor connectivity)
      const visited = new Set<string>();
      const queue: [number, number][] = [[start.x, start.y]];
      visited.add(tileCoordKey(start.x, start.y));
      while (queue.length > 0) {
        const [cx, cy] = queue.shift()!;
        for (const [dx, dy] of [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) continue;
          const key = tileCoordKey(nx, ny);
          if (visited.has(key)) continue;
          if (!isTileEditorWalkable(floor.tiles[ny][nx].kind, true)) continue;
          visited.add(key);
          queue.push([nx, ny]);
        }
      }

      // Check stairs, hatches, alcoves, sealed_deep, enemies, containers are reachable
      for (let y = 0; y < floor.height; y++) {
        for (let x = 0; x < floor.width; x++) {
          const t = floor.tiles[y][x];
          if (
            t.kind === 'stairs_down' ||
            t.kind === 'stairs_up' ||
            t.kind === 'hatch_down' ||
            t.kind === 'hatch_up' ||
            t.kind === 'alcove' ||
            t.kind === 'shrine' ||
            t.kind === 'foculus_up' ||
            t.kind === 'monastery_up'
          ) {
            if (!visited.has(tileCoordKey(x, y))) {
              issues.push({
                severity: 'warning',
                floorId: bp.id,
                x,
                y,
                message: `Důležitá dlaždice „${t.kind}“ na (${x}, ${y}) není dosažitelná ze vstupu.`,
              });
            }
          }
          const wrong = (severity: 'error' | 'warning', message: string) => issues.push({ severity, floorId: bp.id, x, y, message });
          if (t.catHole && bp.isOutdoors) wrong('error', `Kočičí díra na (${x}, ${y}) je venku. Vede jen kamennou zdí uvnitř.`);
          else if (t.catHole && !holeAxis((gx, gy) => floor.tiles[gy]?.[gx], x, y)) wrong('error', `Kočičí díra na (${x}, ${y}) nikam nevede. Volné pole musí být na obou protějších stranách.`);
          if (t.catLever) {
            const [gx, gy] = t.catLever.split(',').map(Number);
            if (!floor.tiles[gy]?.[gx]?.barred) wrong('error', `Páka na (${x}, ${y}) míří na (${t.catLever}), ale závora tam není.`);
          }
          if (t.barred && t.barFrom === undefined && !floor.tiles.some((row) => row.some((o) => o.catLever === tileCoordKey(x, y)))) wrong('warning', `Mříž se závorou na (${x}, ${y}) nemá páku, nikdo ji neotevře.`);
          if (t.kind === 'sealed_deep') {
            const adj = [
              [0, -1],
              [1, 0],
              [0, 1],
              [-1, 0],
            ].some(([dx, dy]) => visited.has(tileCoordKey(x + dx, y + dy)));
            if (!adj) {
              issues.push({
                severity: 'error',
                floorId: bp.id,
                x,
                y,
                message: `Zapečetěná brána na (${x}, ${y}) nemá žádnou dosažitelnou sousední dlaždici.`,
              });
            }
          }
        }
      }

      for (const e of floorEnemies) {
        const et = floor.tiles[e.y]?.[e.x];
        if (!et || !isTileEditorWalkable(et.kind, false)) {
          issues.push({
            severity: 'error',
            floorId: bp.id,
            x: e.x,
            y: e.y,
            message: `Nepřítel „${e.name}“ stojí mimo průchozí podlahu (${e.x}, ${e.y}).`,
          });
        } else if (!visited.has(tileCoordKey(e.x, e.y))) {
          issues.push({
            severity: 'warning',
            floorId: bp.id,
            x: e.x,
            y: e.y,
            message: `Nepřítel „${e.name}“ na (${e.x}, ${e.y}) není dosažitelný.`,
          });
        }
        if (e.x === start.x && e.y === start.y) {
          issues.push({
            severity: 'error',
            floorId: bp.id,
            x: e.x,
            y: e.y,
            message: `Nepřítel „${e.name}“ stojí přímo na vstupní dlaždici.`,
          });
        }
      }

      for (const c of allCrates.filter((c) => c.floor === bp.id)) {
        const at = { floorId: bp.id, x: c.x, y: c.y }, name = `Bedna „${crateLabel(c)}“ (${c.x}, ${c.y})`;
        const kind = floor.tiles[c.y]?.[c.x]?.kind;
        if (kind !== 'floor') issues.push({ severity: 'error', ...at, message: `${name} musí stát na obyčejné podlaze.` });
        else if (!visited.has(tileCoordKey(c.x, c.y))) issues.push({ severity: 'warning', ...at, message: `${name} není dosažitelná.` });
        if (c.x === start.x && c.y === start.y) issues.push({ severity: 'error', ...at, message: `${name} stojí přímo na vstupní dlaždici.` });
        if (floorEnemies.some((e) => e.x === c.x && e.y === c.y) || floorContainers.some((o) => o.x === c.x && o.y === c.y))
          issues.push({ severity: 'error', ...at, message: `${name} stojí na obsazeném poli.` });
      }

      for (const c of floorContainers) {
        const ct = floor.tiles[c.y]?.[c.x];
        if (!ct || !isTileEditorWalkable(ct.kind, false)) {
          issues.push({
            severity: 'error',
            floorId: bp.id,
            x: c.x,
            y: c.y,
            message: `Kontejner „${c.label}“ stojí na neprůchozí dlaždici (${c.x}, ${c.y}).`,
          });
        } else if (!visited.has(tileCoordKey(c.x, c.y))) {
          issues.push({
            severity: 'warning',
            floorId: bp.id,
            x: c.x,
            y: c.y,
            message: `Kontejner „${c.label}“ na (${c.x}, ${c.y}) není dosažitelný.`,
          });
        }
      }
    }
  }

  // Border sealing check (prevents walking off-map)
  for (let y = 0; y < floor.height; y++) {
    for (let x = 0; x < floor.width; x++) {
      const onEdge = x === 0 || y === 0 || x === floor.width - 1 || y === floor.height - 1;
      if (onEdge && isTileEditorWalkable(floor.tiles[y][x].kind, true)) {
        issues.push({
          severity: 'warning',
          floorId: bp.id,
          x,
          y,
          message: `Otevřený okraj mapy na (${x}, ${y}) — vnější lem by měl tvořit zeď.`,
        });
        break;
      }
    }
  }

  // A grate with its own lock needs its key somewhere in the pack
  if (allFloors) {
    const lies = new Set<string>([
      ...allFloors.flatMap((f) => Object.values(f.tileProps ?? {}).flatMap((p) => p.loot?.items.map((i) => i.item) ?? [])),
      ...allContainers.flatMap((c) => c.items.map((i) => i.item)),
      ...allEnemies.flatMap((e) => e.loot.map((i) => i.item)),
    ]);
    const lost = new Set(floor.tiles.flat().flatMap((t) => (t.lockKey && !lies.has(t.lockKey) ? [t.lockKey] : [])));
    for (const key of lost) issues.push({ severity: 'error', floorId: bp.id, message: `Klíč „${itemName(key)}“ k mříži na tomto patře nikde neleží.` });
  }

  // Custom portal target integrity checks
  if (allFloors && allFloors.length > 0) {
    const floorMapById = new Map<FloorId, FloorMap>();
    for (const fbp of allFloors) {
      floorMapById.set(fbp.id, buildFloorFromBlueprint(fbp));
    }
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        const portal = floor.tiles[y][x].portal;
        if (!portal) continue;
        const target = floorMapById.get(portal.targetFloor);
        if (!target) {
          issues.push({
            severity: 'error',
            floorId: bp.id,
            x,
            y,
            message: `Portál na (${x}, ${y}) míří na neexistující patro ${portal.targetFloor}.`,
          });
          continue;
        }
        const destTile = target.tiles[portal.targetY]?.[portal.targetX];
        if (!destTile || !isTileEditorWalkable(destTile.kind, false)) {
          issues.push({
            severity: 'error',
            floorId: bp.id,
            x,
            y,
            message: `Portál na (${x}, ${y}) míří do zdi nebo mimo mapu v patře „${target.name}“ (${portal.targetX}, ${portal.targetY}).`,
          });
        }
      }
    }
  }

  return {
    issues,
    stats: {
      walkableTiles,
      enemies: floorEnemies.length,
      containers: floorContainers.length,
      secrets,
      lockedDoors,
      antimonyCount,
      groseCount,
      totalXp,
    },
  };
}

/** Validates a 16x16 authored cave room template for Floor 3 integration */
export function validateCaveRoom(room: CaveRoomBlueprint): {
  issues: ValidationIssue[];
  openCount: number;
} {
  const issues: ValidationIssue[] = [];
  if (room.rows.length !== 16 || room.rows.some((r) => r.length !== 16)) {
    issues.push({
      severity: 'error',
      roomId: room.id,
      message: 'Jeskynní místnost musí mít přesně rozměr 16×16 dlaždic.',
    });
    return { issues, openCount: 0 };
  }

  if(room.spiderNest){
    const tiles:DungeonTile[]=room.rows.flatMap(row=>[...row].map(c=>({kind:c==='#'?'wall':c==='~'?'water':'floor'})));
    if(!planSpiderNest(1465,tiles,[{x:room.anchor[0],y:room.anchor[1]}],room.spiderNest))issues.push({severity:'error',roomId:room.id,x:room.spiderNest.x,y:room.spiderNest.y,message:'Pavoučí hnízdo potřebuje 2–6 volných suchých polí a matku mimo kotvu místnosti.'});
  }
  const mask = buildCaveRoomMask(room);
  let openCount = 0;
  let borderOpen = false;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (mask[y * 16 + x]) {
        openCount++;
        if (x === 0 || y === 0 || x === 15 || y === 15) borderOpen = true;
      }
    }
  }

  if (borderOpen) {
    issues.push({
      severity: 'warning',
      roomId: room.id,
      message:
        'Vnější okraj (0 nebo 15) má otevřené pole — portálové chodby napojuje algoritmus Patra 3 automaticky, okraj nech zazděný.',
    });
  }

  const [ax, ay] = room.anchor;
  if (ax < 1 || ax > 14 || ay < 1 || ay > 14 || !mask[ay * 16 + ax]) {
    issues.push({
      severity: 'error',
      roomId: room.id,
      x: ax,
      y: ay,
      message: `Kotva místnosti (${ax}, ${ay}) musí ležet na otevřené dlaždici uvnitř místnosti.`,
    });
  } else {
    // Check all open tiles form a single connected component
    const visited = new Set<number>([ay * 16 + ax]);
    const queue: [number, number][] = [[ax, ay]];
    while (queue.length > 0) {
      const [cx, cy] = queue.shift()!;
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= 16 || ny >= 16) continue;
        const idx = ny * 16 + nx;
        if (!mask[idx] || visited.has(idx)) continue;
        visited.add(idx);
        queue.push([nx, ny]);
      }
    }
    if (visited.size !== openCount) {
      issues.push({
        severity: 'error',
        roomId: room.id,
        message: `Místnost obsahuje oddělené nepropojené kapsy (${visited.size}/${openCount} dosažitelných polí od kotvy).`,
      });
    }
  }

  if (openCount < 16) {
    issues.push({
      severity: 'warning',
      roomId: room.id,
      message: `Místnost je velmi malá (${openCount} polí) — doporučeno alespoň 30–120 polí.`,
    });
  }

  return { issues, openCount };
}

/** Floor IDs reserved by core Subterraneum lore/systems (3 = procedural infinite cave, -1 = Foculus) */
export const CORE_PROTECTED_FLOOR_IDS = new Set<FloorId>([-1, 0, 1, 2, 3]);

export function nextAvailableFloorId(floors: StaticFloorBlueprint[]): FloorId {
  const used = new Set<FloorId>(floors.map((f) => f.id));
  used.add(3); // 3 is reserved for the procedural cave
  let candidate = 4;
  while (used.has(candidate)) candidate++;
  return candidate;
}

export type NewFloorTemplateId = 'blank_hall' | 'corridor_rooms' | 'crypt_chamber' | 'courtyard';

export interface CreateNewFloorOptions {
  id: FloorId;
  name: string;
  subtitle: string;
  era: string;
  visualTheme: FloorVisualTheme;
  width: number;
  height: number;
  template: NewFloorTemplateId;
}

export const ROOM_ZONE_COLORS = [
  '#c5a059', // Gold parchment
  '#6ea8c9', // Crypt water blue
  '#7aa86b', // Monastery garden sage
  '#c07a5a', // Terracotta / Foculus
  '#a68bc7', // Violet / Secret chamber
];

/** Builds a clean, ready-to-edit static floor blueprint from a chosen architectural template */
export function createNewFloorBlueprint(opts: CreateNewFloorOptions): StaticFloorBlueprint {
  const w = Math.max(7, Math.min(32, Math.round(opts.width)));
  const h = Math.max(7, Math.min(32, Math.round(opts.height)));
  const isOutdoors = opts.visualTheme === 'outdoors';
  const wallKind: 'wall' | 'bush_wall' = isOutdoors ? 'bush_wall' : 'wall';

  const tiles: DungeonTile[][] = Array.from({ length: h }, () =>
    Array.from({ length: w }, () => ({ kind: wallKind }))
  );

  const carveRect = (x0: number, y0: number, x1: number, y1: number, kind: TileKind = 'floor') => {
    for (let y = Math.max(1, y0); y <= Math.min(h - 2, y1); y++) {
      for (let x = Math.max(1, x0); x <= Math.min(w - 2, x1); x++) {
        tiles[y][x] = { kind };
      }
    }
  };

  const rooms: FloorRoomZone[] = [];
  let entryX = 1;
  let entryY = 1;

  if (opts.template === 'courtyard') {
    carveRect(1, 1, w - 2, h - 2, 'floor');
    entryX = Math.floor(w / 2);
    entryY = h - 2;
    tiles[entryY][entryX] = { kind: 'hatch_down' };
    rooms.push({
      id: `room_${opts.id}_1`,
      name: opts.name,
      color: ROOM_ZONE_COLORS[2],
      x0: 1,
      y0: 1,
      x1: w - 2,
      y1: h - 2,
    });
  } else if (opts.template === 'corridor_rooms') {
    const midY = Math.floor(h / 2);
    carveRect(1, midY, w - 2, midY, 'floor');
    // North room
    const r1x0 = 2;
    const r1x1 = Math.min(w - 3, Math.max(4, Math.floor(w / 2) - 1));
    carveRect(r1x0, 1, r1x1, Math.max(1, midY - 2), 'floor');
    if (midY - 1 >= 1) tiles[midY - 1][Math.floor((r1x0 + r1x1) / 2)] = { kind: 'door_open' };
    // South room
    const r2x0 = Math.max(2, Math.floor(w / 2));
    const r2x1 = w - 2;
    carveRect(r2x0, Math.min(h - 2, midY + 2), r2x1, h - 2, 'floor');
    if (midY + 1 <= h - 2) tiles[midY + 1][Math.floor((r2x0 + r2x1) / 2)] = { kind: 'door_locked', lockDc: 13 };

    entryX = 1;
    entryY = midY;
    tiles[entryY][entryX] = { kind: 'stairs_up' };
    rooms.push(
      {
        id: `room_${opts.id}_corridor`,
        name: 'Hlavní chodba',
        color: ROOM_ZONE_COLORS[0],
        x0: 1,
        y0: midY,
        x1: w - 2,
        y1: midY,
      },
      {
        id: `room_${opts.id}_north`,
        name: 'Severní komora',
        color: ROOM_ZONE_COLORS[3],
        x0: r1x0,
        y0: 1,
        x1: r1x1,
        y1: Math.max(1, midY - 2),
      },
      {
        id: `room_${opts.id}_south`,
        name: 'Jižní síň',
        color: ROOM_ZONE_COLORS[1],
        x0: r2x0,
        y0: Math.min(h - 2, midY + 2),
        x1: r2x1,
        y1: h - 2,
      }
    );
  } else if (opts.template === 'crypt_chamber') {
    const cx = Math.floor(w / 2);
    const cy = Math.floor(h / 2);
    carveRect(2, 2, w - 3, h - 3, 'floor');
    // Four symmetrical stone pillars inside the crypt hall
    if (w >= 9 && h >= 9) {
      tiles[3][3] = { kind: wallKind };
      tiles[3][w - 4] = { kind: wallKind };
      tiles[h - 4][3] = { kind: wallKind };
      tiles[h - 4][w - 4] = { kind: wallKind };
    }
    tiles[cy][cx] = { kind: 'shrine' };
    entryX = cx;
    entryY = 2;
    tiles[entryY][entryX] = { kind: 'stairs_up' };
    rooms.push({
      id: `room_${opts.id}_hall`,
      name: 'Kryptová síň',
      color: ROOM_ZONE_COLORS[4],
      x0: 2,
      y0: 2,
      x1: w - 3,
      y1: h - 3,
    });
  } else {
    // blank_hall: compact starter chamber at (1..4, 1..4) leaving the rest solid stone to carve freely
    const rx1 = Math.min(w - 2, 4);
    const ry1 = Math.min(h - 2, 4);
    carveRect(1, 1, rx1, ry1, 'floor');
    entryX = 1;
    entryY = 1;
    tiles[entryY][entryX] = { kind: 'stairs_up' };
    rooms.push({
      id: `room_${opts.id}_entry`,
      name: 'Vstupní síň',
      color: ROOM_ZONE_COLORS[0],
      x0: 1,
      y0: 1,
      x1: rx1,
      y1: ry1,
    });
  }

  const floor: FloorMap = {
    id: opts.id,
    name: opts.name.trim() || `Patro ${opts.id}`,
    subtitle: opts.subtitle.trim() || 'Nové statické patro',
    era: opts.era.trim() || 'L. P. 1465',
    isOutdoors,
    visualTheme: opts.visualTheme,
    width: w,
    height: h,
    tiles,
    explored: emptyExplored(w, h),
    entryFromAbove: { x: entryX, y: entryY, dir: 1 },
    rooms,
  };

  return serializeFloorToBlueprint(floor, wallKind);
}

export interface RoomStampPreset {
  id: string;
  label: string;
  subtitle: string;
  interiorW: number;
  interiorH: number;
  defaultName: string;
  color: string;
  addCenterPillars?: boolean;
  addAlcove?: boolean;
}

export const ROOM_STAMP_PRESETS: RoomStampPreset[] = [
  {
    id: 'chamber_3x3',
    label: 'Komora 3×3',
    subtitle: '9×9 m · malá cela / sklad',
    interiorW: 3,
    interiorH: 3,
    defaultName: 'Komora',
    color: ROOM_ZONE_COLORS[0],
  },
  {
    id: 'hall_5x5',
    label: 'Síň 5×5',
    subtitle: '15×15 m · klášterní sál',
    interiorW: 5,
    interiorH: 5,
    defaultName: 'Klášterní síň',
    color: ROOM_ZONE_COLORS[3],
    addAlcove: true,
  },
  {
    id: 'winter_garden_5x2',
    label: 'Zimní zahrada 5×2',
    subtitle: '15×6 m · podlouhlý sál',
    interiorW: 5,
    interiorH: 2,
    defaultName: 'Zimní zahrada',
    color: ROOM_ZONE_COLORS[2],
  },
  {
    id: 'crypt_5x3',
    label: 'Krypta 5×3',
    subtitle: '15×9 m · Silvestrova komora',
    interiorW: 5,
    interiorH: 3,
    defaultName: 'Kryptová komora',
    color: ROOM_ZONE_COLORS[4],
    addAlcove: true,
  },
  {
    id: 'corridor_h_5',
    label: 'Chodba 5×1',
    subtitle: '15×3 m · spojnice V–Z',
    interiorW: 5,
    interiorH: 1,
    defaultName: 'Chodba',
    color: ROOM_ZONE_COLORS[1],
  },
  {
    id: 'corridor_v_5',
    label: 'Chodba 1×5',
    subtitle: '3×15 m · spojnice S–J',
    interiorW: 1,
    interiorH: 5,
    defaultName: 'Chodba',
    color: ROOM_ZONE_COLORS[1],
  },
];

/**
 * Stamps a room interior centered around (cx, cy) inside a static floor,
 * staying safely inside the outer 1-tile perimeter wall and optionally tagging a named FloorRoomZone.
 */
export function stampRoomOnBlueprint(
  bp: StaticFloorBlueprint,
  stamp: RoomStampPreset,
  cx: number,
  cy: number,
  createZone = true
): StaticFloorBlueprint {
  const floor = buildFloorFromBlueprint(bp);
  const maxW = Math.max(1, floor.width - 2);
  const maxH = Math.max(1, floor.height - 2);
  const rw = Math.min(stamp.interiorW, maxW);
  const rh = Math.min(stamp.interiorH, maxH);

  let x0 = cx - Math.floor(rw / 2);
  let y0 = cy - Math.floor(rh / 2);
  x0 = Math.max(1, Math.min(floor.width - 1 - rw, x0));
  y0 = Math.max(1, Math.min(floor.height - 1 - rh, y0));
  const x1 = x0 + rw - 1;
  const y1 = y0 + rh - 1;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const existing = floor.tiles[y][x];
      if (existing.kind === 'wall' || existing.kind === 'bush_wall') {
        floor.tiles[y][x] = { kind: 'floor' };
      }
    }
  }

  if (stamp.addAlcove && rw >= 3 && rh >= 3) {
    const ax = x0 + Math.floor(rw / 2);
    const ay = y0;
    if (floor.tiles[ay][ax].kind === 'floor') {
      floor.tiles[ay][ax] = { kind: 'alcove' };
    }
  }

  if (createZone) {
    const existingRooms = floor.rooms ? [...floor.rooms] : [];
    const idx = existingRooms.length + 1;
    existingRooms.push({
      id: `room_${bp.id}_${Date.now().toString(36).slice(-4)}_${idx}`,
      name: `${stamp.defaultName} ${idx}`,
      color: stamp.color,
      x0,
      y0,
      x1,
      y1,
    });
    floor.rooms = existingRooms;
  }

  return serializeFloorToBlueprint(floor, bp.wallKind, bp.proceduralZone);
}

/**
 * Links two tiles across two static floors bidirectionally.
 * Ensures the destination tile is walkable (places matching return stairs/hatch if it was wall/floor).
 */
export function linkPortalsBidirectional(
  pack: StaticFloorsPack,
  fromFloorId: FloorId,
  fromX: number,
  fromY: number,
  toFloorId: FloorId,
  toX: number,
  toY: number,
  opts?: {
    fromDir?: Direction;
    toDir?: Direction;
    forwardLabel?: string;
    returnLabel?: string;
  }
): StaticFloorsPack {
  const fromBp = pack.floors.find((f) => f.id === fromFloorId);
  const toBp = pack.floors.find((f) => f.id === toFloorId);
  if (!fromBp || !toBp) return pack;

  const fromFloor = buildFloorFromBlueprint(fromBp);
  const toFloor = buildFloorFromBlueprint(toBp);
  if (!fromFloor.tiles[fromY]?.[fromX] || !toFloor.tiles[toY]?.[toX]) return pack;

  const srcKind = fromFloor.tiles[fromY][fromX].kind;
  const reciprocalKind = (k: TileKind): TileKind => {
    if (k === 'stairs_down') return 'stairs_up';
    if (k === 'stairs_up') return 'stairs_down';
    if (k === 'hatch_down') return 'hatch_up';
    if (k === 'hatch_up') return 'hatch_down';
    return 'stairs_up';
  };

  if (srcKind === 'wall' || srcKind === 'bush_wall') {
    fromFloor.tiles[fromY][fromX] = { kind: toFloorId > fromFloorId ? 'stairs_down' : 'stairs_up' };
  }
  fromFloor.tiles[fromY][fromX].portal = {
    targetFloor: toFloorId,
    targetX: toX,
    targetY: toY,
    targetDir: opts?.toDir ?? 1,
    label: opts?.forwardLabel || `Přejít: ${toFloor.name}`,
    narrative: `Přešel jsi do oblasti ${toFloor.name}.`,
  };

  const dstKind = toFloor.tiles[toY][toX].kind;
  if (dstKind === 'wall' || dstKind === 'bush_wall' || dstKind === 'floor') {
    toFloor.tiles[toY][toX] = { kind: reciprocalKind(fromFloor.tiles[fromY][fromX].kind) };
  }
  toFloor.tiles[toY][toX].portal = {
    targetFloor: fromFloorId,
    targetX: fromX,
    targetY: fromY,
    targetDir: opts?.fromDir ?? 1,
    label: opts?.returnLabel || `Vrátit se: ${fromFloor.name}`,
    narrative: `Vrátil ses do oblasti ${fromFloor.name}.`,
  };

  const nextFrom = serializeFloorToBlueprint(fromFloor, fromBp.wallKind, fromBp.proceduralZone);
  const nextTo = serializeFloorToBlueprint(toFloor, toBp.wallKind, toBp.proceduralZone);

  return {
    ...pack,
    floors: pack.floors.map((f) => {
      if (f.id === fromFloorId) return nextFrom;
      if (f.id === toFloorId) return nextTo;
      return f;
    }),
  };
}

/**
 * Automatically finds vertical alignment (dx, dy) between any two static floors
 * by scanning explicit TilePortals first, falling back to null if none connect them.
 */
export function findPortalGhostAlignment(
  activeBp: StaticFloorBlueprint,
  ghostBp: StaticFloorBlueprint
): { dx: number; dy: number; label: string } | null {
  // Check outgoing portals from activeBp -> ghostBp
  for (const [key, props] of Object.entries(activeBp.tileProps ?? {})) {
    if (props.portal && props.portal.targetFloor === ghostBp.id) {
      const [sx, sy] = key.split(',').map(Number);
      const dx = sx - props.portal.targetX;
      const dy = sy - props.portal.targetY;
      return {
        dx,
        dy,
        label: `${ghostBp.name} (${props.portal.targetX},${props.portal.targetY}) ↔ (${sx},${sy})`,
      };
    }
  }
  // Check incoming portals from ghostBp -> activeBp
  for (const [key, props] of Object.entries(ghostBp.tileProps ?? {})) {
    if (props.portal && props.portal.targetFloor === activeBp.id) {
      const [gx, gy] = key.split(',').map(Number);
      const dx = props.portal.targetX - gx;
      const dy = props.portal.targetY - gy;
      return {
        dx,
        dy,
        label: `${ghostBp.name} (${gx},${gy}) ↔ (${props.portal.targetX},${props.portal.targetY})`,
      };
    }
  }
  return null;
}


/** Add the default forest only to the unchanged original footprint. Never
 * overwrite an imported/custom map, or re-add a forest on an edited map. */
export function appendSilva(floor:FloorMap):boolean {
 if(floor.id!==0||!floor.isOutdoors||floor.width!==9||floor.height!==8)return false;
 const original=buildFloorFromBlueprint({id:0,name:'',subtitle:'',era:'',isOutdoors:true,wallKind:'bush_wall',rows:SILVA_ORIGINAL_ROWS});
 if(floor.tiles.some((row,y)=>row.some((t,x)=>t.kind!==original.tiles[y][x].kind||t.silva)))return false;
 const passage=floor.tiles[7][6];
 if(passage.portal||passage.note||passage.loot||passage.facility||passage.wallFacility)return false;
 floor.tiles[7][6]={...passage,kind:'floor',silva:silvaSampleTile(6,7,false)};
 for(let x=0;x<9;x++)if(x!==6&&floor.tiles[7][x].kind==='bush_wall')floor.tiles[7][x]={...floor.tiles[7][x],silva:silvaSampleTile(x,7,true)};
 for(let i=1;i<SILVA_EXTENSION_ROWS.length;i++){
  const y=7+i;
  floor.tiles.push([...SILVA_EXTENSION_ROWS[i]].map((ch,x)=>({kind:ch==='#'?'bush_wall':'floor',silva:silvaSampleTile(x,y,ch==='#')})));
  floor.explored.push(Array(9).fill(false));
 }
 floor.height=floor.tiles.length;
 floor.rooms=[...(floor.rooms??[]),
  {id:'silva_birch',name:'Březový háj',color:'#9b9b70',x0:1,y0:8,x1:6,y1:10},
  {id:'silva_rocks',name:'Mechové skalky',color:'#82917d',x0:1,y0:11,x1:3,y1:14},
  {id:'silva_deep',name:'Smíšený les',color:'#768357',x0:4,y0:11,x1:6,y1:14},
 ];return true;
}
/** Refresh only an entirely unedited v7.11 sample. Never overwrite an
 * author's model, topology or new relief fields; retain exploration, marks, loot. */
export function upgradeSilvaTrails(floor:FloorMap):boolean {
 if(floor.id!==0||!floor.isOutdoors||floor.width!==9||floor.height!==16)return false;
 for(let y=7;y<16;y++)for(let x=0;x<9;x++){
  const t=floor.tiles[y][x],blocked=SILVA_EXTENSION_ROWS[y-7][x]==='#',old=silvaSampleTile(x,y,blocked,true);
  if(t.kind!==(blocked?'bush_wall':'floor')||!t.silva||Object.keys(t.silva).length!==Object.keys(old).length||
     Object.keys(old).some(k=>t.silva![k as keyof SilvaTile]!==old[k as keyof SilvaTile]))return false;
 }
 for(let y=7;y<16;y++)for(let x=0;x<9;x++)floor.tiles[y][x].silva=silvaSampleTile(x,y,floor.tiles[y][x].kind==='bush_wall');
 return true;
}
/**
 * Open exactly the former southern boundary and append the arboretum. Only
 * an untouched SILVA sample is eligible (including legacy saves that were
 * previously upgraded). Do not remove any authored props, notes or marks.
 */
export function extendSilvaArboretum(floor:FloorMap):boolean{
 if(floor.id!==0||!floor.isOutdoors||floor.width!==9||floor.height!==16)return false;
 for(let y=7;y<16;y++)for(let x=0;x<9;x++){
  const t=floor.tiles[y][x],blocked=SILVA_EXTENSION_ROWS[y-7][x]==='#',expected=silvaSampleTile(x,y,blocked);
  if(t.kind!==(blocked?'bush_wall':'floor')||!t.silva||Object.keys(t.silva).length!==Object.keys(expected).length||
     Object.keys(expected).some(k=>t.silva![k as keyof SilvaTile]!==expected[k as keyof SilvaTile]))return false;
 }
 for(let x=3;x<=5;x++){
  const t=floor.tiles[15][x];
  if(t.note||t.portal||t.loot||t.facility||t.wallFacility||Object.keys(t).some(k=>!['kind','silva','chalkMark'].includes(k)))return false;
 }
 for(let x=3;x<=5;x++)floor.tiles[15][x]={...floor.tiles[15][x],kind:'floor',silva:silvaArboretumTile(x,15,false)};
 for(let i=1;i<SILVA_ARBORETUM_ROWS.length;i++){
  const y=15+i;
  floor.tiles.push([...SILVA_ARBORETUM_ROWS[i]].map((ch,x)=>({kind:ch==='#'?'bush_wall':'floor',silva:silvaArboretumTile(x,y,ch==='#')})));
  floor.explored.push(Array(9).fill(false));
 }
 floor.height=floor.tiles.length;
 floor.rooms=[...(floor.rooms??[]),{id:'silva_arboretum',name:'Klášterní arboretum',color:'#9a9d77',x0:1,y0:16,x1:7,y1:22}];
 return true;
}
export function appendSilvaBlueprint(bp:StaticFloorBlueprint):StaticFloorBlueprint {
 const floor=buildFloorFromBlueprint(bp);
 const added=appendSilva(floor);const updated=upgradeSilvaTrails(floor);const expanded=extendSilvaArboretum(floor);
 return added||updated||expanded?serializeFloorToBlueprint(floor,bp.wallKind,bp.proceduralZone):bp;
}
