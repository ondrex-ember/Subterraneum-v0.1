import {SILVA_WEST,SILVA_CAVE} from './silvaOccidentalisData';
import {restoreSilvaAccess} from './silvaOccidentalis';
import {PALUS,PALUS_TUNNEL} from './palusData';
import {restorePalusAccess} from './palus';
import {LACUS,isLacusMap,LACUS_BLUEPRINT,LACUS_CRYPT,LACUS_ENTRY_PORTAL,LACUS_LADDER} from './lacusData';
import {createEnemyPreset} from './enemyCatalog';
import { installPrecinct, outOfScrub } from './precinctData';
import { BREACH, CAVE_PICKAXE, SANCTUM } from './world/caveData';
import { roomSquares } from './sanctum';
import { ANTIMONY_LIMIT } from './expeditionResult';
import {
  buildFloorFromBlueprint,
  cloneContainers,
  cloneEnemies,
  type StaticFloorsPack,
} from './mapBlueprints';
import type { EnemyCrate } from './enemyCrates';
import { createMonasteryFloor } from './monasteryData';
import {infillAt,withoutInfill} from './staticInfill';
import staticFloorsData from '../maps/static-floors.json';
import { GameState, DungeonEnemy, DungeonTile, FloorId, FloorMap, TileKind, WorldContainer } from './types';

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

export const EDITOR_DRAFT_STORAGE_KEY = 'subterraneum_editor_draft_static_v1';

export function readEditorDraftStaticPack(): StaticFloorsPack | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(EDITOR_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.schemaVersion === 1 && Array.isArray(parsed.floors) && parsed.floors.length > 0) {
      return parsed as StaticFloorsPack;
    }
    return null;
  } catch {
    return null;
  }
}

export function createInitialFloors(seed: number, packOverride?: StaticFloorsPack | null): Record<FloorId, FloorMap> {
  const pack = packOverride ?? STATIC_PACK;
  const floors: Record<FloorId, FloorMap> = { [-1]: createMonasteryFloor() };
  for (const bp of pack.floors) {
    if (bp.id === 3 || (!packOverride && (bp.id===PALUS||bp.id===PALUS_TUNNEL||bp.id===SILVA_WEST||bp.id===SILVA_CAVE))) continue; // 3 is reserved for the procedural infinite cave
    floors[bp.id] = buildFloorFromBlueprint(bp);
  }

  // Carve the dynamic seeded side-wing in Floor 2
  if (floors[2]) {
    carveProceduralWing(floors[2], seed);
  }
  installPrecinct({ floors });
  restorePalusAccess({floors});restoreSilvaAccess({floors});

  return floors;
}

/** Retrofit only the unused official crypt floor square. An editor's custom
 * portal or floor with this ID is never overwritten; all explored/loot state is kept. */
export function installLacus(s:Pick<GameState,'floors'>):boolean{
 const crypt=s.floors[2],tile=crypt?.tiles[LACUS_CRYPT.y]?.[LACUS_CRYPT.x],gate=crypt?.tiles[7]?.[7];
 if(!crypt||crypt.width!==11||crypt.height!==29||gate?.kind!=='sealed_deep'||tile?.kind!=='floor'||tile.loot||tile.note||tile.catHole)return false;
 const existing=s.floors[LACUS];
 if(existing){
  if(!isLacusMap(existing))return false;
  const returnPortal=existing.tiles[LACUS_LADDER.y]?.[LACUS_LADDER.x]?.portal;
  if(returnPortal?.targetFloor!==2||returnPortal.targetX!==LACUS_CRYPT.x||returnPortal.targetY!==LACUS_CRYPT.y)return false;
 }
 if(tile.portal&&(tile.portal.targetFloor!==LACUS||tile.portal.targetX!==LACUS_LADDER.x||tile.portal.targetY!==LACUS_LADDER.y))return false;
 if(existing&&tile.portal)return false;
 if(!existing)s.floors={...s.floors,[LACUS]:buildFloorFromBlueprint(LACUS_BLUEPRINT)};
 if(!tile.portal){
  const tiles=crypt.tiles.map(row=>[...row]);
  tiles[LACUS_CRYPT.y][LACUS_CRYPT.x]={...tile,portal:{...LACUS_ENTRY_PORTAL}};
  s.floors={...s.floors,2:{...crypt,tiles}};
 }
 return true;
}

/** Strength measured on 1000 runs of three fights in a row without rest: attack only = 80 % won,
 * trip and strike = 85 %, sensible tactics = 97 %. Gear from the crypt raises the first two to 87 and 93 %. */
export function createInitialEnemies(packOverride?: StaticFloorsPack | null): DungeonEnemy[] {
  return outOfScrub(cloneEnemies((packOverride ?? STATIC_PACK).enemies));
}

