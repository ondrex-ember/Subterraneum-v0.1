import { ANTIMONY_LIMIT } from './expeditionResult';
import {
  buildFloorFromBlueprint,
  cloneContainers,
  cloneEnemies,
  type StaticFloorsPack,
} from './mapBlueprints';
import { createMonasteryFloor } from './monasteryData';
import staticFloorsData from '../maps/static-floors.json';
import { DungeonEnemy, DungeonTile, FloorId, FloorMap, TileKind, WorldContainer } from './types';

const STATIC_PACK = staticFloorsData as unknown as StaticFloorsPack;

function makeTile(kind: TileKind, extra?: Partial<DungeonTile>): DungeonTile {
  return { kind, ...extra };
}

/** Deterministic PRNG (Mulberry32) so dynamic dungeon wings are reproducible and testable */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a small procedural side-wing inside Floor 2 (columns 7..9, rows 1..5)
 * connected to the persistent anchor corridor at (6, 3).
 * Guarantees connectivity + places a randomized gas pocket or water puddle + bonus loot.
 */
export function carveProceduralWing(floor2: FloorMap, seed: number): void {
  const rng = createSeededRng(seed);
  const variant = Math.floor(rng() * 3);

  // Guard if an edited Floor 2 was shrunk smaller than the dynamic wing box
  if (floor2.width < 10 || floor2.height < 6) return;

  // Reset wing area (x: 7..9, y: 1..5) to walls first
  for (let y = 1; y <= 5; y++) {
    for (let x = 7; x <= 9; x++) {
      floor2.tiles[y][x] = makeTile('wall', { procedural: true });
    }
  }

  // Always connect entrance at (7, 3) from anchor corridor (6, 3)
  floor2.tiles[3][7] = makeTile('floor', { procedural: true });

  if (variant === 0) {
    // Upper flooded bend
    floor2.tiles[2][7] = makeTile('water', { procedural: true });
    floor2.tiles[1][7] = makeTile('floor', { procedural: true });
    floor2.tiles[1][8] = makeTile('floor', { procedural: true });
    floor2.tiles[1][9] = makeTile('alcove', {
      procedural: true,
      loot: {
        id: 'proc_antimony',
        label: 'Žíla antimonitu (pro tiskařskou slitinu)',
        items: [{ item: 'antimony', amount: 1 }],
        collected: false,
      },
    });
    floor2.tiles[3][8] = makeTile('gas', { procedural: true });
    floor2.tiles[4][8] = makeTile('floor', { procedural: true });
  } else if (variant === 1) {
    // Lower gas bypass
    floor2.tiles[4][7] = makeTile('floor', { procedural: true });
    floor2.tiles[5][7] = makeTile('water', { procedural: true });
    floor2.tiles[5][8] = makeTile('floor', { procedural: true });
    floor2.tiles[4][8] = makeTile('gas', { procedural: true });
    floor2.tiles[3][8] = makeTile('floor', { procedural: true });
    floor2.tiles[3][9] = makeTile('alcove', {
      procedural: true,
      loot: {
        id: 'proc_antimony',
        label: 'Žíla antimonitu za kamenem',
        items: [{ item: 'antimony', amount: 1 }],
        collected: false,
      },
    });
  } else {
    // Twin loop around central stone pillar
    floor2.tiles[2][7] = makeTile('floor', { procedural: true });
    floor2.tiles[2][8] = makeTile('gas', { procedural: true });
    floor2.tiles[2][9] = makeTile('floor', { procedural: true });
    floor2.tiles[3][9] = makeTile('water', { procedural: true });
    floor2.tiles[4][9] = makeTile('alcove', {
      procedural: true,
      loot: {
        id: 'proc_antimony',
        label: 'Důlní skrýš s antimonitem',
        items: [{ item: 'antimony', amount: 1 }],
        collected: false,
      },
    });
    floor2.tiles[4][8] = makeTile('floor', { procedural: true });
    floor2.tiles[4][7] = makeTile('floor', { procedural: true });
  }
}

/** One expedition holds 0 to ANTIMONY_LIMIT pieces, each in a hiding place of its own.
 * Every place starts with one piece, the rest is taken away here.
 * Has its own random line, so the map and the dice of the same seed stay as they were. */
export function scatterAntimony(seed: number, floors: Record<FloorId, FloorMap>, enemies: DungeonEnemy[]): void {
  const rng = createSeededRng(seed ^ 0x5b0a17);
  const caches = Object.values(floors)
    .flatMap((f) => f.tiles.flat())
    .flatMap((t) => (t.loot ? [t.loot] : []));
  const places = [...caches, ...enemies]
    .map((p) => ('items' in p ? { cache: p, items: p.items } : { cache: null, items: p.loot }))
    .filter((p) => p.items.some((i) => i.item === 'antimony'));
  let surplus = places.length - Math.floor(rng() * (ANTIMONY_LIMIT + 1));
  while (surplus-- > 0) {
    const [{ cache, items }] = places.splice(Math.floor(rng() * places.length), 1);
    items.splice(items.findIndex((i) => i.item === 'antimony'), 1);
    if (cache) cache.label = items.length > 0 ? 'Zazděný měšec s groši' : 'Prázdná kapsa po antimonitu';
  }
}

export function createInitialFloors(seed: number): Record<FloorId, FloorMap> {
  const byId = new Map<FloorId, FloorMap>();
  for (const bp of STATIC_PACK.floors) {
    byId.set(bp.id, buildFloorFromBlueprint(bp));
  }
  const floor0 = byId.get(0)!;
  const floor1 = byId.get(1)!;
  const floor2 = byId.get(2)!;

  // Carve the dynamic seeded side-wing in Floor 2
  carveProceduralWing(floor2, seed);

  return { [-1]: createMonasteryFloor(), 0: floor0, 1: floor1, 2: floor2 };
}

/** Strength measured on 1000 runs of three fights in a row without rest: attack only = 80 % won,
 * trip and strike = 85 %, sensible tactics = 97 %. Gear from the crypt raises the first two to 87 and 93 %. */
export function createInitialEnemies(): DungeonEnemy[] {
  return cloneEnemies(STATIC_PACK.enemies);
}

/** Bodies that lie in the dungeon from the start. This is where new gear comes from. */
export function createInitialContainers(): WorldContainer[] {
  return cloneContainers(STATIC_PACK.containers);
}
