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
  EnemySpriteId,
  FloorId,
  FloorMap,
  LootEntry,
  TileKind,
  TileNote,
  WorldContainer,
} from './types';

export interface TileLootBlueprint {
  id: string;
  label: string;
  items: LootEntry[];
}

export interface TileBlueprintProps {
  kind?: TileKind;
  note?: TileNote;
  loot?: TileLootBlueprint;
  lockDc?: number;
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
  wallKind: 'wall' | 'bush_wall';
  rows: string[];
  legend?: Record<string, TileKind>;
  tileProps?: Record<string, TileBlueprintProps>;
  entryFromAbove?: { x: number; y: number; dir: Direction };
  entryFromBelow?: { x: number; y: number; dir: Direction };
  proceduralZone?: ProceduralZoneRect;
}

export interface StaticFloorsPack {
  schemaVersion: 1;
  floors: StaticFloorBlueprint[];
  enemies: DungeonEnemy[];
  containers: WorldContainer[];
}

export interface CaveRoomBlueprint {
  id: string;
  name: string;
  anchor: [number, number];
  note: { title: string; body: string };
  /** 16 rows of 16 characters: '#' = rock wall, '.' = carved floor, '~' = water */
  rows: string[];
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
      if (props?.note) tile.note = { ...props.note };
      if (props?.loot) {
        tile.loot = {
          id: props.loot.id,
          label: props.loot.label,
          items: props.loot.items.map((it) => ({ ...it })),
          collected: false,
        };
      }
      if (typeof props?.lockDc === 'number') tile.lockDc = props.lockDc;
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
    width,
    height,
    tiles,
    explored: emptyExplored(width, height),
    ...(bp.entryFromAbove ? { entryFromAbove: { ...bp.entryFromAbove } } : {}),
    ...(bp.entryFromBelow ? { entryFromBelow: { ...bp.entryFromBelow } } : {}),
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
          };
        }
        if (tile.loot) {
          props.loot = {
            id: tile.loot.id,
            label: tile.loot.label,
            items: tile.loot.items.map((it) => ({ item: it.item, amount: it.amount })),
          };
        }
        if (typeof tile.lockDc === 'number') props.lockDc = tile.lockDc;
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
    wallKind,
    rows,
    ...(Object.keys(legend).length > 0 ? { legend } : {}),
    ...(Object.keys(tileProps).length > 0 ? { tileProps } : {}),
    ...(floor.entryFromAbove ? { entryFromAbove: { ...floor.entryFromAbove } } : {}),
    ...(floor.entryFromBelow ? { entryFromBelow: { ...floor.entryFromBelow } } : {}),
    ...(proceduralZone ? { proceduralZone: { ...proceduralZone } } : {}),
  };
}

export function cloneEnemies(enemies: DungeonEnemy[]): DungeonEnemy[] {
  return structuredClone(enemies);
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
  return serializeFloorToBlueprint(
    {
      ...floor,
      width: w,
      height: h,
      tiles,
      explored: emptyExplored(w, h),
      entryFromAbove: clampPos(floor.entryFromAbove),
      entryFromBelow: clampPos(floor.entryFromBelow),
    },
    bp.wallKind,
    bp.proceduralZone
  );
}

/** Solid wall tiles that cannot be walked through during BFS reachability */
function isTileEditorWalkable(kind: TileKind, includeLockedAndSecret: boolean): boolean {
  if (kind === 'wall' || kind === 'bush_wall' || kind === 'sealed_deep' || kind === 'breachable_wall' || kind === 'fixture') {
    return false;
  }
  if (!includeLockedAndSecret && (kind === 'door_locked' || kind === 'secret_wall')) {
    return false;
  }
  return true;
}