/** Boxed enemies of the pack; the shipped floors have none, they are placed in the map editor. */
export function createInitialCrates(packOverride?: StaticFloorsPack | null): EnemyCrate[] {
  return outOfScrub(structuredClone((packOverride ?? STATIC_PACK).crates ?? []));
}

/** Bodies that lie in the dungeon from the start. This is where new gear comes from. */
export function createInitialContainers(packOverride?: StaticFloorsPack | null): WorldContainer[] {
  return outOfScrub(cloneContainers((packOverride ?? STATIC_PACK).containers));
}

const CLOSED: Partial<Record<TileKind, TileKind>> = { door_open: 'door_locked', secret_open: 'secret_wall' };
/** Fixed footprint of the cellar before the southern wing. Keep old migrations independent. */
export function withoutMuscaAnnex(f:FloorMap):FloorMap{
 if(f.id!==1||f.width!==14||f.height!==25)return f;
 const tiles=f.tiles.slice(0,21).map(row=>[...row]);
 tiles[20][8]={kind:'wall'};
 return {...f,height:21,tiles,explored:f.explored.slice(0,21),rooms:f.rooms?.filter(r=>r.id!=='bestiarium_alatum')};
}
const OLDA_ID='bestiary_fire_guardian_olda',FLY_CAGE_ID='bestiary_giant_fly';

/** Squares of the ways for the cat alone, by floor. In older saves they are plain rock. */
const CAT_WAYS: Partial<Record<FloorId, readonly string[]>> = {
  1: ['10,5', '11,5', '11,6', '12,5', '2,9', '2,10', '2,8'],
  2: ['1,7', '2,7', '1,6'],
};
/** Cuts the ways for the cat into the static floors of an older save. A floor somebody has rebuilt is left alone. */
export function installCatWays(state: Pick<GameState, 'floors' | 'seed'>): boolean {
  let done = false;
  const start = createInitialFloors(state.seed);
  for (const id of [1, 2] as FloorId[]) {
    const old = state.floors[id];
    const fresh = withoutInfill(id===1&&old?.height!==25?withoutMuscaAnnex(start[id]):start[id]);
    if (!old || old.width > fresh.width || old.height > fresh.height) continue;
    const mine = new Set(CAT_WAYS[id]);
    const at = (x: number, y: number): DungeonTile | undefined => old.tiles[y]?.[x];
    const shape = (t: DungeonTile | undefined) => (t ? CLOSED[t.kind] ?? t.kind : 'wall');
    // The pickaxe and the statue's chamber came to the crypt later; older saves get them by their own installers
    const added = id === 2 ? [BREACH, CAVE_PICKAXE, SANCTUM.old, ...roomSquares()] : [];
    const fits = fresh.tiles.every((row, y) =>
      row.every((t, x) => {
        if (added.some((p) => p.x === x && p.y === y)) return true;
        const addition=infillAt(id,x,y);
        if(addition)return shape(at(x,y))==='wall'||shape(at(x,y))===addition.kind;
        return mine.has(x + ',' + y) ? shape(at(x, y)) === 'wall' && !at(x, y)?.catHole : shape(at(x, y)) === shape(t);
      })
    );
    if (!fits) continue;
    state.floors[id] = {
      ...old,
      width: fresh.width,
      height: fresh.height,
      tiles: fresh.tiles.map((row, y) => row.map((t, x) => (mine.has(x + ',' + y) ? t : at(x, y) ?? t))),
      explored: fresh.explored.map((row, y) => row.map((_, x) => old.explored[y]?.[x] ?? false)),
    };
    done = true;
  }
  return done;
}
/** Expeditions saved before the Bestiary carry the smaller cellar with them. The new hall is joined to it from the
 * south and east, so nothing the party has done or marked moves. A cellar of another shape is left alone. */
export function installBestiary(state: Pick<GameState, 'floors' | 'enemies' | 'containers'>): boolean {
  const old = state.floors[1];
  const fresh = withoutInfill(withoutMuscaAnnex(buildFloorFromBlueprint(STATIC_PACK.floors.find((f) => f.id === 1)!)));
  if (old?.width !== 11 || old.height !== 10) return false;
  const joined = (x: number, y: number) => (y === 8 && x === 7) || CAT_WAYS[1]!.includes(x + ',' + y);
  const same = old.tiles.every((row, y) =>
    row.every((t, x) => (CLOSED[t.kind] ?? t.kind) === (joined(x, y) || y === 9 ? 'wall' : fresh.tiles[y][x].kind))
  );
  if (!same) return false;
  const kept = (x: number, y: number) => (y < 9 && x < 11 && !joined(x, y) ? old.tiles[y][x] : undefined);
  const { looseBrick, loot } = fresh.tiles[5][0];
  state.floors[1] = {
    ...old,
    width: fresh.width,
    height: fresh.height,
    tiles: fresh.tiles.map((row, y) => row.map((t, x) => kept(x, y) ?? t)),
    explored: fresh.explored.map((row, y) => row.map((_, x) => old.explored[y]?.[x] ?? false)),
    rooms: [...(old.rooms ?? []), ...(fresh.rooms ?? [])],
  };
  Object.assign(state.floors[1].tiles[5][0], { looseBrick, loot });
  state.enemies.push(...createInitialEnemies().filter((e) => e.caged && e.id!==FLY_CAGE_ID && !state.enemies.some((o) => o.id === e.id)).map(e=>e.id===OLDA_ID?{...e,x:8,y:19}:e));
  const body = state.containers.find((c) => c.id === 'body_pilgrim');
  const now = createInitialContainers().find((c) => c.id === 'body_pilgrim');
  if (body && now) body.subtitle = now.subtitle;
  return true;
}

/** Southern wing through the old right-hand grate; preserve all existing map coordinates,
 * player marks and opened gates. Olda moves only if still securely in his original cage. */
export function installMuscaBestiary(s:Pick<GameState,'floors'|'enemies'|'containers'|'crates'|'floor'|'x'|'y'|'activeEnemyId'>):boolean{
 const old=s.floors[1];
 if(old?.width!==14||old.height!==21)return false;
 const fresh=buildFloorFromBlueprint(STATIC_PACK.floors.find(f=>f.id===1)!);
 const before=withoutMuscaAnnex(fresh);
 if(old.name!==before.name||old.tiles[18]?.[8]?.lockKey!=='bestiary_key'||old.tiles[18]?.[7]?.note?.book!=='bestiary')return false;
 const shape=(k:TileKind)=>CLOSED[k]??k;
 if(!before.tiles.every((row,y)=>row.every((t,x)=>{
  const a=old.tiles[y]?.[x];if(!a)return false;
  return shape(a.kind)===t.kind||((infillAt(1,x,y)||CAT_WAYS[1]!.includes(x+','+y))&&a.kind==='wall');
 })))return false;
 const rock=old.tiles[20][8];
 if(rock.kind!=='wall'||Object.keys(rock).some(k=>k!=='kind'&&k!=='chalkMark'))return false;
 if([s,...s.enemies,...s.containers,...(s.crates??[])].some(o=>o.floor===1&&(o.y>=21||o.y===20&&o.x===8)))return false;
 const tiles=old.tiles.map(row=>[...row]);
 tiles[20][8]={...fresh.tiles[20][8],...(rock.chalkMark?{chalkMark:true}:{})};
 tiles.push(...fresh.tiles.slice(21));
 const outer=tiles[18][8];
 if(!outer.note)tiles[18][8]={...outer,note:fresh.tiles[18][8].note};
 const book=tiles[18][7];
 if(book.note?.body==='Kniha o všem, co žije v klecích.')tiles[18][7]={...book,note:fresh.tiles[18][7].note};
 const olda=s.enemies.find(e=>e.id===OLDA_ID);
 if(olda&&!olda.defeated&&olda.caged&&olda.floor===1&&olda.x===8&&olda.y===19&&outer.kind==='door_locked'&&s.activeEnemyId!==olda.id){
  olda.x=6;olda.y=22;
  if(olda.roam&&olda.roam.homeX===8&&olda.roam.homeY===19){olda.roam.homeX=6;olda.roam.homeY=22;}
  if(outer.doorUnlocked)tiles[22][7]={...tiles[22][7],doorUnlocked:true};
 }
 const annex=fresh.rooms?.find(r=>r.id==='bestiarium_alatum');
 s.floors[1]={...old,height:fresh.height,tiles,explored:[...old.explored,...fresh.explored.slice(21)],rooms:[...(old.rooms??[]),...(annex?[annex]:[])]};
 if(!s.enemies.some(e=>e.id===FLY_CAGE_ID))s.enemies.push(createInitialEnemies().find(e=>e.id===FLY_CAGE_ID)!);
 return true;
}

/** Fixed encounters: two specimens, so the first can be fought and the second controlled. */
export const MUSCA_TEST_SPAWNS=[[6,1],[1,5]] as const;
/** Install on an old expedition once per stable id; slain flies stay slain. */
export function installMuscaSpawns(s:Pick<GameState,'floors'|'enemies'>&Partial<Pick<GameState,'floor'|'x'|'y'>>):void{
 // A custom scenario may intentionally contain none of the original crypt's inhabitants.
 if(!s.enemies.some(e=>e.id==='wraith_censer'))return;
 for(const [x,y] of MUSCA_TEST_SPAWNS){
  const e=createEnemyPreset('giant_fly',2,x,y,'musca_test');
  const tile=s.floors[2]?.tiles[y]?.[x];
  if(!(s.floor===2&&s.x===x&&s.y===y)&&tile?.kind==='floor'&&!tile.loot&&!tile.facility&&!s.enemies.some(a=>a.id===e.id||(!a.defeated&&a.floor===2&&a.x===x&&a.y===y)))s.enemies.push(e);
 }
}