/** Computes reachability, structural sanity, and economy metrics for a static floor */
export function validateStaticFloor(
  bp: StaticFloorBlueprint,
  allEnemies: DungeonEnemy[],
  allContainers: WorldContainer[]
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

/** Enemy preset factory for adding new static enemies inside the Map Builder */
export function createEnemyPreset(
  sprite: EnemySpriteId,
  floor: FloorId,
  x: number,
  y: number,
  suffix: string
): DungeonEnemy {
  const id = `${sprite}_${floor}_${x}_${y}_${suffix}`;
  if (sprite === 'wolf') {
    return {
      id,
      name: 'Vlk z moravské nivy',
      subtitle: 'Hladový samotář',
      sprite: 'wolf',
      floor,
      x,
      y,
      hp: 44,
      maxHp: 44,
      ac: 13,
      atkBonus: 7,
      xpReward: 70,
      loot: [{ item: 'grose', amount: 6 }, { item: 'bandage', amount: 1 }],
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'howl',
          label: 'Tiché zavrčení · chystá skok',
          damageRange: [5, 8],
          detail: '−8 Klidu · posílí další útok',
          calmLoss: 8,
          saveDc: 11,
          empowersNextAttack: true,
        },
        {
          kind: 'heavy',
          label: 'Skok po hrdle',
          damageRange: [11, 17],
          detail: 'Prudký výpad',
          disruptable: true,
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'beast',
        abilities: { sil: 14, obr: 15, odo: 12, int: 2, mou: 10, cha: 6 },
        moraleDc: 12,
        fleeHpRatio: 0.35,
        resistances: [],
        vulnerabilities: ['fire'],
        traitLabel: 'Bojí se ohně · Při zranění prchá',
      },
    };
  }
  if (sprite === 'wraith') {
    return {
      id,
      name: 'Přízrak krypty',
      subtitle: 'Bloudící stín',
      sprite: 'wraith',
      floor,
      x,
      y,
      hp: 62,
      maxHp: 62,
      ac: 13,
      atkBonus: 7,
      xpReward: 95,
      loot: [{ item: 'grose', amount: 12 }],
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'curse',
          label: 'Šeptající chlad krypty',
          damageRange: [6, 11],
          detail: 'míří na Písaře · −12 Klidu',
          calmLoss: 12,
          saveDc: 13,
          targetsWeakest: true,
        },
        {
          kind: 'heavy',
          label: 'Úder žhnoucím řetězem',
          damageRange: [12, 18],
          detail: 'Silná rána',
          disruptable: true,
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'undead',
        abilities: { sil: 12, obr: 13, odo: 14, int: 13, mou: 12, cha: 14 },
        moraleDc: 11,
        fleeHpRatio: 0.25,
        resistances: ['steel'],
        vulnerabilities: ['sacred'],
        traitLabel: 'Odolnost: Ocel · Slabina: Modlitba',
      },
    };
  }
  if (sprite === 'fire_guardian') {
    return {
      id,
      name: 'Ohnivý strážce',
      subtitle: 'Plamenný duch hlubin',
      sprite: 'fire_guardian',
      floor,
      x,
      y,
      hp: 76,
      maxHp: 76,
      ac: 14,
      atkBonus: 7,
      xpReward: 120,
      loot: [{ item: 'ember_coal', amount: 2 }, { item: 'torch_ember', amount: 1 }],
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'heavy',
          label: 'Žhnoucí šlehnutí',
          damageRange: [11, 17],
          detail: 'Těžký ohnivý úder',
          disruptable: true,
        },
        {
          kind: 'quick',
          label: 'Jiskřivý výpad',
          damageRange: [7, 11],
          detail: 'Rychlý útok',
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'undead',
        abilities: { sil: 14, obr: 12, odo: 15, int: 11, mou: 12, cha: 13 },
        moraleDc: 15,
        fleeHpRatio: 0.1,
        resistances: ['fire', 'steel'],
        vulnerabilities: ['sacred'],
        traitLabel: 'Odolnost: Oheň, Ocel',
      },
    };
  }
  if (sprite === 'giant_rat' || sprite === 'giant_snake' || sprite === 'giant_toad') {
    const names: Record<'giant_rat' | 'giant_snake' | 'giant_toad', [string, string]> = {
      giant_rat: ['Obří sklepní krysa', 'Nenažraný hlodavec'],
      giant_snake: ['Jeskynní zmije', 'Tichý plaz ze tmy'],
      giant_toad: ['Podzemní ropucha', 'Vlhkomilný obojživelník'],
    };
    const [name, subtitle] = names[sprite];
    return {
      id,
      name,
      subtitle,
      sprite,
      floor,
      x,
      y,
      hp: 26,
      maxHp: 26,
      ac: 11,
      atkBonus: 4,
      xpReward: 0,
      loot: [{ item: 'raw_meat', amount: 1 }, { item: 'animal_fat', amount: 1 }],
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'quick',
          label: 'Rychlé kousnutí',
          damageRange: [4, 7],
          detail: 'Rychlý výpad zblízka',
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'beast',
        abilities: { sil: 10, obr: 14, odo: 10, int: 2, mou: 9, cha: 4 },
        moraleDc: 10,
        fleeHpRatio: 0.4,
        resistances: [],
        vulnerabilities: ['fire'],
        traitLabel: 'Zvěř · Prchá při zranění',
      },
    };
  }
  // Default: smuggler
  return {
    id,
    name: 'Sklepní pašerák',
    subtitle: 'Ozbrojený narušitel',
    sprite: 'smuggler',
    floor,
    x,
    y,
    hp: 50,
    maxHp: 50,
    ac: 12,
    atkBonus: 6,
    xpReward: 65,
    loot: [{ item: 'grose', amount: 12 }, { item: 'bread', amount: 1 }],
    conditions: [],
    conditionDurations: {},
    intentIndex: 0,
    intents: [
      {
        kind: 'heavy',
        label: 'Napřahuje okovaný cep',
        damageRange: [9, 15],
        detail: 'Těžký úder',
        disruptable: true,
      },
      {
        kind: 'quick',
        label: 'Rychlý výpad dýkou',
        damageRange: [6, 11],
        detail: 'Míří na slabšího člena',
        targetsWeakest: true,
      },
    ],
    defeated: false,
    moraleState: 'steady',
    dnd: {
      archetype: 'humanoid',
      abilities: { sil: 13, obr: 14, odo: 12, int: 10, mou: 9, cha: 11 },
      moraleDc: 12,
      fleeHpRatio: 0.4,
      resistances: [],
      vulnerabilities: [],
      traitLabel: 'Vyjednávání · Míří na slabšího',
    },
  };
}
