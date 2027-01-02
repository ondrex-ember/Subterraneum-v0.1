import {installSilva,lazySilvaPortal} from './silvaOccidentalis';
import {seamStep} from './seams';
import {SILVA_WEST,SILVA_CAVE,inSilvaWest} from './silvaOccidentalisData';
import {installPalus,lazyPalusPortal} from './palus';
import {PALUS,PALUS_TUNNEL,inPalus} from './palusData';
import {cellaSlot} from './cellaLayout';
import {MELEE_MODE_SPECS} from './meleeCombat';
import {directionMode, canWeaponParry, hasMeleeShield} from './meleeAdapter';
import type {MeleeAttackMode} from './types';
import {infillAt,INFILL_GRATE_XP} from './staticInfill';
import {installCellaWinged} from './cellaWinged';
import {installCellaFly} from './cellaFly';
import {installCellaSpider,isCellaFriend} from './cellaSpider';
import {axeByStove,bookShown,cellaHas} from './cellaFeatures';
import {containerItems,studied} from './library';
import {generatedEnemyOrigin} from './world/worldStore';
import {questActionHere,useQuestAction} from './quests/questProgress';
import {openOnFoot} from './monasterySolids';
import {leaveRemains} from './remains';
import { LADDER, PRECINCT, WALLS, homeDoor, onMap, openMainGate, outside, PLAN, applyPonds, footing, pondDepth } from './precinctData';
import { PONDS, SLUICES, flowing, fullPonds, sluiceAt, stepPonds } from './ponds';
import { DROWN_HURT, barredByIce, deepAt, holeOfPond, maxBreath, onIce, openHole, sunkenAt, swimming, underIce } from './swim';
import {crackBetween} from './cracks';
import {hasGift} from './catBond';
import {holeWords} from './catWays';
import {burstCrate,cagedBehind,crateAt,crateLabel,crateSensing,isCaged,type EnemyCrate} from './enemyCrates';
import {isSpider,sameBrood} from './spiderNest';
import {silkOf} from './spiderSilk';
import {descend,leaveWorld} from './worlds';
import {drinkTonic,installTonicBrick,TONIC,TONIC_DROP,tonicSource,tonicTarget} from './tonic';
import {gardenTime,PREPARATIONS,prepareBandage,tendTrough,troughIndex,troughLabel,type WinterGarden} from './winterGarden';
import {createFriendlyCat,reconcileFriendlyCat} from './friendlyCat';
import {applySurvivalEffort,fatiguePenalty,feedSurvival,recoverSurvival,survivalNeeded,freshSurvival,SHORT_REST_FUEL,type SurvivalEffort} from './survival';
import {slingBlocker,slingTarget,rangedOpponent,stoneTarget} from './slingSystem';
import {effectiveLight,fireInReach,FIRE_INTERACT_LABEL,fireKey,campRestBlocker,shortCaveRestBlocker,campMeal,CAMP_REST_FUEL,CAMP_REST_CALM,installCaveCamp} from './caveFire';
import {onLevel,levelCell,reliefAction,reliefTarget,RELIEF_LABEL} from './world/caveLevels';
import {floorOf,stairAction,stairOf,towerStep,type TowerPlace} from './churchTower';
import {CAVE_PIT} from './world/caveRelief';
import {fallDice} from './pitFall';
import { createInitialContainers, createInitialCrates, createInitialEnemies, createInitialFloors, scatterAntimony } from './dungeonData';
import { itemDef, ItemId, itemName } from './itemCatalog';
import { bagCount, carriedItems, changeBag, fitsInBag, forgetLent, lend, lentCount, refreshMember, takeBack } from './inventory';
import { CABINET_STOCK, isCabinet } from './cabinets';
import {
  abilityMod,
  buildMoraleOverrideIntent,
  chooseEnemyTarget,
  chooseNextEnemyIntentIndex,
  computeDamageAgainstEnemy,
  evaluateEnemyMorale,
  formatRollModeTag,
  getCalmModifiers,
  getEnemyAttackRollMode,
  getTacticalActionMeta,
  resolveRollMode,
  rollD20Mode,
  attackHits,
  BARE_HANDS,
  BLINDED_DAMAGE_MULT,
  UNBALANCED_DAMAGE_BONUS,
  BLEED_TURNS,
  CELLA_WARMTH,
  cellaWarmth,
  restedCalm,
} from './dndRules';
import {
  advanceMonastery,
  canStartJob,
  createMonasteryState,
  FACILITIES,
  facilityNote,
  FUEL_LABEL,
  FUEL_SECONDS,
  HOME_FUEL_MAX,
  HOME_POS,
  HomeAction,
  HomeStock,
  JOB_DEFS,
  MONASTERY_FLOOR,
  CELLA_DESK,
  DESK_OUT,
  wallFacilityFacing,
} from './monasteryData';
import {YARD_ENTRY,practising} from './physicsYard';
import { MERCENARY_NAMES, mercText, type MercenaryId } from './mercenary';
import { GAME_STATE_VERSION } from './saveState';
import {newExpeditionId} from './expeditionResult';
import {createWorld, tileAt, patchTile, revealAt, getLocationInfo, syncWorldEnemies, markDefeated, installCavePickaxe, canCollectWorldLoot,rememberEnemyRoam,noteDeepLoot,deepFoesToday,DEEP_FOES_WITH_XP} from './world/worldStore';
import {BREACH,CAVE_ENTRY,CAVE_PICKAXE,SANCTUM} from './world/caveData';
import {facesStatue,installSanctum,PORTAL_TILE} from './sanctum';
import {forageInReach,forageDuration} from './world/caveForage';
import {coldStove,stoveLit,useStove} from './stove';
import {harvestWood,woodBlocker,woodLabel,woodSpot} from './woodcutting';
import {hash32,TILE_METERS} from './world/coords';
import {pickLine,recordSpeech} from './speech';
import {restStone,stoneInReach,takeStone,unrestStone} from './looseStones';
import {ZONE_NAMES,type Zone} from './stoneThrow';
import {buildOf,canAimAtHead,stoneChance,stoneZone,throwLevel,STONE_RANGE,type StoneAim} from './stoneOdds';
import {burnTorch,torchBlocker,kindleTorch,torchReserve,bestTorch,torchCount,cheapestTorch,type TorchItemId} from './torchSystem';
import {generatedAnimalLoot} from './survivalRecipes';
import {installGallery,GALLERY,GALLERY_ENTRY} from './galleryData';
import {beakInReachOfHand} from './beakThings';
import {installWingedFoes} from './wingedFoes';
import { HERO } from './hero';
import {passageCrossing} from './wellPassage';
import {UNDERCROFT,STAIR_TOP,STAIR_FOOT,DOOR,CABINET,installUndercroft,stairCrossing,undercroftCrossing,undercroftStair,wallBetween} from './undercroft';
import {sourceBlocker,sourceLabel,useSource,waterSource,WELL_EXIT} from './water';
import {castSpell,isIced,spellAtFoe,spellBlocker,settleSpellKill,SPELL_RANGE,type SpellId} from './spells';
import {isDormantStoneGiant,isStoneGiant} from "./stoneGiant";
import {dormantWinged} from "./winged";
import {provokeWinged,provokeStoneGiant,provokeSpiderBrood,spiderRound,advanceEnemyExploration,openingSurprise,markEnemyEngaged,rememberRangedWound,campThreats,approachCamp,explorationSignals,ageExplorationSmoke,callForAid,advanceCombatAid,hasLivingRetreat,retreatLivingHumanoid,gridDistance,drawToNoise,visibleEnemyIds,type ExplorationTrigger} from './enemyRoaming';
import {recordEnemyAttackSound,recordEnemyDefenseSound,recordSpiderSupport} from './audio/combatTrace';
import {gendered} from './grammar';
import {
  ContainerIconKind,
  ContainerItem,
  Direction,
  DungeonEnemy,
  DungeonTile,
  EnemyCondition,
  EnemyDamageTrait,
  LocationId,
  GameState,
  LogEntry,
  LootEntry,
  PartyMember,
  WorldContainer,
} from './types';

export const DIR_VECTORS: Record<Direction, { dx: number; dy: number; label: string; short: string }> = {
  0: { dx: 0, dy: -1, label: 'Sever', short: 'S' },
  1: { dx: 1, dy: 0, label: 'Východ', short: 'V' },
  2: { dx: 0, dy: 1, label: 'Jih', short: 'J' },
  3: { dx: -1, dy: 0, label: 'Západ', short: 'Z' },
};

export type RollFn = (sides: number) => number;

/** Deterministic Mulberry32 step advancing state.rngState so every run is reproducible. */
export function nextSeededRoll(state: GameState, sides: number): number {
  const s = Math.max(1, Math.floor(sides));
  let a = (state.rngState | 0) + 0x6d2b79f5;
  state.rngState = a >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return Math.floor(u * s) + 1;
}

export function resolveRollFn(state: GameState, customRoll?: RollFn): RollFn {
  if (customRoll) return customRoll;
  return (sides: number) => nextSeededRoll(state, sides);
}

export const defaultRoll: RollFn = (sides) => Math.floor(Math.random() * sides) + 1;

export function cloneState(state: GameState): GameState {
  // The abbey grounds are thousands of squares that hardly ever change; copies share them, patchTile writes beside them
  const grounds = state.floors[PRECINCT];
  if (!grounds) return structuredClone(state);
  const { [PRECINCT]: _shared, ...floors } = state.floors;
  // Worlds the party is not in are only ever replaced, see worlds.ts
  const { worlds, ...rest } = state;
  const next = structuredClone({ ...rest, floors }) as GameState;
  if (worlds) next.worlds = worlds;
  next.floors[PRECINCT] = { ...grounds };
  return next;
}

function directionFromTo(ax: number, ay: number, bx: number, by: number, fallback: Direction): Direction {
  const dx = bx - ax;
  const dy = by - ay;
  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx > 0) return 1;
    if (dx < 0) return 3;
  } else {
    if (dy > 0) return 2;
    if (dy < 0) return 0;
  }
  return fallback;
}

export function revealAround(state:GameState,floorId:LocationId,cx:number,cy:number):void{
  revealAt(state,floorId,cx,cy,getLocationInfo(state,floorId).isOutdoors||floorId===MONASTERY_FLOOR?2:1);
}

/** How many chronicle lines a save carries. */
export const LOG_KEEP=80;

export function appendLog(
  state: GameState,
  kind: LogEntry['kind'],
  text: string,
  rollBadge?: string,
  topic?: LogEntry['topic']
): void {
  state.logs.unshift({
    id: state.nextLogId++,
    kind,
    text: mercText(text, state.party.havel.name),
    rollBadge,
    ...(topic&&{topic}),
  });
  if (state.logs.length > LOG_KEEP) {
    state.logs.length = LOG_KEEP;
  }
}

export function pushFx(state: GameState, fx: NonNullable<GameState['lastFx']>): void {
  state.lastFx = fx;
  state.recentFx = [...(state.recentFx ?? []).slice(-3), fx];
}

export function createInitialGameState(seed = 1465, autoStart = false, mercenary: MercenaryId = 'hanus'): GameState {
  const floors = createInitialFloors(seed);
  const enemies = createInitialEnemies();
  scatterAntimony(seed, floors, enemies);

  const state: GameState = {
    stateVersion: GAME_STATE_VERSION,
    expeditionId:newExpeditionId(),
    mode: autoStart ? 'playing' : 'title',
    outcome: null,
    seed,
    rngState: (seed * 2654435761) >>> 0 || 1465,
    world:createWorld(seed),
    breachAttempts:0,
    objectiveReached:false,
    expeditionStarted:true,
    floor: 1,
    x: 3,
    y: 8,
    dir: 0, // Facing North straight down an open 5-tile vaulted stone corridor!
    steps: 0,
    torchFuel: 88,
    torchKind:'torch_resin',
    calm: 92,
    survival:freshSurvival(),
    visionCloudedTurns: 0,
    grose: 14,
    secretsFound: 0,
    totalSecrets: 1,
    monastery: createMonasteryState(),
    friendlyCat:createFriendlyCat(),
    bag: { flint_steel:1, torch_resin: 3, bandage: 3, smoke_pellet: 2, lockpick: 2, bread: 2 },
    quick: ['smoke_pellet', 'bandage'],
    deathSaves: null,
    injuryDays: 0,
    party: {
      player: {
        id: 'player',
        name: HERO.name,
        role: 'Kronikář & Ranhojič',
        level: 1,
        xp: 20,
        nextLevelXp: 100,
        hp: 24,
        maxHp: 24,
        base: { ac: 12, stats: { sil: 0, obr: 2, odo: 1, duv: 3, vul: 2, cha: 2 } },
        ac: 0,
        stats: { sil: 0, obr: 0, odo: 0, duv: 0, vul: 0, cha: 0 },
        gear: { weapon: 'pilgrim_staff', offhand: null, armor: 'kutna', relic: null },
        guarding: false,
      },
      havel: {
        id: 'havel',
        name: MERCENARY_NAMES[mercenary],
        role: 'Žoldnéř · Hlídka',
        level: 1,
        xp: 20,
        nextLevelXp: 100,
        hp: 32,
        maxHp: 32,
        base: { ac: 11, stats: { sil: 3, obr: 1, odo: 2, duv: 1, vul: 1, cha: 0 } },
        ac: 0,
        stats: { sil: 0, obr: 0, odo: 0, duv: 0, vul: 0, cha: 0 },
        gear: { weapon: 'iron_flail', offhand: 'wooden_shield', armor: 'gambeson', relic: null },
        guarding: false,
      },
    },
    floors,
    enemies,
    containers: createInitialContainers(),
    crates: createInitialCrates(),
    activeContainerId: null,
    activeEnemyId: null,
    initiative: null,
    combatTurn: 'party',
    actedThisRound: { player: false, havel: false },
    activeInscription: null,
    logs: [],
    nextLogId: 1,
    lastFx: null,
    recentFx: [],
  };

  installCellaFly(state);
  installCellaSpider(state);
  installCellaWinged(state);
  installWingedFoes(state);
  state.startedWith={items:carriedItems(state),grose:state.grose};
  installCavePickaxe(state);
  installSanctum(state);
  installCaveCamp(state);
  installTonicBrick(state);
  refreshMember(state.party.player);
  refreshMember(state.party.havel);
  revealAround(state, 1, 3, 8);
  appendLog(
    state,
    'narrative',
    'Sestoupil jsi s Havlem do starých sklepů pod klášterem. Pochodeň praská a chodba se otevírá na sever.'
  );
  return state;
}

export function getTileAt(state:GameState,floorId:LocationId,x:number,y:number):DungeonTile|null{
  return tileAt(state,floorId,x,y)??null;
}

export function getEnemyAt(state: GameState, floorId: LocationId, x: number, y: number): DungeonEnemy | undefined {
  return state.enemies.find((e) => !isCellaFriend(e) && !e.defeated && e.floor === floorId && e.x === x && e.y === y);
}

export function getContainerAt(
  state: GameState,
  floorId: LocationId,
  x: number,
  y: number
): WorldContainer | undefined {
  return (
    state.containers.find((c) => !c.looted && c.floor === floorId && c.x === x && c.y === y) ??
    state.containers.find((c) => c.floor === floorId && c.x === x && c.y === y)
  );
}

export const DROPPED_PACK_PREFIX = 'dropped_';

/** Unsearched container underfoot or ahead: a found one, or the pack the party put down itself. */
function findContainerInReach(state: GameState, ownPack: boolean): WorldContainer | undefined {
  const front = getFrontCoords(state);
  return [
    getContainerAt(state, state.floor, state.x, state.y),
    crackBetween(state.floor, state, front) ? undefined : getContainerAt(state, state.floor, front.x, front.y),
  ].find((c) => c && !c.looted && c.id.startsWith(DROPPED_PACK_PREFIX) === ownPack);
}

/** A searched body stays where it lies; the party's own emptied pack goes away. */
function removeEmptiedPack(state: GameState, container: WorldContainer): void {
  if (container.items.length === 0 && (container.kind === 'web' || container.id.startsWith(DROPPED_PACK_PREFIX))) {
    state.containers = state.containers.filter((c) => c.id !== container.id);
  }
}

export function isPassable(tile: DungeonTile | null): boolean {
  if (!tile) return false;
  return (
    tile.kind === 'floor' ||
    tile.kind === 'door_open' ||
    tile.kind === 'secret_open' ||
    tile.kind === 'hatch_up' ||
    tile.kind === 'hatch_down' ||
    tile.kind === 'stairs_up' ||
    tile.kind === 'stairs_down' ||
    tile.kind === 'alcove' ||
    tile.kind === 'inscription' ||
    tile.kind === 'water' ||
    tile.kind === 'gas' ||
    tile.kind === 'shrine' ||
    tile.kind === 'monastery_up' ||
    tile.kind === 'monastery_down' ||
    tile.kind === 'foculus_up' || tile.kind==='breach' || tile.kind==='breach_return'
  );
}

/** On arrival face into the destination, never a solid face or the portal just used.
 * This also corrects the former south-facing stairs stored in older expeditions. */
export function arrivalDirection(state: GameState, preferred: Direction): Direction {
  const portals=new Set<DungeonTile['kind']>(['hatch_up','hatch_down','stairs_up','stairs_down','monastery_up','monastery_down','foculus_up','breach','breach_return']);
  for(const delta of [0,1,3,2]){
    const dir=((preferred+delta)%4) as Direction,v=DIR_VECTORS[dir];
    const tile=getTileAt(state,state.floor,state.x+v.dx,state.y+v.dy);
    if(isPassable(tile)&&tile&&!portals.has(tile.kind))return dir;
  }
  return preferred;
}

export function getFrontCoords(state: GameState): { x: number; y: number } {
  const v = DIR_VECTORS[state.dir];
  return { x: state.x + v.dx, y: state.y + v.dy };
}

/** Single unified combat engagement: rotates camera to face enemy, clears stale shields, rolls Initiative. */
function engageEnemy(
  state: GameState,
  enemy: DungeonEnemy,
  roll: RollFn,
  approachText: string,
  partyApproached=true,
  forcedSurprise?:'enemy'
): void {
  if(isDormantStoneGiant(enemy)||dormantWinged(enemy))return;
  const surprise=forcedSurprise??openingSurprise(state,enemy,partyApproached);
  markEnemyEngaged(state,enemy);
  delete state.explorationSmoke;
  state.dir = directionFromTo(state.x, state.y, enemy.x, enemy.y, state.dir);
  delete state.slingReady;delete state.rangedEnemyId;
  state.activeEnemyId = enemy.id;
  state.activeContainerId = null;
  state.activeInscription = null;
  state.combatTurn = 'party';
  state.actedThisRound = { player: false, havel: false };
  state.party.player.guarding = false;
  state.party.havel.guarding = false;

  const partyInitMod = Math.max(state.party.player.stats.obr, state.party.havel.stats.obr);
  const enemyInitMod = abilityMod(enemy.dnd.abilities.obr);
  const partyRoll = rollD20Mode(roll,surprise==='party'?'advantage':'normal').value + partyInitMod;
  const enemyRoll = rollD20Mode(roll,surprise==='enemy'?'advantage':'normal').value + enemyInitMod;
  const order: ('party' | 'enemy')[] = isStoneGiant(enemy)||partyRoll >= enemyRoll ? ['party', 'enemy'] : ['enemy', 'party'];

  state.initiative = {
    round: 1,
    partyRoll,
    enemyRoll,
    order,
  };

  if(isStoneGiant(enemy))appendLog(state,'narrative','Obr se probouzí pomalu; družina má první úder.');
  if(surprise==='party')appendLog(state,'combo','Přepad ze stínu! Družina má výhodu na iniciativu.');
  if(forcedSurprise==='enemy')appendLog(state,'warning','Přepadení tábořiště! Útočník má výhodu na iniciativu.');
  else if(surprise==='enemy')appendLog(state,'warning','Had číhal stočený v úkrytu. Pasivní Postřeh nestačil (DC 13); had má výhodu na iniciativu.');
  appendLog(
    state,
    'combat',
    approachText,
    `Iniciativa: Družina ${partyRoll} vs ${enemy.name} ${enemyRoll}`
  );

  if (order[0] === 'enemy') {
    state.initiative.round = 0; // the opening strike comes before round 1
    appendLog(state, 'warning', `${enemy.name} je rychlejší a útočí první!`);
    resolveEnemyTurn(state, enemy, roll);
  }
}

/** A living enemy on one of the four neighbouring tiles, the one ahead first. */
function findAdjacentEnemy(state: GameState): DungeonEnemy | undefined {
  for (const turn of [0, 1, 3, 2]) {
    const v = DIR_VECTORS[((state.dir + turn) % 4) as Direction];
    const enemy = getEnemyAt(state, state.floor, state.x + v.dx, state.y + v.dy);
    if (enemy&&!isDormantStoneGiant(enemy)&&!dormantWinged(enemy)) return enemy;
  }
  return undefined;
}

export function turnParty(state: GameState, delta: -1 | 1): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId) return state;
  const next = cloneState(state);
  next.dir = ((((next.dir + delta) % 4) + 4) % 4) as Direction;
  next.activeInscription = null;
  next.activeContainerId = null;
  return next;
}

export function setPartyDirection(state: GameState, dir: Direction): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId || state.dir === dir) return state;
  const next = cloneState(state);
  next.dir = dir;
  return next;
}

export function moveParty(
  state:GameState, moveKind:'forward'|'backward'|'strafe_left'|'strafe_right', customRoll?:RollFn, chunkReady?:(x:number,y:number)=>boolean, realtimeMode=false, leap=false, onFoot=false
):ReturnType<typeof movePartyCore>{
  const result=movePartyCore(state,moveKind,customRoll,chunkReady,realtimeMode,leap,onFoot);
  if(result.state===state)return result;
  // Walking home ends the desk's shortcut
  if(result.state.floor===MONASTERY_FLOOR&&result.state.fromDesk){delete result.state.fromDesk;delete result.state.yard;}
  // and whoever has left the pit or the rock is on the ground again
  if(result.state.relief&&!onLevel(result.state))delete result.state.relief;
  return {...result,state:reconcileFriendlyCat(result.state,state)};
}
function movePartyCore(
  state: GameState,
  moveKind: 'forward' | 'backward' | 'strafe_left' | 'strafe_right',
  customRoll?: RollFn,
  chunkReady?: (x:number,y:number)=>boolean,
  realtimeMode = false,
  leap = false,
  onFoot = false
): { state: GameState; moved: boolean; bumpReason?: string; steppedWater?: boolean } {
  if (state.mode !== 'playing' || state.activeEnemyId) {
    return { state, moved: false };
  }

  const dirOffset =
    moveKind === 'forward' ? 0 : moveKind === 'backward' ? 2 : moveKind === 'strafe_right' ? 1 : 3;
  const moveDir = ((state.dir + dirOffset) % 4) as Direction;
  // Off a shared square over a border (seams.ts): first onto the other map, then the step is taken there
  const over=seamStep(state.floors,state.floor,state.x,state.y,moveDir);
  if(over){
    const there=cloneState(state);
    if(changeFloor(there,over))return movePartyCore(there,moveKind,customRoll,chunkReady,realtimeMode,leap,onFoot);
  }
  const vec = DIR_VECTORS[moveDir];
  const tx = state.x + vec.dx;
  const ty = state.y + vec.dy;

  if(state.floor===3&&chunkReady&&!chunkReady(tx,ty))return {state,moved:false,bumpReason:'chunk_loading'};
  const targetTile = getTileAt(state, state.floor, tx, ty);
  const next = cloneState(state);
  if(next.explorationSmoke?.floor!==next.floor)delete next.explorationSmoke;
  const roll = resolveRollFn(next, customRoll);
  next.activeInscription = null;
  next.activeContainerId = null;

  // The spiral stair of the tower and its two doors (the free view climbs it with its own legs: walkTower)
  const tower=leap||onFoot?null:towerStep(next,moveDir,moveKind==='backward');
  if(tower){
    if('bump' in tower){
      if (next.logs[0]?.text !== tower.bump) appendLog(next, 'narrative', tower.bump);
      return { state: next, moved: false, bumpReason: tower.bump };
    }
    takeTowerPlace(next,tower);
    spendReliefStep(next);
    return { state: next, moved: true };
  }

  // On the bottom of the pit and on top of the overhang one walks the ledge and nothing else
  const level=onLevel(state);
  if(level){
    const floor=floorOf(level);
    if(!levelCell(level,tx,ty)){
      const reason=floor?floor.wall
        :stairOf(level)?'Po točitých schodech se jde jen nahoru, nebo dolů.'
        :level==='pit'?'Hladká skalní stěna. Nahoru jen po laně [F].'
        :state.x===10&&moveDir===3?'Hrana převisu. Dolů do vody se dá skočit [F].':'Dál už převis nevede.';
      if (next.logs[0]?.text !== reason) appendLog(next, 'narrative', reason);
      return { state: next, moved: false, bumpReason: reason };
    }
    next.x=tx;next.y=ty;
    spendReliefStep(next);
    return { state: next, moved: true };
  }

  // Deep water is no wall to the party: they swim it (swim.ts)
  // (the free view also walks the pulpit and behind the abbot's table: monasterySolids keeps it out of the wood)
  if ((!isPassable(targetTile) && !(onFoot&&openOnFoot(targetTile)) && !deepAt(state, tx, ty)) || crateAt(state, state.floor, tx, ty)) {
    const reason =
      crateAt(state, state.floor, tx, ty)
        ? 'V cestě stojí zatlučená bedna. Něco se v ní hýbe [F].'
        : targetTile?.kind === 'door_locked'
        ? targetTile.doorUnlocked?'Mříž je přivřená. Otevři ji [F].':targetTile.barred?targetTile.barFrom===undefined?'Mříž se ani nehne. Zevnitř ji drží závora.':'Mříž se ani nehne. Drží ji závora.':targetTile.lockKey?'Mříž se ani nehne. Tenhle zámek chce svůj klíč.':'Kovaná mříž je zamčená. Klikni na mříž nebo stiskni [F] pro akci.'
        : targetTile?.kind === 'secret_wall'
        ? 'Zeď vypadá pevně, ale spára kolem kamene se lehce drolí… zkus ji prohledat [F].'
        : targetTile?.kind === 'breachable_wall'
        ? 'Zeď s puklinou. Rozbij ji krumpáčem [F].'
        : facesStatue(state,{x:tx,y:ty})
        ? 'Za soškou je jen slepá zeď. Pokloň se jí [F].'
        : targetTile?.kind === 'sealed_deep'
        ? 'Zapečetěná brána do 3. patra. Klikni na ni nebo stiskni [F] pro prohlídku.'
        : targetTile?.kind==='cave_pit'
        ? 'Před tebou zeje hluboká propast. Bez jištění do ní nevstoupíš.'
        : targetTile?.kind==='cave_pool'
        ? 'Pod skalním převisem je voda příliš hluboká na brodění.'
        : targetTile?.kind==='cave_rock'
        ? 'V cestě stojí skalní pilíř; obejdi ho.'
        : 'Cesta je zablokovaná.';
    if (next.logs[0]?.text !== reason) appendLog(next, 'narrative', reason);
    return { state: next, moved: false, bumpReason: reason };
  }

  // The free view meets the rail of the stair in the church as walls of its own, in metres
  if (!(onFoot && state.floor === PRECINCT) && wallBetween(state.floor, state.x, state.y, tx, ty)) {
    const reason = 'Mezi tím a tebou stojí zeď.';
    if (next.logs[0]?.text !== reason) appendLog(next, 'narrative', reason);
    return { state: next, moved: false, bumpReason: reason };
  }

  if (barredByIce(state, tx, ty)) {
    const reason = 'Nad hlavou led a tady je mělko. Tudy to nejde.';
    if (next.logs[0]?.text !== reason) appendLog(next, 'narrative', reason);
    return { state: next, moved: false, bumpReason: reason };
  }

  if (!leap && crackBetween(state.floor, state, { x: tx, y: ty })) {
    const reason = 'V podlaze zeje puklina. Přes ni jen skokem.';
    if (next.logs[0]?.text !== reason) appendLog(next, 'narrative', reason);
    return { state: next, moved: false, bumpReason: reason };
  }

  // Check if an enemy stands on target tile -> in turn-based mode engage; in realtime3d mode body collision handles spacing
  const enemy = getEnemyAt(next, next.floor, tx, ty);
  if (enemy && !realtimeMode) {
    if(dormantWinged(enemy)){
      const reason='Zvíře zůstává klidné. Můžeš jej obejít.';
      return {state:next,moved:false,bumpReason:reason};
    }
    if(isDormantStoneGiant(enemy)){
      const reason='Kamenný obr stojí klidně. Můžeš jej obejít.';
      if(next.logs[0]?.text!==reason)appendLog(next,'narrative',reason);
      return {state:next,moved:false,bumpReason:reason};
    }
    engageEnemy(next, enemy, roll, `V chodbě před tebou stojí ${enemy.name}! (${enemy.subtitle})`);
    return { state: next, moved: false, bumpReason: 'combat_start' };
  }

  next.x = tx;
  next.y = ty;
  next.steps += 1;
  const iced=(targetTile?.kind==='water'&&isIced(state,state.floor,tx,ty))||onIce(state,tx,ty);
  const swam=swimming(state);
  if(next.floor===3){next.world.forageClock=(next.world.forageClock??0)+1;survivalEffort(next,targetTile?.kind==='water'&&!iced?'water':'step');}
  if(next.lux&&--next.lux<=0){delete next.lux;appendLog(next,'warning','Světlo formule pohaslo.');}
  if(next.ice&&--next.ice.left<=0)delete next.ice;
  next.visionCloudedTurns = 0;
  if(next.floor===2&&targetTile?.kind==='breach'&&next.world.breached){
    descend(next);
    delete next.explorationSmoke;next.floor=3;next.x=CAVE_ENTRY.x;next.y=CAVE_ENTRY.y;next.dir=arrivalDirection(next,CAVE_ENTRY.dir);
    syncWorldEnemies(next);revealAround(next,3,next.x,next.y);
    appendLog(next,'narrative','Prošel jsi portálem a stojíš v obrovské přírodní jeskyni. Za třemi průchody pokračuje nekonečná Subterra.');
    return {state:next,moved:true};
  }
  if(next.floor===3&&targetTile?.kind==='breach_return'){
    delete next.explorationSmoke;delete next.slingReady;delete next.rangedEnemyId;next.floor=2;next.x=BREACH.returnX;next.y=BREACH.returnY;next.dir=arrivalDirection(next,BREACH.returnDir);
    syncWorldEnemies(next);revealAround(next,2,next.x,next.y);
    appendLog(next,'narrative','Prošel jsi portálem zpět do komory se soškou.');
    return {state:next,moved:true};
  }
  if(next.floor===3)syncWorldEnemies(next);
  else if(next.floor===MONASTERY_FLOOR||getLocationInfo(next).isOutdoors)leaveWorld(next);
  revealAround(next, next.floor, tx, ty);

  // Torch consumption indoors (Foculus is safe and runs local room clock)
  const currentMap = getLocationInfo(next);
  if (next.floor === MONASTERY_FLOOR) {
    advanceMonastery(next.monastery, 10); // local simulation, not Chronicon time
  } else if (!currentMap.isOutdoors) {
    const wasLit=next.torchFuel>0;
    burnTorch(next);
    if (effectiveLight(next) === 0 && targetTile?.kind !== 'gas') {
      next.calm = Math.max(0, next.calm - 6);
      if(wasLit)appendLog(next, 'warning', 'Pochodeň dohořela! Ve tmě klesá klid družiny a útoky mají nevýhodu.');
    }
  } else {
    // Outdoors twilight slightly calms nerves
    next.calm = Math.min(100, next.calm + 2);
  }

  // Out of the deep, by the bank or onto ice
  if(swam&&!swimming(next))appendLog(next,'narrative',iced?'Vylezl jsi na led.':'Zase cítíš dno pod nohama.');

  // Tile hazard & passive sensing
  let steppedWater = false;
  if (!swam && openHole(next, next.x, next.y) && swimming(next)) {
    // Through the hole: the water closes over him before he comes up in it
    steppedWater = true;
    appendLog(next, 'warning', 'Šlápl jsi do díry v ledu a zmizel pod hladinou. Ledová voda bere dech.');
    douseTorch(next);
    next.calm = Math.max(0, next.calm - 5);
  } else if (targetTile?.kind === 'water' && !iced) {
    steppedWater = true;
    appendLog(next, 'narrative', 'Ledová spodní voda ti sahá po kotníky. Šplouchání prozrazuje tvé kroky.');
  } else if (swimming(next)) {
    steppedWater = true;
    if(!swam)appendLog(next,'narrative','Ztratil jsi dno pod nohama. Plaveš.');
    if(sunkenAt(next,next.x,next.y))appendLog(next,'narrative','Pod tebou se na dně něco zaleskne.');
  } else if (pondDepth(next,tx,ty)>.15 && !iced) {
    const deep=pondDepth(next,tx,ty);steppedWater=deep>.3;
    if(!swam&&pondDepth(state,state.x,state.y)<=.15)appendLog(next,'narrative',`Brodíš se rybníkem, voda ti sahá ${deep<=.35?'po kotníky':deep<=.6?'po kolena':'po pás'}.`);
  } else if (targetTile?.kind === 'gas') {
    const calmMod = getCalmModifiers(next.calm);
    const save = roll(20) + next.party.player.stats.odo + calmMod.saveBonus;
    const lit = next.torchFuel > 0;
    next.torchFuel = Math.max(0, next.torchFuel - 8);
    if (save < 12) {
      next.party.player.hp = Math.max(1, next.party.player.hp - 3);
      next.calm = Math.max(0, next.calm - 8);
      appendLog(
        next,
        'warning',
        `Důlní zátuch! ${lit ? 'Plamen pochodně zmodral a vzduch' : 'Vzduch'} tě dusí (-3 HP, -8 Klid).`,
        `ODO d20: ${save} vs DC 12`
      );
    } else {
      appendLog(
        next,
        'roll',
        `Zátuch! ${lit ? 'Plamen zmodral, ale včas' : 'Včas'} jsi zadržel dech a přiložil mokrý šátek.`,
        `ODO d20: ${save} vs DC 12`
      );
    }
    if (lit && next.torchFuel === 0) {
      appendLog(next, 'warning', 'Pochodeň v zátuchu zhasla! Ve tmě klesá klid družiny a útoky mají nevýhodu.');
    }
  }

  // Whoever walks out of the deep, or onto ice, is at the surface again
  if(next.dive&&!swimming(next))delete next.dive;

  const sensing=crateSensing(next);
  if(sensing)openCrate(next,sensing,false);
  // Preserve the original contact rule in turn-based mode; in realtime3d mode continuous 3D AI drives foes.
  if (!realtimeMode) {
    // Nothing on land comes to blows with a swimmer
    const adjacent = swimming(next) || onLevel(next) ? undefined : findAdjacentEnemy(next);
    if(adjacent)engageEnemy(next, adjacent, roll, `Ze stínu před tebou vystoupil ${adjacent.name}! Připrav družinu.`);
    else advanceMap(next,'step',roll);
  }
  ageExplorationSmoke(next);
  // Half way along the passage to the well the crypt becomes the galleries, and back
  if(!next.activeEnemyId)crossPassage(next,onFoot?null:state);

  return { state: next, moved: true, steppedWater };
}

/** `from` is where the step started, or null for the free view, which changes the floors of the stair by itself. */
function crossPassage(state:GameState,from:GameState|null):void{
 const to=passageCrossing(state)??undercroftCrossing(state)??(from?stairCrossing(from,state):null);
 if(to)changeFloor(state,to);
}
function takeTowerPlace(state:GameState,to:TowerPlace):void{
 state.x=to.x;state.y=to.y;state.dir=to.dir;
 if(to.relief)state.relief=to.relief;else delete state.relief;
 if(to.climb!==undefined)state.climb=to.climb;else delete state.climb;
 delete state.explorationSmoke;delete state.slingReady;delete state.rangedEnemyId;
 revealAround(state,state.floor,state.x,state.y);
}
/** The free view has gone through a door of the tower stair, or a quarter turn further along it. */
export function walkTower(state:GameState,to:TowerPlace):GameState{
 if(state.mode!=='playing'||state.activeEnemyId)return state;
 const next=cloneState(state);
 takeTowerPlace(next,to);
 return reconcileFriendlyCat(next,state);
}
/** The free view has walked over the line in the turn of the stair: the same stone, another floor. */
export function takeStair(state:GameState,to:{floor:number;x:number;y:number}):GameState{
 if(state.mode!=='playing'||state.activeEnemyId)return state;
 const next=cloneState(state);
 if(!changeFloor(next,to))return state;
 return reconcileFriendlyCat(next,state);
}
/** False when the other map may not be built (an editor's own map stands in its place). */
function changeFloor(state:GameState,to:{floor:number;x:number;y:number}):boolean{
 if((to.floor===PALUS||to.floor===PALUS_TUNNEL)&&!installPalus(state))return false;
 if((to.floor===SILVA_WEST||to.floor===SILVA_CAVE)&&!installSilva(state))return false;
 if(to.floor===SILVA_WEST)installWingedFoes(state);
 if(to.floor===GALLERY){installGallery(state);installWingedFoes(state);}
 if(to.floor===UNDERCROFT)installUndercroft(state);
 delete state.explorationSmoke;delete state.slingReady;delete state.rangedEnemyId;
 state.floor=to.floor;state.x=to.x;state.y=to.y;
 syncWorldEnemies(state);revealAround(state,state.floor,state.x,state.y);
 return true;
}

/** Lets out what waits in a crate. The caller decides about the fight: contact in turns, proximity in real time. */
function openCrate(state:GameState,crate:EnemyCrate,byHand:boolean):void{
 const out=burstCrate(state,crate);
 appendLog(state,'warning',out.length===0?'Bedna se rozpadla. Nic v ní není.':
  `${byHand?'Vypáčil jsi víko a bedna se rozletěla':'Bedna se rozletěla'}! ${out.length===1?`Vyrazil z ní: ${out[0].name}`:`Je jich ${out.length}: ${out[0].name}`}.`);
}
function survivalEffort(state:GameState,kind:SurvivalEffort):void{
 for(const msg of applySurvivalEffort(state,kind))appendLog(state,'warning',msg);
}
/** Read only actual state transitions; never report precise hidden positions. */
/** `heldId` names a foe that loses this move: a stone to the legs. */
function advanceMap(state:GameState,trigger:ExplorationTrigger,roll:RollFn,shotTargetId?:string,realtimeMode=false,heldId?:string):void{
 if(trigger!=='step')survivalEffort(state,trigger==='shot'?'shot':trigger==='force_noise'||trigger==='breach_noise'?'force':'light');
 // In real time the foes move and strike by themselves; a map turn would drop the party into a fight by turns.
 if(realtimeMode)return;
 const reaction=advanceEnemyExploration(state,trigger,shotTargetId??(trigger==='step'?rangedOpponent(state)?.enemy.id:undefined),heldId);
 const events=explorationSignals(state);
 for(const e of events.filter(e=>e.kind==='suspicious'||e.kind==='alerted')){
  const foe=state.enemies.find(a=>a.id===e.enemyId);
  if(foe?.dnd.archetype!=='humanoid')continue;
  if(e.kind==='suspicious')appendLog(state,'warning','„Kdo je tam?“ Někdo zpozorněl. Z chodby se mohou ozvat kroky.');
  else appendLog(state,'warning','Hlídka vyrazila za poslední známou stopou.');
 }
 if(reaction.heardNoise&&!events.some(e=>e.kind==='suspicious'))appendLog(state,'warning','Hluk někdo zaslechl. Z chodby se ozývají kroky.');
 const adjacent=onLevel(state)?undefined:reaction.approaching??findAdjacentEnemy(state);
 if(adjacent)engageEnemy(state,adjacent,roll,trigger==='step'?`Ze stínu před tebou vystoupil ${adjacent.name}! Připrav družinu.`:`Hluk přilákal protivníka: ${adjacent.name}!`,false);
 if(!rangedOpponent(state))delete state.rangedEnemyId;
}
/** Wait for one exploration turn without moving or regenerating forage. */
export function waitRanged(state:GameState,customRoll?:RollFn,realtimeMode=false):GameState{
 const foe=rangedOpponent(state);
 if(!foe||state.mode!=='playing'||state.activeContainerId||state.activeInscription)return state;
 const next=cloneState(state),roll=resolveRollFn(next,customRoll),wasLit=next.torchFuel>0;
 appendLog(next,'narrative','Družina vyčkává. Protivník může postoupit.');
 burnTorch(next);survivalEffort(next,'light');
 if(effectiveLight(next)===0){next.calm=Math.max(0,next.calm-6);if(wasLit)appendLog(next,'warning','Pochodeň dohořela!');}
 advanceMap(next,'step',roll,foe.enemy.id,realtimeMode);ageExplorationSmoke(next);
 if(!rangedOpponent(next))delete next.rangedEnemyId;
 return next;
}
export const STONE_LABEL='Sebrat kámen';
/** A throw by the Scribe's own hand. The free view flies the stone; this says whether he may throw. */
export const canThrowStone=(s:GameState):boolean=>s.mode==='playing'&&!s.activeEnemyId&&!s.activeContainerId&&!s.activeInscription
  &&s.party.player.hp>0&&!swimming(s)&&!onLevel(s)&&(practising(s)||bagCount(s,'cave_stone')>0);
/** The stone leaves the bag and lies where it came to rest (metres), unless the water or a hole took it.
 * On the movement yard nothing changes. */
export function throwStone(state:GameState,rest:{x:number;z:number}|null):GameState{
  if(!canThrowStone(state)||practising(state))return state;
  const next=cloneState(state);changeBag(next,'cave_stone',-1);
  if(rest)restStone(next,rest.x,rest.z);
  else appendLog(next,'narrative','Kámen je pryč.');
  return next;
}
type Spot={x:number;z:number}|null;
/** Something got in the way of a stone in flight: it lies `to` (metres) instead of where it was headed. */
export function redirectStone(state:GameState,from:Spot,to:Spot):GameState{
  if(practising(state)||!from&&!to)return state;
  const next=cloneState(state);
  if(from)unrestStone(next,from.x,from.z);
  if(to)restStone(next,to.x,to.z);
  return next;
}
/** What a stone that found its mark does, by the dice or by the flight: two dice for the head, one for the trunk,
 * a bare point for the legs; no armour; what steel cannot bite, a stone cannot either. */
function stoneStrikes(enemy:DungeonEnemy,zone:Zone,roll:RollFn):{damage:number;resisted:boolean}{
  const raw=zone==='head'?roll(3)+roll(3):zone==='body'?roll(3):1;
  const {damage,resisted}=computeDamageAgainstEnemy(raw,enemy,'steel');
  enemy.hp=Math.max(0,enemy.hp-damage);
  return {damage,resisted};
}
const stoneWords=(enemy:DungeonEnemy,zone:Zone,damage:number,resisted:boolean)=>
  `Písař (kámen · ${ZONE_NAMES[zone]}) zasáhl ${enemy.name} za ${damage} HP${resisted?' (odolává)':''}.`;
/** Every stone that strikes a foe teaches the hand; the dummies of the yard teach nothing. */
function practiseThrow(state:GameState):void{
  const before=throwLevel(state);
  state.stoneHits=(state.stoneHits??0)+1;
  if(throwLevel(state)>before)appendLog(state,'narrative',`Ruka už ví své: Písař hází kamenem lépe (stupeň ${throwLevel(state)} ze 3).`);
}
/** A throw by the dice, at a foe so many squares away: the stone leaves the bag and lies by the foe (`spot`, metres),
 * the chance is the one the flight itself would give, and a second roll says where it landed. */
export interface StoneRoll{hit:boolean;zone?:Zone;damage:number;spot:{x:number;z:number}}
function stoneDice(state:GameState,enemy:DungeonEnemy,distance:number,aim:StoneAim,disadvantage:boolean,roll:RollFn):StoneRoll{
  const build=buildOf(enemy),level=throwLevel(state),chance=stoneChance(build,distance,level,aim);
  const first=roll(100),d100=disadvantage?Math.max(first,roll(100)):first;
  const badge=`${disadvantage?'Nevýhoda · ':''}d100: ${d100} na ${chance} %`;
  const spot={x:(enemy.x+.5)*TILE_METERS,z:(enemy.y+.5)*TILE_METERS};
  changeBag(state,'cave_stone',-1);restStone(state,spot.x,spot.z);
  if(d100>chance){
    appendLog(state,'roll',`Písařův kámen minul cíl: ${enemy.name}.`,badge);
    return {hit:false,damage:0,spot};
  }
  const zone=stoneZone(build,aim,level,distance,roll(100));
  const {damage,resisted}=stoneStrikes(enemy,zone,roll);
  appendLog(state,'combat',stoneWords(enemy,zone,damage,resisted),badge);
  practiseThrow(state);
  return {hit:true,zone,damage,spot};
}
/** The foe a stone would go at by turns and the chance in percent; undefined when there is nobody to aim at. */
export function stoneOdds(state:GameState,aim:StoneAim='body'):{enemy:DungeonEnemy;distance:number;chance:number;disadvantage:boolean}|undefined{
  if(!canThrowStone(state)||practising(state))return;
  const aimed=stoneTarget(state);
  if(!aimed||aim==='head'&&!canAimAtHead(buildOf(aimed.enemy)))return;
  // the rule of the sling: a shot from afar suffers in poor light, a troubled mind or a clouded eye
  const dim=!getLocationInfo(state).isOutdoors&&effectiveLight(state)<=25;
  return {enemy:aimed.enemy,distance:aimed.distance,chance:stoneChance(buildOf(aimed.enemy),aimed.distance,throwLevel(state),aim),
    disadvantage:dim||getCalmModifiers(state.calm).disadvantage||state.visionCloudedTurns>0};
}
export interface StoneShot extends StoneRoll{state:GameState;enemyId:string;killed:boolean}
/** A throw before contact when the game goes by turns. Like a shot of the sling it provokes the target, hit or
 * miss, and lets the world move once; a foe hit in the legs stays where it is for that move. */
export function throwStoneAt(state:GameState,aim:StoneAim,customRoll?:RollFn,chunkReady?:(x:number,y:number)=>boolean):StoneShot|null{
  const aimed=stoneOdds(state,'body');
  if(!aimed||chunkReady&&!chunkReady(aimed.enemy.x,aimed.enemy.y))return null;
  // Shift at a low animal is an ordinary throw: it has no head of its own to pick out
  const at:StoneAim=canAimAtHead(buildOf(aimed.enemy))?aim:'body';
  const next=cloneState(state),roll=resolveRollFn(next,customRoll),enemy=next.enemies.find(e=>e.id===aimed.enemy.id)!;
  if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if(provokeStoneGiant(next,enemy))appendLog(next,'warning','Kamenný obr se probouzí!');
  if(provokeSpiderBrood(next,enemy))appendLog(next,'warning','Pavoučí matka se rozzuřila a brání kokon!');
  const thrown=stoneDice(next,enemy,aimed.distance,at,aimed.disadvantage,roll),killed=enemy.hp<=0;
  if(killed){
    grantEnemyResolutionRewards(next,enemy,'killed');
  }else{
    rememberRangedWound(next,enemy);markEnemyEngaged(next,enemy);next.rangedEnemyId=enemy.id;
    if(thrown.hit)checkMoraleAfterPlayerAttack(next,enemy,thrown.damage,roll);
  }
  if(killed)delete next.rangedEnemyId;
  advanceMap(next,'shot',roll,killed?undefined:enemy.id,false,thrown.zone==='legs'?enemy.id:undefined);
  ageExplorationSmoke(next);
  return {...thrown,state:next,enemyId:enemy.id,killed};
}

/** A figure says something aloud: the one way it is done (docs/HLASKY-NPC.md). In sight he is named and the words
 * hang over his head; out of sight there is only a voice, with no name and no way to him. `aside` follows the words
 * only when he is named. */
export function speak(state:GameState,speaker:DungeonEnemy,text:string,aside?:string):void{
  const shown=visibleEnemyIds(state).has(speaker.id);
  appendLog(state,'narrative',shown?`${speaker.name}: „${text}“${aside?` ${aside}`:''}`:`Ze tmy: „${text}“`);
  recordSpeech(state,{speakerId:shown?speaker.id:null,text});
}

/** A stone that struck nobody clatters down at `spot` (metres) and draws those who hear it (enemyRoaming). By turns
 * the map moves them; in real time the view has already sent them (`walking`) and only the chronicle is told.
 * The state handed in is returned when nobody heard. */
export function stoneClatter(state:GameState,spot:{x:number;z:number},walking?:readonly string[]):GameState{
  if(state.mode!=='playing'||(walking?!walking.length:!!state.activeEnemyId))return state;
  const next=cloneState(state);
  const drawn=walking?next.enemies.filter(e=>walking.includes(e.id))
    :drawToNoise(next,{x:Math.floor(spot.x/TILE_METERS),y:Math.floor(spot.z/TILE_METERS)});
  if(!drawn.length)return state;
  // only a foe in sight is named: the chronicle never tells where the unseen ones are
  const inSight=visibleEnemyIds(next),seen=drawn.find(e=>inSight.has(e.id));
  // a man says something, beasts only turn; of several men the one in sight speaks
  const men=drawn.filter(e=>e.dnd.archetype==='humanoid'),man=men.find(e=>inSight.has(e.id))??men[0];
  const turned=seen&&`${seen.name} ${gendered(seen,'se otočil','se otočila')} za zvukem.`;
  if(!man){
    appendLog(next,'narrative',turned??'Kámen zarachotil a ve tmě se za ním někdo vydal.');
    return next;
  }
  if(!inSight.has(man.id)&&turned)appendLog(next,'narrative',turned);
  speak(next,man,pickLine('noise',!getLocationInfo(next).isOutdoors,hash32(next.seed,next.nextLogId)),'Jde po zvuku kamene.');
  return next;
}
export interface StoneHit{state:GameState;damage:number;killed:boolean;resisted:boolean}
/** A thrown stone that has struck a foe in the real-time fight. Physics has already said where; no attack roll.
 * Null when it does nothing: no such foe, or one behind its bars. */
export function resolveStoneHit(state:GameState,enemyId:string,zone:Zone,customRoll?:RollFn):StoneHit|null{
  if(state.mode!=='playing')return null;
  const target=state.enemies.find(e=>e.id===enemyId&&!isCellaFriend(e)&&!e.defeated&&e.floor===state.floor);
  if(!target||isCaged(state,target))return null;
  const next=cloneState(state),roll=resolveRollFn(next,customRoll),enemy=next.enemies.find(e=>e.id===enemyId)!;
  if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if(provokeStoneGiant(next,enemy))appendLog(next,'warning','Kamenný obr se probouzí!');
  if(provokeSpiderBrood(next,enemy))appendLog(next,'warning','Pavoučí matka se rozzuřila a brání kokon!');
  const {damage,resisted}=stoneStrikes(enemy,zone,roll);
  const killed=enemy.hp<=0;
  appendLog(next,'combat',stoneWords(enemy,zone,damage,resisted));
  practiseThrow(next);
  if(killed){
    grantEnemyResolutionRewards(next,enemy,'killed');
    if(next.deathSaves&&!next.enemies.some(e=>!isCellaFriend(e)&&!e.defeated&&e.floor===next.floor&&Math.hypot(e.x-next.x,e.y-next.y)<=4))liftHavel(next);
  }else{
    rememberRangedWound(next,enemy);markEnemyEngaged(next,enemy);
    checkMoraleAfterPlayerAttack(next,enemy,damage,roll);
  }
  return {state:next,damage,killed,resisted};
}
export type SlingResult={state:GameState;outcome:'hit'|'crit'|'miss'|'blocked';target?:{id:string;x:number;y:number;distance:number};damage?:number};
/** Havel uses a carried sling before contact. No remote melee turns or
 * special reward path: lethal hits share the original corpse resolver. */
export function fireSling(state:GameState,customRoll?:RollFn,chunkReady?:(x:number,y:number)=>boolean,realtimeMode=false):SlingResult{
 if(slingBlocker(state))return {state,outcome:'blocked'};
 const aimed=slingTarget(state)!;
 if(chunkReady&&!chunkReady(aimed.enemy.x,aimed.enemy.y))return {state,outcome:'blocked'};
 const next=cloneState(state),roll=resolveRollFn(next,customRoll),enemy=next.enemies.find(e=>e.id===aimed.enemy.id)!;
 const target={id:enemy.id,x:enemy.x,y:enemy.y,distance:aimed.distance};
 if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if(provokeStoneGiant(next,enemy))appendLog(next,'warning','Kamenný obr se probouzí!');
 if(provokeSpiderBrood(next,enemy))appendLog(next,'warning','Pavoučí matka se rozzuřila a brání kokon!');
 const calm=getCalmModifiers(next.calm),disadv=effectiveLight(next)<=25||calm.disadvantage||next.visionCloudedTurns>0;
 const mode=resolveRollMode(false,disadv),d20=rollD20Mode(roll,mode).value;
 const bonus=next.party.havel.stats.obr+2+calm.attackBonus+fatiguePenalty(next)-(aimed.distance===4?2:0),total=d20+bonus;
 const badge=`${formatRollModeTag(mode)} d20: ${d20}${bonus>=0?'+':''}${bonus}=${total} vs AC ${enemy.ac}`.trim();
 changeBag(next,'cave_stone',-1);
 let outcome:SlingResult['outcome']='miss',damage=0;
 if(d20!==1&&(d20===20||total>=enemy.ac)){
  const raw=roll(4)+Math.max(0,next.party.havel.stats.obr)+(d20===20?roll(4):0);
  // A stone is mundane physical damage, sharing the existing steel resistance.
  damage=computeDamageAgainstEnemy(raw,enemy,'steel').damage;
  enemy.hp=Math.max(0,enemy.hp-damage);
  outcome=d20===20?'crit':'hit';
  appendLog(next,'combat',`Havel zasáhl prakem: ${enemy.name} za ${damage} HP.`,badge);
  if(enemy.hp<=0)grantEnemyResolutionRewards(next,enemy,'killed');else rememberRangedWound(next,enemy);
 }else appendLog(next,'roll',`Kámen minul cíl: ${enemy.name}.`,badge);
 // Every shot, also a miss, provokes the living target and advances nearby
 // enemies exactly once. The existing contact rule resolves initiative only
 // when an enemy actually reaches a neighbouring square.
 next.slingReady=true;
 if(!enemy.defeated){markEnemyEngaged(next,enemy);next.rangedEnemyId=enemy.id;}else delete next.rangedEnemyId;
 advanceMap(next,'shot',roll,enemy.defeated?undefined:enemy.id,realtimeMode);
 ageExplorationSmoke(next);
 return {state:next,outcome,target,damage};
}
/** A camp rest pays the ration and fuel before the risk check. A failed
 * safety roll brings an actual reachable enemy to contact; no fictitious spawn. */
export function restAtCamp(state:GameState,customRoll?:RollFn):GameState{
 return restInCave(state,true,customRoll);
}
export function restBrieflyAtHearth(state:GameState,customRoll?:RollFn):GameState{
 return restInCave(state,false,customRoll);
}
function restInCave(state:GameState,full:boolean,customRoll?:RollFn):GameState{
 if(full?campRestBlocker(state):shortCaveRestBlocker(state))return state;
 const next=cloneState(state),f=fireInReach(next)!,roll=resolveRollFn(next,customRoll);
 const meal=full?campMeal(next):undefined;
 if(meal){
  changeBag(next,meal,-1);const fed=feedSurvival(next,meal);
  if(fed>0)appendLog(next,'narrative',`Družina se najedla (Hlad −${fed} %).`);
 }
 f.burnUntil-=full?CAMP_REST_FUEL:SHORT_REST_FUEL;next.world.fires![fireKey(f.x,f.y)]=f;
 const threats=campThreats(next);
 if(threats.length){
  const first=threats[0],dc=Math.min(15,5+threats.length*2+(first.path.length<=1?3:0));
  const d20=roll(20),badge=`d20: ${d20}+0=${d20} vs DC ${dc}`;
  if(first.path.length===0||d20<dc){
   const foe=approachCamp(next,first);
   if(foe){
    appendLog(next,'warning',full?'Odpočinek byl přerušen. Zásoby a palivo jsou spotřebovány.':'Odpočinek byl přerušen. Palivo je spotřebováno.',badge);
    engageEnemy(next,foe,roll,`${full?'Tábořiště':'Ohniště'} přepadl ${foe.name}!`,false,'enemy');
    return next;
   }
  }
  appendLog(next,'roll','Hod bezpečí: odpočinek zůstal nerušený.',badge);
 }else appendLog(next,'narrative',full?'Tábořiště je klidné. Odpočinek proběhl bez napadení.':'U ohniště bylo klidno.');
 const recovered=recoverSurvival(next,full);
 if(full){
  next.party.player.hp=next.party.player.maxHp;next.party.havel.hp=next.party.havel.maxHp;
  next.calm=Math.min(100,next.calm+CAMP_REST_CALM);
  next.visionCloudedTurns=0;
  appendLog(next,'narrative',`Družina odpočinula. Plné zdraví, Klid +${next.calm-state.calm}, Únava −${recovered} %.`);
 }else appendLog(next,'narrative',`Družina si u ohniště vydechla (Únava −${recovered} %).`);
 return next;
}
export function facingHomeFacility(state:GameState){
  if(state.floor!==MONASTERY_FLOOR)return undefined;
  const here=getTileAt(state,state.floor,state.x,state.y);
  const wall=wallFacilityFacing(here,state.dir);
  if(wall)return wall;
  const front=getFrontCoords(state);
  // up in the pulpit or behind the abbot's table one is at it whichever way one looks
  return getTileAt(state,state.floor,front.x,front.y)?.facility??(openOnFoot(here)?here!.facility:undefined);
}

/** Down the rungs of the garden well, from the plaque that offers it. */
export function descendWell(state:GameState):GameState{
 if(state.mode!=='playing'||state.activeEnemyId||state.activeInscription?.well!=='garden'||state.floor!==PRECINCT)return state;
 const next=cloneState(state);
 installGallery(next);installWingedFoes(next);
 delete next.explorationSmoke;next.activeInscription=null;next.expeditionStarted=true;
 next.floor=GALLERY;next.x=GALLERY_ENTRY.x;next.y=GALLERY_ENTRY.y;
 next.dir=arrivalDirection(next,GALLERY_ENTRY.dir);
 syncWorldEnemies(next);revealAround(next,GALLERY,next.x,next.y);
 appendLog(next,'narrative','Slezl jsi po kramlích do studny. Nad hladinou se otevírá chodba pod klášterem.');
 return next;
}

const POND_OF=['plůdkového','násadového','kaprového'],POND_NAMED=['Plůdkový','Násadový','Kaprový'];
/** The sluice the party faces or stands on. */
function sluiceHere(s:GameState,front:{x:number;y:number}):number{
 if(s.floor!==PRECINCT)return -1;
 const at=(x:number,y:number)=>sluiceAt(x+PLAN.x0,y+PLAN.y0),ahead=at(front.x,front.y);
 return ahead>=0?ahead:at(s.x,s.y);
}
/** Lifts or drops the board of a sluice and says what the water does about it. */
function workSluice(next:GameState,i:number):void{
 const was=next.ponds??fullPonds(),open=[...was.open];open[i]=!open[i];
 const now={open,level:[...was.level]},{from}=SLUICES[i];next.ponds=now;
 appendLog(next,'narrative',
  from===null?open[i]?'Vytáhl jsi stavidlo na náhonu. Voda se hrne do plůdkového rybníka.':'Stavidlo na náhonu zapadlo. Přítok je zavřený.'
  :!open[i]?'Spustil jsi stavidlo. Prkna dosedla a voda přestala téct.'
  :flowing(now)[i]?`Stavidlo povolilo. Voda z ${POND_OF[from]} rybníka se hrne ven.`
  :now.level[from]<=PONDS[from].bed+.01?'Stavidlo je nahoře, ale rybník před ním je prázdný.'
  :'Stavidlo je nahoře, voda ale stojí: za hrází je stejně vysoko. Nejdřív upusť rybník níž po proudu.');
}
/** Whatever is loose climbs out of water too deep to stand in; the party swims. */
function leaveDeepWater(s:GameState):void{
 const f=s.floors[PRECINCT],deep=(o:{x:number;y:number})=>!!f.tiles[o.y]?.[o.x]?.site?.startsWith('piscina');
 for(const o of [...s.enemies.filter(e=>!e.defeated),...(s.containers??[]),...(s.crates??[])])if(o.floor===PRECINCT&&deep(o))Object.assign(o,footing(f,o.x,o.y));
}
/** The water of the ponds runs on for `dt` seconds. The same state comes back when nothing moves. */
export function tickPonds(state:GameState,dt:number):GameState{
 const was=state.ponds;
 if(!was||state.mode!=='playing'||!state.floors[PRECINCT])return state;
 const now=stepPonds(was,dt);if(now===was)return state;
 const next=cloneState(state);next.ponds=now;
 if(applyPonds(next.floors[PRECINCT],now))leaveDeepWater(next);
 const swam=swimming(state),swims=swimming(next),stood=onIce(state,state.x,state.y);
 if(swims&&!swam)appendLog(next,'warning',stood?'Led pod tebou praskl. Jsi ve vodě.':'Voda tě nadnesla. Plaveš.');
 else if(swam&&!swims){delete next.dive;appendLog(next,'narrative',onIce(next,next.x,next.y)?'Hladina zatáhla ledem a ty jsi na něm.':'Voda opadla, zase máš dno pod nohama.');}
 PONDS.forEach((p,i)=>{
  const dry=(l:number)=>l<=p.bed+.005,full=(l:number)=>l>=p.full-.005;
  if(dry(now.level[i])&&!dry(was.level[i]))appendLog(next,'narrative',`${POND_NAMED[i]} rybník je vypuštěný. Na dně zbylo bahno a pár kaluží.`);
  if(full(now.level[i])&&!full(was.level[i]))appendLog(next,'narrative',`${POND_NAMED[i]} rybník je zase plný.`);
 });
 return next;
}

/** The weather freezes the full ponds over or thaws them; whoever stands there is told. */
export function setFrost(state:GameState,frost:boolean):GameState{
 if(state.mode!=='playing'||Boolean(state.frost)===frost)return state;
 const next={...state,frost},swam=swimming(state);
 // a sheet that forms over a diver lifts him out with it; nobody is trapped by the weather
 if(swam===swimming({...next,dive:undefined}))return next;
 const told=cloneState(next);
 if(swam){delete told.dive;appendLog(told,'narrative','Hladina zamrzla a ty stojíš na ledu.');}
 else appendLog(told,'warning','Led pod tebou povolil. Jsi ve vodě.');
 return told;
}

/** Under the surface and back. In the deep only; the torch does not survive it. */
export function toggleDive(state:GameState):GameState{
 if(state.mode!=='playing'||state.activeEnemyId||state.activeContainerId||state.activeInscription)return state;
 if(!state.dive&&!swimming(state))return state;
 const next=cloneState(state);
 if(underIce(state)){appendLog(next,'warning','Nad tebou je led. Nadechnout se dá jen v díře.');return next;}
 if(next.dive){delete next.dive;appendLog(next,'narrative','Vynořil ses a nabíráš dech.');return next;}
 goUnder(next);
 appendLog(next,'narrative','Nadechl ses a potopil se pod hladinu.');
 return next;
}
function goUnder(next:GameState):void{
 next.dive={air:maxBreath(next)};
 douseTorch(next);
}
function douseTorch(next:GameState):void{
 if(next.torchFuel>0){next.torchReserve=next.torchFuel;next.torchFuel=0;appendLog(next,'warning','Louč ve vodě zasyčela a zhasla.');}
}
/** A step's worth of time and light on the rope, the steps, or the ledge. */
function spendReliefStep(next:GameState):void{
 next.steps+=1;next.world.forageClock=(next.world.forageClock??0)+1;survivalEffort(next,'step');
 if(next.lux&&--next.lux<=0){delete next.lux;appendLog(next,'warning','Světlo formule pohaslo.');}
 burnTorch(next);
 ageExplorationSmoke(next);
}
const RELIEF_TOLD={
 rope_down:'Chytil ses starého lana a spustil se na dno propasti. Nahoru vede jen ono.',
 rope_up:'Po laně ses vytáhl zpátky na okraj.',
 climb_up:'Po vytesaných stupech jsi vylezl na převis. Pod tebou šumí voda.',
 climb_down:'Slezl jsi po stupech dolů.',
 jump:'Rozběhl ses a skočil z převisu. Voda se nad tebou zavřela a zase ses vynořil.',
} as const;
/** Down the rope or up it, up the cut steps or down them, or off the overhang into the pool. */
export function takeRelief(state:GameState):GameState{
 const action=reliefAction(state),stair=stairAction(state);
 if(!action&&!stair||state.mode!=='playing'||state.activeEnemyId||state.activeContainerId||state.activeInscription)return state;
 const next=cloneState(state);
 // in the tower the key takes one onto a stair, or from it straight to its end
 if(stair){
  spendReliefStep(next);takeTowerPlace(next,stair.to);
  if(stair.told)appendLog(next,'narrative',stair.told);
  return reconcileFriendlyCat(next,state);
 }
 if(!action)return state;
 const to=reliefTarget(action,state.y);
 delete next.explorationSmoke;delete next.slingReady;delete next.rangedEnemyId;
 spendReliefStep(next);
 next.x=to.x;next.y=to.y;next.dir=to.dir;
 if(to.relief)next.relief=to.relief;else delete next.relief;
 revealAround(next,3,next.x,next.y);
 appendLog(next,'narrative',RELIEF_TOLD[action]);
 // the plunge takes him right under, but he comes up by himself; diving is the player's own choice
 if(action==='jump')douseTorch(next);
 return next;
}
/** A landing on the bottom of the pit that a Dexterity save cannot soften is taken in full. */
export const PIT_SAVE_DC=15;
export type PitLanding={state:GameState;damage:number;saved:boolean};
/** Over the lip in the free view and down: dice by the height, and a Dexterity save for half. One who leaps on
 * purpose saves with advantage. Only the Scribe falls; Havel comes down after him by the rope. */
export function fallIntoPit(state:GameState,jumped:boolean,customRoll?:RollFn):PitLanding{
 if(state.floor!==3||onLevel(state)||state.mode!=='playing'||state.activeEnemyId)return {state,damage:0,saved:true};
 const next=cloneState(state),roll=resolveRollFn(next,customRoll),p=next.party.player;
 delete next.explorationSmoke;delete next.slingReady;delete next.rangedEnemyId;
 spendReliefStep(next);
 const to=reliefTarget('rope_down',state.y);
 next.x=to.x;next.y=to.y;next.relief='pit';
 revealAround(next,3,next.x,next.y);
 const dice=fallDice(CAVE_PIT.depth);
 let thrown=0;for(let i=0;i<dice;i++)thrown+=roll(6);
 const save=rollD20Mode(roll,jumped?'advantage':'normal'),mod=p.stats.obr+fatiguePenalty(next),total=save.value+mod;
 const saved=total>=PIT_SAVE_DC,damage=saved?Math.floor(thrown/2):thrown;
 p.hp=Math.max(0,p.hp-damage);
 const badge=`Obratnost d20: ${save.rolls.join(' / ')}${jumped?' (Výh.)':''} ${mod<0?'−':'+'} ${Math.abs(mod)} = ${total} vs ${PIT_SAVE_DC} · pád ${dice}k6: ${thrown}`;
 const how=jumped?'Skočil jsi do propasti':'Ztratil jsi půdu pod nohama a spadl do propasti';
 const landed=saved?'Dopadl jsi na nohy a překulil se':'Dopadl jsi naplocho';
 appendLog(next,'warning',`${how}. ${landed} (−${damage} HP).`,badge);
 if(p.hp<=0&&next.injuryDays<=0){
  next.mode='gameover';next.outcome='defeat';next.injuryDays=roll(2);next.activeEnemyId=null;next.initiative=null;
  appendLog(next,'warning',next.party.havel.hp>0
   ?'Zůstal jsi ležet na dně. Havel tě po laně vytáhl nahoru a bratři tě odnesli do Infirmaria.'
   :'Oba leží v hlubinách. Našli vás bratři a odnesli do Infirmaria.');
 }else if(next.party.havel.hp>0)appendLog(next,'narrative','Havel slezl za tebou po laně. Nahoru vede jen ono.');
 return {state:next,damage,saved};
}
/** The breath runs out in its own time under water, not in steps. */
export function tickDive(state:GameState,dt:number):GameState{
 if(!state.dive||state.mode!=='playing')return state;
 const air=state.dive.air-dt,wet=swimming(state);
 // the countdown itself copies nothing but the number
 if(air>0&&wet)return {...state,dive:{air}};
 const under=underIce(state);
 const next=cloneState(state);delete next.dive;
 if(!wet)return next;
 const p=next.party.player;if(p.hp>1)p.hp=Math.max(1,p.hp-DROWN_HURT);next.calm=Math.max(0,next.calm-5);
 // Under the sheet he gropes back to the hole; where there is none, the ice gives way above him
 const hole=under?holeOfPond(next.x,next.y):undefined;
 if(hole){next.x=hole.x;next.y=hole.y;}
 appendLog(next,'warning',!under?`Došel ti dech. Vyrazil jsi nad hladinu a lapáš po vzduchu (−${DROWN_HURT} HP).`
  :hole?`Došel ti dech. Poslepu ses doškrábal k díře a vyrazil nad hladinu (−${DROWN_HURT} HP).`
  :`Došel ti dech. Prorazil jsi led nad hlavou a vysoukal se nahoru (−${DROWN_HURT} HP).`);
 return next;
}
/** A find on the bottom underfoot or just ahead. Under the ice of a deep pond nothing can be had. */
function sunkenInReach(s:GameState){
 for(const at of [{x:s.x,y:s.y},getFrontCoords(s)]){
  const find=sunkenAt(s,at.x,at.y);
  if(find&&!(deepAt(s,at.x,at.y)&&onIce(s,at.x,at.y)&&!s.dive))return {find,deep:deepAt(s,at.x,at.y)};
 }
 return null;
}

export function getContextualInteractLabel(state: GameState,realtimeMode=false): string | null {
  if (state.activeEnemyId || state.activeContainerId) return null;
  const off = reliefAction(state);
  if (onLevel(state)) return off ? RELIEF_LABEL[off] : stairAction(state)?.label ?? null;
  const here = getTileAt(state, state.floor, state.x, state.y);
  const frontPos = getFrontCoords(state);
  const front = getTileAt(state, state.floor, frontPos.x, frontPos.y);

  // Deadbody box / dropped pack on current tile or directly ahead
  const body = findContainerInReach(state, false);
  if (body) return `Prohledat: ${body.label}`;
  const errand = questActionHere(state);
  if (errand) return errand.label;
  const sunk = sunkenInReach(state);
  if (sunk && (!sunk.deep || state.dive)) return `Vytáhnout ${sunk.find.label}`;
  if (sunk && swimming(state)) return 'Na dně se něco leskne';
  const lying = beakInReachOfHand(state, frontPos);
  if (lying) return `Sebrat: ${itemDef(lying.thing.item).name.cs}`;
  if (off) return RELIEF_LABEL[off];
  const giant=getEnemyAt(state,state.floor,frontPos.x,frontPos.y);
  if(giant&&dormantWinged(giant)&&!realtimeMode)return 'Vyrušit zvíře útokem';
  if(giant&&isDormantStoneGiant(giant)&&!realtimeMode)return 'Zaútočit na kamenného obra';

  // Foculus & Monastery portals and stations
  if (state.floor === MONASTERY_FLOOR && (here?.kind === 'hatch_down' || front?.kind === 'hatch_down')) {
    return 'Sestoupit moravským poklopem do podzemí';
  }
  if (state.floor === 1 && here?.kind === 'foculus_up') return 'Vystoupat žebříkem do Foculu';
  if (state.floor === GALLERY && here?.kind === 'hatch_up') return 'Vylézt studnou na zahradu';
  const stair = undercroftStair(state);
  if (stair) return stair === 'down' ? 'Sejít po schodech pod kostel' : 'Vystoupat po schodech do kostela';
  if (state.floor === GALLERY && front?.kind === 'floor' && front.note && frontPos.x === DOOR.x && frontPos.y === DOOR.y) return 'Přečíst nápis nad dveřmi';
  if (state.floor === GALLERY && front?.loot && !front.loot.collected && frontPos.x === CABINET.x && frontPos.y === CABINET.y) return 'Vzít klíč ze skříňky';
  const way = homeDoor(state);
  if (way) return way.leaving ? way.door.leave : way.door.come;
  const facility = facingHomeFacility(state);
  const trough = facility === 'trough' ? state.monastery.garden?.troughs[troughIndex(state.x, state.y) ?? -1] : undefined;
  if (trough) return troughLabel(trough, gardenTime(state.monastery));
  if (facility === 'chest' && !state.monastery.chest?.places) return 'Světlý obdélník na dlažbě';
  if (facility) return FACILITIES[facility].label;

  if (here?.portal && (state.floors[here.portal.targetFloor]||lazyPalusPortal(state,here.portal)||lazySilvaPortal(state,here.portal))) {
    const targetName = state.floors[here.portal.targetFloor]?.name ?? `Patro ${here.portal.targetFloor}`;
    return here.portal.label?.trim() || `Přejít: ${targetName}`;
  }

  if (here?.kind === 'hatch_up') return 'Vylézt žebříkem nahoru do křovin (Chronicon)';
  if (here?.kind === 'hatch_down') return 'Sestoupit poklopem zpět do sklepení';
  if (here?.kind === 'stairs_down') return 'Sestoupit do 2. patra (Zatopená krypta)';
  if (here?.kind === 'stairs_up') return 'Vystoupat do 1. patra (Staré sklepy)';
  if (here?.kind === 'alcove' && here.loot && !here.loot.collected) return here.loot.id===CAVE_PICKAXE.lootId?'Sebrat pohozený krumpáč':`Prohledat výklenek: ${here.loot.label}`;
  if (here?.kind === 'shrine') {
    return here.loot && !here.loot.collected
      ? `Prohledat Boží muka: ${here.loot.label}`
      : needsRest(state)
        ? 'Krátký odpočinek u Božích muk (louč + chléb)'
        : 'Pomodlit se u Božích muk';
  }
  if (here?.kind === 'inscription') return here.note?.book ? 'Otevřít knihu zvířat' : 'Přečíst latinský nápis';

  if (front?.kind === 'door_open'&&!getEnemyAt(state,state.floor,frontPos.x,frontPos.y))return 'Přivřít odjištěnou mříž';
  const crate = crateAt(state, state.floor, frontPos.x, frontPos.y);
  if (crate) return crate.training ? `Otevřít bednu: ${crateLabel(crate)}` : 'Otevřít bednu · něco se v ní hýbe';

  if (front?.kind === 'door_locked') {
    const inside = cagedBehind(state, frontPos.x, frontPos.y);
    if(front.doorUnlocked)return inside ? `Znovu otevřít klec: ${inside.name}` : 'Otevřít odjištěnou mříž';
    if(front.barred)return barWithinReach(state,front,frontPos)?'Zvednout závoru a otevřít mříž':'Prohlédnout mříž';
    if(front.lockKey)return bagCount(state, front.lockKey) > 0
      ? inside ? `Otevřít klec: ${inside.name}` : 'Odemknout mříž klíčem'
      : inside ? `Zamčená klec: ${inside.name}` : 'Prohlédnout zámek';
    return bagCount(state, 'cellar_key') > 0
      ? 'Odemknout mříž klíčem'
      : 'Otevřít kovanou mříž (paklíč OBR / vypáčit SIL)';
  }
  const sluice=sluiceHere(state,frontPos);
  if(sluice>=0)return sluice===0?state.ponds?.open[0]?'Zavřít přítok':'Otevřít přítok':state.ponds?.open[sluice]?'Spustit stavidlo':'Vytáhnout stavidlo';
  if (front?.gate && front.site) return state.x > WALLS.west - PLAN.x0 ? 'Odsunout závoru a otevřít bránu' : 'Brána je zevnitř na závoru';
  if (front?.site) return `Prohlédnout: ${front.note?.title}`;
  if (front?.catHole) return 'Nahlédnout do díry u podlahy';
  if (front?.kind === 'secret_wall') return 'Prozkoumat uvolněnou cihlu (Postřeh DUV)';
  if (front?.kind === 'alcove' && front.loot && !front.loot.collected && !crackBetween(state.floor, state, frontPos)) return front.loot.id===CAVE_PICKAXE.lootId?'Sebrat pohozený krumpáč':'Dosáhnout do výklenku';
  if (front?.kind === 'inscription') return front.note?.book ? 'Otevřít knihu zvířat' : 'Přečíst nápis na stěně';
  if(front?.kind==='breachable_wall')return hasPickaxe(state)?'Prorazit krumpáčem':'Prohlédnout puklinu';
  if(facesStatue(state,frontPos))return 'Odevzdat se bohům';
  if(front?.kind==='breach'||front?.kind==='breach_return')return 'Projít portálem (krok vpřed)';
  if (front?.kind === 'sealed_deep') return 'Prohlédnout zapečetěnou bránu (Patro III)';
  if (front?.kind === 'hatch_up') return 'Přistoupit k žebříku nahoru';
  if (front?.kind === 'stairs_down') return 'Přistoupit ke schodům dolů';

  const timber=woodSpot(state,frontPos);
  if(timber)return woodLabel(state,timber);
  const forage=!front?.note&&forageInReach(state,frontPos);
  if(forage)return forage.label;
  const water=waterSource(state);
  if(water&&(water==='basin'||!sourceBlocker(state)))return sourceLabel(state);
  const pack = findContainerInReach(state, true);
  if (pack) return `Otevřít: ${pack.label}`;
  if(fireInReach(state))return FIRE_INTERACT_LABEL;
  if(stoneInReach(state,frontPos))return STONE_LABEL;
  // A spring keeps its name even when nothing more can be taken from it
  if(water==='spring')return sourceLabel(state);

  return null;
}

function gainItems(state: GameState, items: LootEntry[]): void {
  for (const { item, amount } of items) {
    if (item === 'grose') state.grose += amount;
    else changeBag(state, item, amount);
  }
}

const BAG_FULL = 'Batoh je plný. Něco sněz, nasaď nebo odlož [I].';

/** Returns false (and leaves the loot in place) when it would not fit in the bag. */
function collectLoot(state: GameState, tile: DungeonTile, x:number,y:number): boolean {
  if (!tile.loot || tile.loot.collected) return false;
  if(!canCollectWorldLoot(state)){appendLog(state,'warning','Hlubiny už ti dnes zásob daly dost. Další pustí až zítra.');return false;}
  if (!fitsInBag(state, tile.loot.items)) {
    appendLog(state, 'warning', BAG_FULL);
    return false;
  }
  if(state.floor===3)noteDeepLoot(state);
  patchTile(state,x,y,{loot:{...tile.loot,collected:true}});
  gainItems(state, tile.loot.items);
  if(tile.loot.id===CAVE_PICKAXE.lootId){
    appendLog(state,'loot','Sebral jsi pohozený krumpáč. Bude se hodit u rozpraskané vápencové stěny.');
  }else{
    grantXp(state,25);
    if(tile.looseBrick)appendLog(state,'loot',`Viklavá cihla povolila. Za ní: ${tile.loot.label} (+25 XP).`);
    else appendLog(state,'loot',tile.loot.items.length>0?`Získáno: ${tile.loot.label} (+25 XP).`:`${tile.loot.label}. Někdo tu byl dřív (+25 XP).`);
  }
  return true;
}

export function grantXp(state: GameState, amount: number): void {
  const members: PartyMember[] = [state.party.player, state.party.havel];
  for (const m of members) {
    if (m.level >= 3 || state.launch?.xpAtHome) {
      m.xp += amount;
      continue;
    }
    m.xp += amount;
    while (m.xp >= m.nextLevelXp && m.level < 3) {
      m.xp -= m.nextLevelXp;
      m.level = (m.level + 1) as 1 | 2 | 3;
      m.nextLevelXp = m.level === 2 ? 180 : 300;
      m.maxHp += m.id === 'havel' ? 7 : 5;
      if (m.hp > 0) m.hp = Math.min(m.maxHp, m.hp + 6);
      m.base.ac += 1;
      if (m.id === 'player') {
        m.base.stats.duv += 1;
        m.base.stats.obr += 1;
      } else {
        m.base.stats.sil += 1;
        m.base.stats.odo += 1;
      }
      refreshMember(m);
      appendLog(
        state,
        'combo',
        `Postup na ${m.level}. úroveň! ${m.name} získává +HP, +1 AC a zlepšuje atributy.`
      );
    }
  }
}

const needsRest = (state: GameState): boolean =>
  state.party.player.hp < state.party.player.maxHp ||
  state.party.havel.hp < state.party.havel.maxHp ||
  state.calm < 100;

/** Short rest at the wayside shrine: half of max HP and +30 Calm for a torch and a loaf. */
function shortRest(state: GameState): void {
  if (!needsRest(state)) return;
  if (torchCount(state) < 1 || bagCount(state, 'bread') < 1) {
    appendLog(state, 'warning', 'Na krátký odpočinek potřebuješ louč a chléb. Bez nich se vrať k ohni do Foculu.');
    return;
  }
  const burnt = cheapestTorch(state)!;
  changeBag(state, burnt, -1);forgetLent(state, burnt);
  changeBag(state, 'bread', -1);
  for (const m of [state.party.player, state.party.havel]) {
    m.hp = Math.min(m.maxHp, m.hp + Math.ceil(m.maxHp / 2));
  }
  state.calm = Math.min(100, state.calm + 30);
  appendLog(state, 'narrative', 'Krátký odpočinek u Božích muk: louč dohořela, chléb je snědený. Polovina HP a +30 Klidu zpátky.');
}

/** Full rest at the Foculus hearth or bench. */
export function restParty(
  state: GameState,
  sanctuaryName = 'Foculus',
  warmth: boolean | number = true
): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId) return state;
  const next = cloneState(state);
  const p = next.party.player;
  const h = next.party.havel;
  const restoreNeeds=state.floor===MONASTERY_FLOOR&&state.world.generatorVersion>=2&&survivalNeeded(state);
  if (!needsRest(state)&&!restoreNeeds) return state;
  if(restoreNeeds)next.survival=freshSurvival();

  p.hp = p.maxHp;
  h.hp = h.maxHp;
  // A hearth warms fully or not at all; the Cella hands over its share of warmth
  const share = warmth === true ? 1 : warmth === false ? 0 : warmth;
  const before = next.calm;
  next.calm = restedCalm(before, share);
  next.visionCloudedTurns = 0;
  appendLog(
    next,
    'narrative',
    share >= 1
      ? `Družina si odpočinula (${sanctuaryName}). Zranění jsou ošetřena a Klid obnoven na 100 %.`
      : share <= 0
        ? `Družina si krátce vydechla (${sanctuaryName}). Zranění jsou ošetřena (+30 Klid, ${typeof warmth === 'number' ? 'kamna i krb jsou však studené' : 'bez žáru krbu je však chladno'}).`
        : `Družina si odpočinula (${sanctuaryName}). Zranění jsou ošetřena (+${next.calm - before} Klid, ${share >= CELLA_WARMTH.stove ? 'kamna hřejí, krb ve Foculu je vyhaslý' : 'jen trocha tepla od krbu, kamna jsou studená'}).`
  );
  if(restoreNeeds)appendLog(next,'narrative','V bezpečí kláštera se družina najedla a zbavila únavy.');
  return next;
}

/** The one with the lower share of HP; the Scribe on a tie. */
export function moreWounded(state: GameState): PartyMember {
  const { player, havel } = state.party;
  return player.hp / player.maxHp <= havel.hp / havel.maxHp ? player : havel;
}

/** Out-of-combat bandaging so the player can heal between encounters. */
export function useBandageOutOfCombat(state: GameState): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId || bagCount(state, 'bandage') <= 0) return state;
  const pNeed = state.party.player.hp < state.party.player.maxHp;
  const hNeed = state.party.havel.hp < state.party.havel.maxHp;
  if (!pNeed && !hNeed && state.calm >= 100) return state;

  const next = cloneState(state);
  changeBag(next, 'bandage', -1);
  const target = moreWounded(next);
  const heal = 8 + next.party.player.stats.duv;
  target.hp = Math.min(target.maxHp, target.hp + heal);
  next.calm = Math.min(100, next.calm + 6);
  appendLog(
    next,
    'narrative',
    `Mimo boj jsi převázal rány (${target.name} +${heal} HP, +6 Klid · zbývá ${bagCount(next, 'bandage')} obvazů).`
  );
  return next;
}

export function takeContainerItem(
  state: GameState,
  containerId: string,
  itemId: string
): { state: GameState; tookLoot: boolean } {
  const container = state.containers.find((c) => c.id === containerId);
  if (!container) return { state, tookLoot: false };
  const item = container.items.find((i) => i.id === itemId);
  if (!item) return { state, tookLoot: false };

  const next = cloneState(state);
  if (item.item !== 'dust' && !fitsInBag(state, [item as LootEntry])) {
    appendLog(next, 'warning', BAG_FULL);
    return { state: next, tookLoot: false };
  }
  const nextContainer = next.containers.find((c) => c.id === containerId)!;
  nextContainer.items = nextContainer.items.filter((i) => i.id !== itemId);

  let tookLoot = false;
  if (item.item === 'dust') {
    appendLog(next, 'narrative', `${containerItemLabel(item)}: nic použitelného tam nebylo.`);
  } else {
    tookLoot = true;
    gainItems(next, [item as LootEntry]);
    appendLog(next, 'loot', `Sebráno (${nextContainer.label}): ${containerItemLabel(item)}.`);
  }

  const remainingReal = nextContainer.items.some((i) => i.item !== 'dust');
  if (!remainingReal) nextContainer.looted = true;
  if (nextContainer.items.length === 0) next.activeContainerId = null;
  removeEmptiedPack(next, nextContainer);

  return { state: next, tookLoot };
}

export function takeAllContainerItems(
  state: GameState,
  containerId: string
): { state: GameState; tookLoot: boolean } {
  const container = state.containers.find((c) => c.id === containerId);
  if (!container) return { state, tookLoot: false };
  const realItems = container.items.filter((i) => i.item !== 'dust');
  if (realItems.length === 0) return { state, tookLoot: false };

  const next = cloneState(state);
  const nextContainer = next.containers.find((c) => c.id === containerId)!;
  const taken: ContainerItem[] = [];
  for (const item of realItems) {
    if (!fitsInBag(next, [item as LootEntry])) continue;
    gainItems(next, [item as LootEntry]);
    taken.push(item);
  }
  nextContainer.items = nextContainer.items.filter((i) => !taken.some((t) => t.id === i.id));
  if (taken.length > 0) {
    appendLog(next, 'loot', `Sebráno (${nextContainer.label}): ${taken.map(containerItemLabel).join(', ')}.`);
  }
  if (taken.length < realItems.length) {
    appendLog(next, 'warning', BAG_FULL);
  } else {
    nextContainer.looted = true;
    next.activeContainerId = null;
    removeEmptiedPack(next, nextContainer);
  }
  return { state: next, tookLoot: taken.length > 0 };
}

/** A barred grate with its bar on the party's side. */
function barWithinReach(state:GameState,tile:DungeonTile,at:{x:number;y:number}):boolean{
 if(!tile.barred||tile.barFrom===undefined)return false;
 const v=DIR_VECTORS[tile.barFrom];
 return state.x===at.x+v.dx&&state.y===at.y+v.dy;
}

export function closeContainer(state: GameState): GameState {
  if (!state.activeContainerId) return state;
  return { ...state, activeContainerId: null };
}

/** Name and amount as shown in the loot window and in the chronicle. */
export function containerItemLabel(item: ContainerItem): string {
  if (item.item === 'dust') return item.label ?? 'Prach';
  const name = item.item === 'grose' ? 'Groše' : itemName(item.item);
  return item.amount > 1 ? `${name} ×${item.amount}` : name;
}

export function interactDungeon(
  state:GameState, mode:'default'|'force'='default', customRoll?:RollFn, chunkReady?:(x:number,y:number)=>boolean, realtimeMode=false
):ReturnType<typeof interactDungeonCore>{
  const result=interactDungeonCore(state,mode,customRoll,chunkReady,realtimeMode);
  return result.state===state?result:{...result,state:reconcileFriendlyCat(result.state,state)};
}
function interactDungeonCore(
  state: GameState,
  mode: 'default' | 'force' = 'default',
  customRoll?: RollFn,
  chunkReady?: (x:number,y:number)=>boolean,
  realtimeMode = false
): { state: GameState; sound: 'none' | 'door' | 'secret' | 'stairs' | 'loot' | 'fail' } {
  if (state.mode !== 'playing' || state.activeEnemyId) {
    return { state, sound: 'none' };
  }

  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  const here = getTileAt(next, next.floor, next.x, next.y);
  const frontPos = getFrontCoords(next);
  const front = getTileAt(next, next.floor, frontPos.x, frontPos.y);

  // 0. Open nearby unlooted Deadbody Box / Dropped Pack first!
  const body = findContainerInReach(next, false);
  if (body) {
    next.activeContainerId = body.id;
    next.activeInscription = null;
    return { state: next, sound: 'none' };
  }

  // On a ledge nothing is in reach but the way off it
  if(onLevel(state))return {state:takeRelief(state),sound:'none'};

  const giant=getEnemyAt(next,next.floor,frontPos.x,frontPos.y);
  if(!realtimeMode&&giant&&dormantWinged(giant)&&mode==='default'){
    provokeWinged(next,giant);engageEnemy(next,giant,roll,'Vyrušil jsi zvíře útokem!');return {state:next,sound:'none'};
  }
  if(!realtimeMode&&giant&&isDormantStoneGiant(giant)&&mode==='default'){
    provokeStoneGiant(next,giant);engageEnemy(next,giant,roll,'Zaútočil jsi na kamenného obra. Skála ožívá!');
    return {state:next,sound:'none'};
  }
  const errand=useQuestAction(next);
  if(errand)return {state:next,sound:errand};

  const sunk=sunkenInReach(next);
  if(sunk&&(!sunk.deep||next.dive)){
    if(!fitsInBag(next,sunk.find.items)){appendLog(next,'warning',BAG_FULL);return {state:next,sound:'fail'};}
    gainItems(next,sunk.find.items);next.sunk=[...(next.sunk??[]),sunk.find.id];grantXp(next,15);
    appendLog(next,'loot',`Vytáhl jsi ${sunk.find.label} (+15 XP).`);
    return {state:next,sound:'loot'};
  }
  if(sunk&&swimming(next)){appendLog(next,'narrative','Na dně se něco leskne. Musíš se k tomu potopit.');return {state:next,sound:'none'};}

  // What a jackdaw has let fall, or anything of the same kind that lies low enough
  const lying=beakInReachOfHand(next,frontPos);
  if(lying){
    const found=[{item:lying.thing.item,amount:1}];
    if(!fitsInBag(next,found)){appendLog(next,'warning',BAG_FULL);return {state:next,sound:'fail'};}
    gainItems(next,found);next.beak={...next.beak,[lying.thing.id]:null};
    appendLog(next,'loot',`Sebráno: ${itemDef(lying.thing.item).name.cs}.`);
    return {state:next,sound:'loot'};
  }

  // The rite before the statue: once, and the portal behind it stands open for good
  if(facesStatue(next,frontPos)){
    next.world.devoted=true;
    patchTile(next,frontPos.x,frontPos.y,PORTAL_TILE());
    next.activeInscription={title:'Soška v portále',latin:'QUI INTRAT, SE DAT.',body:'Poklekl jsi a odevzdal se bohům, jejichž jména kámen neříká. Modré světlo zesílilo a slepá zeď za soškou se rozestoupila. Cesta dolů je volná.'};
    appendLog(next,'combo','Odevzdal ses bohům. Portál do hlubin se otevřel.');
    return {state:next,sound:'secret'};
  }

  if(reliefAction(state))return {state:takeRelief(state),sound:'none'};

  // Clicking an open portal is equivalent to taking a step.
  if(front?.kind==='breach'||front?.kind==='breach_return'){
    const r=moveParty(state,'forward',customRoll,chunkReady,realtimeMode);
    return {state:r.state,sound:r.moved?'stairs':'none'};
  }

  // 0.5 Foculus & Monastery transitions and stations
  // The Moravian hatch at (1,3) leads to original cellar spawn (3,8), preserving entire party & expedition state.
  if (next.floor === MONASTERY_FLOOR && (here?.kind === 'hatch_down' || front?.kind === 'hatch_down')) {
    const dest = HOME_POS.cellar;
    delete next.explorationSmoke;next.floor = 1;
    next.expeditionStarted=true;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next,dest.dir);
    next.activeInscription = null;
    revealAround(next, 1, dest.x, dest.y);
    appendLog(
      next,
      'narrative',
      'Otevřel jsi moravský dubový poklop a sestoupil do starých sklepů. Před tebou se táhne Bertoldova chodba.'
    );
    return { state: next, sound: 'stairs' };
  }
  if (next.floor === 1 && here?.kind === 'foculus_up') {
    const dest = HOME_POS.hatch;
    delete next.explorationSmoke;next.floor = MONASTERY_FLOOR;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next,dest.dir);
    next.activeInscription = null;
    revealAround(next, next.floor, dest.x, dest.y);
    appendLog(next, 'narrative', 'Vystoupal jsi žebříkem a zavřel za sebou moravský poklop ve Foculu.');
    return { state: next, sound: 'stairs' };
  }
  const stair = undercroftStair(next);
  if (stair) {
    const down = stair === 'down', dest = down ? STAIR_FOOT : STAIR_TOP;
    if (down) installUndercroft(next);
    delete next.explorationSmoke;delete next.slingReady;delete next.rangedEnemyId;
    next.floor = down ? UNDERCROFT : PRECINCT;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next, dest.dir);
    next.activeInscription = null;
    syncWorldEnemies(next);
    revealAround(next, next.floor, dest.x, dest.y);
    appendLog(next, 'narrative', down ? 'Sešel jsi po schodech pod chrám. Dole je chladno, suchý kámen voní starou hlínou a kdesi vpředu hoří svíce.' : 'Vystoupal jsi po schodech zpět do chrámu.');
    return { state: next, sound: 'stairs' };
  }
  const way = homeDoor(next);
  if (way) {
    const { door, leaving } = way;
    const dest = leaving ? outside(door) : door.enter;
    delete next.explorationSmoke;
    next.floor = leaving ? door.floor : MONASTERY_FLOOR;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next, dest.dir);
    next.activeInscription = null;
    revealAround(next, next.floor, dest.x, dest.y);
    appendLog(next, 'narrative', leaving ? door.left : door.entered);
    return { state: next, sound: 'stairs' };
  }
  const facility = facingHomeFacility(next);
  if (facility) {
    next.activeInscription = facilityNote(facility);
    return { state: next, sound: 'none' };
  }

  // 1. Vertical transitions on current tile (data-driven custom portals take precedence)
  if (here?.portal && (next.floors[here.portal.targetFloor]||lazyPalusPortal(next,here.portal)&&installPalus(next)||lazySilvaPortal(next,here.portal)&&installSilva(next))) {
    const portal = here.portal;
    // the forest or the galleries may only just have been laid out
    if(portal.targetFloor===SILVA_WEST||portal.targetFloor===GALLERY)installWingedFoes(next);
    const targetMap = next.floors[portal.targetFloor];
    const tx = Math.max(0, Math.min(targetMap.width - 1, portal.targetX));
    const ty = Math.max(0, Math.min(targetMap.height - 1, portal.targetY));
    delete next.explorationSmoke;
    next.floor = portal.targetFloor;
    if (portal.targetFloor !== MONASTERY_FLOOR && portal.targetFloor !== 0 && portal.targetFloor !== PRECINCT) {
      next.expeditionStarted = true;
    }
    next.x = tx;
    next.y = ty;
    next.dir = arrivalDirection(next, portal.targetDir ?? next.dir);
    next.activeInscription = null;
    revealAround(next, portal.targetFloor, tx, ty);
    appendLog(
      next,
      'narrative',
      portal.narrative?.trim() || `Přešel jsi do oblasti ${targetMap.name}.`
    );
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'hatch_up' && next.floor === 1) {
    const dest = { ...onMap(LADDER.x, LADDER.y), dir: LADDER.dir };
    delete next.explorationSmoke;next.floor = PRECINCT;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next,dest.dir);
    revealAround(next, PRECINCT, dest.x, dest.y);
    appendLog(
      next,
      'narrative',
      'Vytlačil jsi dubový poklop v trní. Nad tebou se klene soumrak nad Olomouckem — vstoupil jsi do světa Chroniconu.'
    );
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'hatch_up' && next.floor === GALLERY) {
    delete next.explorationSmoke;next.floor = PRECINCT;
    next.x = WELL_EXIT.x;next.y = WELL_EXIT.y;
    next.dir = arrivalDirection(next,WELL_EXIT.dir);
    revealAround(next, PRECINCT, WELL_EXIT.x, WELL_EXIT.y);
    appendLog(next, 'narrative', 'Vyšplhal jsi po kramlích na světlo a přelezl roubení. Jsi v zahradě.');
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'hatch_down' && (next.floor === PRECINCT || next.floor === 0)) {
    const dest = next.floors[1].entryFromAbove!;
    delete next.explorationSmoke;next.floor = 1;
    next.expeditionStarted=true;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next,dest.dir);
    revealAround(next, 1, dest.x, dest.y);
    appendLog(next, 'narrative', 'Sklouzl jsi zpět poklopem do ticha Bertoldovy chodby.');
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'stairs_down' && next.floor === 1) {
    const dest = next.floors[2].entryFromAbove!;
    delete next.explorationSmoke;next.floor = 2;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next,dest.dir);
    revealAround(next, 2, dest.x, dest.y);
    appendLog(
      next,
      'narrative',
      'Sestoupil jsi do 2. patra — Zatopená krypta (1419). Klenba tu kape a východní žíla se mění podle podzemních vod.'+(next.floors[2].tiles[CAVE_PICKAXE.y][CAVE_PICKAXE.x].loot?.collected===false?' U kamenné stěny vpředu leží opuštěný krumpáč.':'')
    );
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'stairs_up' && next.floor === 2) {
    const dest = next.floors[1].entryFromBelow!;
    delete next.explorationSmoke;next.floor = 1;
    next.expeditionStarted=true;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = arrivalDirection(next,dest.dir);
    revealAround(next, 1, dest.x, dest.y);
    appendLog(next, 'narrative', 'Vystoupal jsi zpět do starých sklepů (Patro I).');
    return { state: next, sound: 'stairs' };
  }

  // 2. Current tile loot or shrine/inscription
  if (here?.loot && !here.loot.collected) {
    if (!collectLoot(next, here,next.x,next.y)) return { state: next, sound: 'fail' };
    if (here.note) next.activeInscription = here.note;
    return { state: next, sound: 'loot' };
  }
  if (here?.kind === 'shrine') {
    shortRest(next);
    if (here.note) next.activeInscription = here.note;
    return { state: next, sound: 'none' };
  }
  if (here?.note && here.kind === 'inscription') {
    next.activeInscription = here.note;
    return { state: next, sound: 'none' };
  }

  // 3. Front tile interactions
  const sluice=sluiceHere(next,frontPos);
  if(sluice>=0){workSluice(next,sluice);return {state:next,sound:'door'};}
  if (front?.gate && front.site) {
    if (next.x > WALLS.west - PLAN.x0) {
      openMainGate(next.floors[PRECINCT]);
      appendLog(next, 'narrative', 'Odsunul jsi dubovou závoru a křídla brány se rozevřela. Za ní běží cesta do vsi.');
      return { state: next, sound: 'door' };
    }
    next.activeInscription = front.note!;
    return { state: next, sound: 'none' };
  }
  const crate = crateAt(next, next.floor, frontPos.x, frontPos.y);
  if (crate) {
    openCrate(next, crate, true);
    advanceMap(next,'door_noise',roll,undefined,realtimeMode);
    return { state: next, sound: 'door' };
  }
  // Re-closing a previously opened gate never relocks it, grants XP or consumes a tool.
  if(front?.kind==='door_open'&&!getEnemyAt(next,next.floor,frontPos.x,frontPos.y)){
    patchTile(next,frontPos.x,frontPos.y,{kind:'door_locked',doorUnlocked:true});
    appendLog(next,'narrative','Přivřel jsi odjištěnou mříž. Za mříží se pronásledovatel musí zastavit.');
    advanceMap(next,'door_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
    return {state:next,sound:'door'};
  }
  if (front?.kind === 'door_locked') {
    if(front.doorUnlocked){
      patchTile(next,frontPos.x,frontPos.y,{kind:'door_open',doorUnlocked:true});
      appendLog(next,'narrative','Odjištěná mříž se otevřela.');
      advanceMap(next,'door_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
      return {state:next,sound:'door'};
    }
    if (barWithinReach(next,front,frontPos)) {
      patchTile(next,frontPos.x,frontPos.y,{kind:'door_open',doorUnlocked:true,barred:undefined,barFrom:undefined});
      appendLog(next,'narrative','Nadzvedl jsi závoru a mříž povolila. Cesta do krypty zůstane otevřená.');
      advanceMap(next,'door_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
      return {state:next,sound:'door'};
    }
    if (front.barred) {
      if (front.note) next.activeInscription = front.note;
      appendLog(next, 'warning', front.barFrom===undefined
        ? 'Mříž nemá zámek. Zevnitř ji drží závora a k páce je to přes celou místnost. Člověk se mezi pruty neprotáhne.'
        : 'Mříž nemá zámek. Závora je na druhé straně a odsud na ni nedosáhneš.');
      return { state: next, sound: 'fail' };
    }
    if (front.lockKey) {
      if (bagCount(next, front.lockKey) <= 0) {
        if (front.note) next.activeInscription = front.note;
        appendLog(next, 'warning', 'Zámek je hluboko v kovu, paklíč nemá za co vzít a mříž drží. Bez správného klíče dovnitř nevede nic.');
        return { state: next, sound: 'fail' };
      }
      const inside = cagedBehind(next, frontPos.x, frontPos.y);
      patchTile(next,frontPos.x,frontPos.y,{kind:'door_open',doorUnlocked:true});
      appendLog(next, inside ? 'warning' : 'loot', inside ? `Klec je otevřená. Ven jde ${inside.name}!` : 'Klíč se otočil bez hluku. Někdo ten zámek mazal.');
      advanceMap(next,'door_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
      return { state: next, sound: 'door' };
    }
    if (bagCount(next, 'cellar_key') > 0) {
      patchTile(next,frontPos.x,frontPos.y,{kind:'door_open',doorUnlocked:true});
      grantXp(next, infillAt(next.floor,frontPos.x,frontPos.y)?INFILL_GRATE_XP:20);
      appendLog(next, 'loot', 'Zrezivělý klíč zapadl do zámku — kovaná mříž se se skřípěním otevřela.');
      advanceMap(next,'door_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
      return { state: next, sound: 'door' };
    }
    const dc = front.lockDc ?? 13;
    const useSil = mode === 'force' || bagCount(next, 'lockpick') <= 0;
    const mod = (useSil ? next.party.havel.stats.sil : next.party.player.stats.obr + 1)+fatiguePenalty(next);
    const d20 = roll(20);
    const total = d20 + mod;
    if (!useSil) changeBag(next, 'lockpick', -1);

    if (total >= dc) {
      patchTile(next,frontPos.x,frontPos.y,{kind:'door_open',doorUnlocked:true});
      grantXp(next, infillAt(next.floor,frontPos.x,frontPos.y)?INFILL_GRATE_XP:30);
      appendLog(
        next,
        'roll',
        useSil
          ? 'Havel opřel rameno a páčidlem vyrazil zrezivělou závoru! Mříž je otevřená.'
          : 'Jemný cvakot západky — paklíčem jsi mříž tiše odemkl.',
        `${useSil ? 'SIL' : 'OBR'} d20: ${d20}+${mod}=${total} vs DC ${dc}`
      );
      advanceMap(next,useSil?'force_noise':'pick_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
      return { state: next, sound: 'door' };
    } else {
      // Failed lock attempt costs real time/torch/calm (and bruised shoulder on nat 1 force!)
      if (!getLocationInfo(next).isOutdoors && next.floor !== MONASTERY_FLOOR) {
        next.torchFuel = Math.max(0, next.torchFuel - 4);
      }
      next.calm = Math.max(0, next.calm - 2);
      let strainText = '';
      if (useSil && d20 === 1) {
        next.party.havel.hp = Math.max(1, next.party.havel.hp - 2);
        strainText = ' Havel si narazil rameno (-2 HP).';
      }
      appendLog(
        next,
        'warning',
        useSil
          ? `Mříž jen hlasitě zařinčela, zámek drží (-4 % louč, -2 Klid).${strainText}`
          : 'Paklíč se smekl a zlomil (-4 % louč, -2 Klid). Můžeš zkusit sílu nebo najít klíč v západním výklenku.',
        `${useSil ? 'SIL' : 'OBR'} d20: ${d20}+${mod}=${total} vs DC ${dc}`
      );
      advanceMap(next,useSil?'force_noise':'pick_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
      return { state: next, sound: 'fail' };
    }
  }

  if (front?.kind === 'secret_wall') {
    const dc = front.secretDc ?? 12;
    const d20 = roll(20);
    const mod = next.party.player.stats.duv;
    const total = d20 + mod;
    if (total >= dc) {
      patchTile(next,frontPos.x,frontPos.y,{kind:'secret_open'});
      next.secretsFound += 1;
      grantXp(next, 40);
      appendLog(
        next,
        'combo',
        next.floor===1
          ? 'Zatlačil jsi na pátou cihlu! Skrytý vápencový blok se zasunul a odkryl tajnou chodbu opata Bertolda (+40 XP).'
          : 'Zatlačil jsi do nasucho kladeného zdiva. Kameny povolily a za nimi se otevřela skrytá chodba (+40 XP).',
        `DUV d20: ${d20}+${mod}=${total} vs DC ${dc}`
      );
      return { state: next, sound: 'secret' };
    } else {
      // Failed search burns torch & calm so retries are never free
      if (!getLocationInfo(next).isOutdoors && next.floor !== MONASTERY_FLOOR) {
        next.torchFuel = Math.max(0, next.torchFuel - 4);
      }
      next.calm = Math.max(0, next.calm - 2);
      appendLog(
        next,
        'roll',
        'Spára je podezřelá, ale západku jsi zatím nenahmatal (-4 % louč, -2 Klid).',
        `DUV d20: ${d20}+${mod}=${total} vs DC ${dc}`
      );
      return { state: next, sound: 'fail' };
    }
  }

  if (front?.loot && !front.loot.collected) {
    if (crackBetween(next.floor, next, frontPos)) {
      appendLog(next, 'warning', 'Přes puklinu tam nedosáhneš. Nejdřív ji přeskoč.');
      return { state: next, sound: 'fail' };
    }
    return { state: next, sound: collectLoot(next, front,frontPos.x,frontPos.y) ? 'loot' : 'fail' };
  }

  if(front?.kind==='breachable_wall'&&next.floor===SANCTUM.floor&&frontPos.x===BREACH.x&&frontPos.y===BREACH.y){
    if(!hasPickaxe(next)){
      next.activeInscription=front.note??null;
      appendLog(next,'warning','Holýma rukama zeď nepovolí. Chce to krumpáč.');
      return {state:next,sound:'fail'};
    }
    // The count only tells the screen that a blow fell
    next.breachAttempts=Math.min(3,next.breachAttempts+1);
    patchTile(next,frontPos.x,frontPos.y,{kind:'floor',note:undefined});
    next.world.breached=true;
    appendLog(next,'combo','Vápenec povolil! Za zdí je tichá komora a v ní modré světlo.','Krumpáč');
    advanceMap(next,'breach_noise',roll,undefined,realtimeMode);ageExplorationSmoke(next);
    return {state:next,sound:'secret'};
  }
  if(front?.kind==='sealed_deep'&&front.note){
    next.activeInscription={...front.note,shortcut:'foculus'};
    if(objectiveCleared(next)){
      next.objectiveReached=true;
      appendLog(next,'combo','Cíl výpravy dosažen. Vrať se do Foculu, žebříkem nebo přes bránu, a výpravu tam uzavři.');
    }else appendLog(next,'warning','Strážce cíle ještě nebyl překonán.');
    return {state:next,sound:'none'};
  }

  if (front?.catHole) {
    appendLog(next, 'narrative', holeWords(next));
    return { state: next, sound: 'none' };
  }
  if (front?.note) {
    next.activeInscription = front.note;
    return { state: next, sound: 'none' };
  }

  // A fallen trunk or bracket fungi in the forest: wood and tinder for the stove
  const timber=woodSpot(next,frontPos);
  if(timber){
    const done=harvestWood(next,timber);
    if(!done){
      const why=woodBlocker(next,timber)!;
      if(next.logs[0]?.text!==why)appendLog(next,'warning',why);
      return {state:next,sound:'fail'};
    }
    appendLog(next,'loot',done);
    return {state:next,sound:'loot'};
  }

  // Natural sources do not use the stockroom XP/reward cap. Collected one time.
  const forage=forageInReach(next,frontPos);
  if(forage){
    if(!fitsInBag(next,[{item:forage.item,amount:forage.amount}])){
      appendLog(next,'warning',BAG_FULL);return {state:next,sound:'fail'};
    }
    patchTile(next,forage.tx,forage.ty,{forageTaken:true,forageReadyAt:(next.world.forageClock??0)+forageDuration(next,forage)});
    gainItems(next,[{item:forage.item,amount:forage.amount}]);
    appendLog(next,'loot',`Sebráno: ${itemName(forage.item)} × ${forage.amount}.`);
    return {state:next,sound:'loot'};
  }

  const water=waterSource(next);
  if(water&&!sourceBlocker(next))return {state:useSource(next,water),sound:'loot'};
  if(water==='basin'){
    const text='Z kohoutku kape voda. Měch už je plný.';
    if(next.logs[0]?.text!==text)appendLog(next,'narrative',text);
    return {state:next,sound:'none'};
  }

  // The party's own pack waits until there is nothing else to do here
  const pack = findContainerInReach(next, true);
  if (pack) {
    next.activeContainerId = pack.id;
    return { state: next, sound: 'none' };
  }

  // A single stone off the ground, when nothing else is to be done here
  const stone=stoneInReach(next,frontPos);
  if(stone){
    if(!fitsInBag(next,[{item:'cave_stone',amount:1}])){
      appendLog(next,'warning',BAG_FULL);return {state:next,sound:'fail'};
    }
    takeStone(next,stone);
    gainItems(next,[{item:'cave_stone',amount:1}]);
    appendLog(next,'loot',`Sebráno: ${itemName('cave_stone')} × 1.`);
    return {state:next,sound:'loot'};
  }

  if(water==='spring'){
    const text='Ze skály tu teče pramenitá voda. Žízeň nemáte a měch je plný.';
    if(next.logs[0]?.text!==text)appendLog(next,'narrative',text);
    return { state: next, sound: 'none' };
  }

  // An already searched body has nothing more to give
  if (getContainerAt(next, next.floor, next.x, next.y) || getContainerAt(next, next.floor, frontPos.x, frontPos.y)) {
    const text = 'Nic dalšího tu není — jen prach.';
    if (next.logs[0]?.text !== text) appendLog(next, 'narrative', text);
    return { state: next, sound: 'none' };
  }

  return { state: next, sound: 'none' };
}

 /** A fresh torch restores calm once; relighting banked fuel does not. */
export const canRelight=(s:GameState):boolean=>torchBlocker(s)===null;

function lightTorch(state:GameState,desired?:TorchItemId,fromBelt=false,bonus=true):boolean{
 const lit=kindleTorch(state,desired,fromBelt);
 if(!lit)return false;
 if(lit.fresh&&bonus)state.calm=Math.min(100,state.calm+10);
 appendLog(state,'narrative',lit.fresh?`Rozžehl jsi: ${itemName(lit.kind)}.${bonus?' Plamen zahnal stíny (+10 Klid).':''}`:
  `Znovu jsi rozžehl louč. Zbývá ${Math.round(state.torchFuel)} % paliva.`);
 return true;
}
export function relightTorch(state:GameState,desired?:TorchItemId):GameState{
 if(state.activeEnemyId||torchBlocker(state,desired))return state;
 const next=cloneState(state);lightTorch(next,desired);return next;
}

export const canExtinguishTorch=(s:GameState)=>s.mode==='playing'&&!s.activeEnemyId&&s.torchFuel>0;
export function extinguishTorch(state:GameState):GameState{
 if(!canExtinguishTorch(state))return state;
 const next=cloneState(state);next.torchReserve=next.torchFuel;next.torchFuel=0;
 appendLog(next,'narrative',`Uhasil jsi louč. Uchoval jsi ${Math.round(next.torchReserve)} % paliva.`);return next;
}
export const canThrowExplorationSmoke=(s:GameState)=>s.mode==='playing'&&s.floor>0&&!inPalus(s)&&!inSilvaWest(s)&&!s.activeEnemyId&&(!s.explorationSmoke||s.explorationSmoke.floor!==s.floor)&&bagCount(s,'smoke_pellet')>0;
export function throwExplorationSmoke(state:GameState,customRoll?:RollFn,realtimeMode=false):GameState{
 if(!canThrowExplorationSmoke(state))return state;
 const next=cloneState(state);changeBag(next,'smoke_pellet',-1);
 next.explorationSmoke={floor:next.floor,x:next.x,y:next.y,remaining:2};
 appendLog(next,'narrative','Dým zahalil družinu na dva kroky. Hluk však stěnami nezmizí.');
 advanceMap(next,'smoke',resolveRollFn(next,customRoll),undefined,realtimeMode);return next;
}
export function toggleChalkMark(state: GameState): GameState {
  if (state.mode !== 'playing') return state;
  const next = cloneState(state);
  const tile = getTileAt(next, next.floor, next.x, next.y);
  if (!tile) return state;
  const marked=!tile.chalkMark;
  patchTile(next,next.x,next.y,{chalkMark:marked});
  appendLog(
    next,
    'narrative',
    marked
      ? 'Křídou jsi na kamennou zeď nakreslil křížek pro orientaci.'
      : 'Setřel jsi křídovou značku ze zdi.'
  );
  return next;
}

// ═════════════════════════════════════════════════════════════════════════════
// TACTICAL IN-CORRIDOR COMBAT (D&D 6-Stat Rules + Intelligence AI + Party Combos)
// ═════════════════════════════════════════════════════════════════════════════

export type CombatActionId =
  | 'havel_strike' // Finisher: +6 and bleeding on Unbalanced, double damage on Blinded
  | 'havel_guard' // Shield wall / Guard party (intercepts clever enemy flanking)
  | 'scribe_trip' // Setup: the Scribe sheds no blood, his staff only takes the enemy's balance
  | 'player_stone' // A stone at the foe's trunk (the dice stand for the flight)
  | 'player_stone_head' // ... at an upright foe's head: harder to find, breaks a heavy blow
  | 'player_smoke' // Setup: Blinded (2 turns -> stays active into Písař's next turn!)
  | 'player_bandage' // Heal wounded ally, get the fallen Havel up
  | 'player_tonic' // Strength tonic: a deep heal for one who still stands
  | 'player_torch' // Relight the torch
  | 'player_tactic' // Contextual D&D tactic: Intimidate with Fire / Parley / Exorcism
  | 'spell_lux' // Rudimenta: the first formulae
  | 'spell_aqua'
  | 'spell_musca'
  | 'spell_aranea'
  | 'spell_vespertilio'
  | 'spell_monedula'
  | 'spell_glacies'
  | 'retreat';

function getActiveEnemy(state: GameState): DungeonEnemy | undefined {
  if (!state.activeEnemyId) return undefined;
  return state.enemies.find((e) => e.id === state.activeEnemyId && !e.defeated);
}

export function getEnemyCurrentIntent(enemy: DungeonEnemy) {
  return enemy.overrideIntent ?? enemy.intents[enemy.intentIndex % enemy.intents.length];
}

export function setEnemyCondition(enemy: DungeonEnemy, cond: EnemyCondition, duration?: number): void {
  if(isStoneGiant(enemy)&&(cond==='bleeding'||cond==='frightened'))return;
  if (!enemy.conditions.includes(cond)) {
    enemy.conditions.push(cond);
  }
  if (duration !== undefined) {
    enemy.conditionDurations = enemy.conditionDurations ?? {};
    enemy.conditionDurations[cond] = Math.max(duration, enemy.conditionDurations[cond] ?? 0);
  }
}

function removeEnemyCondition(enemy: DungeonEnemy, cond: EnemyCondition): void {
  enemy.conditions = enemy.conditions.filter((c) => c !== cond);
  if (enemy.conditionDurations) {
    delete enemy.conditionDurations[cond];
  }
}

function tickEnemyConditions(enemy: DungeonEnemy): void {
  const durations = enemy.conditionDurations ?? {};
  for (const cond of ['blinded', 'frightened'] as EnemyCondition[]) {
    if (!enemy.conditions.includes(cond)) continue;
    const rem = durations[cond];
    if (rem === undefined || rem <= 1) {
      removeEnemyCondition(enemy, cond);
    } else {
      durations[cond] = rem - 1;
    }
  }
  enemy.conditionDurations = durations;
}

function buildEnemyContainer(
  enemy: DungeonEnemy,
  resolution: 'killed' | 'spared' | 'fled',
  loot:LootEntry[]=enemy.loot,
  materialOnly=false
): WorldContainer {
  const kind: ContainerIconKind =
    enemy.dnd.archetype === 'undead'
      ? 'ash_pile'
      : resolution === 'killed'
        ? 'corpse'
        : 'dropped_pack';

  const items: ContainerItem[] = loot.map(({ item, amount }) => ({
    id: `${enemy.id}_${item}`,
    item,
    amount: item === 'grose' && resolution === 'fled' ? Math.ceil(amount / 2) : amount,
  }));

  // The guardian leaves exactly its two crafting materials.
  if(enemy.sprite!=='fire_guardian'&&!materialOnly)items.push({
    id: `${enemy.id}_dust`,
    item: 'dust',
    label:
      kind === 'ash_pile'
        ? 'Chladný popel a rezavý článek řetězu'
        : kind === 'dropped_pack'
          ? 'Roztrhaný řemen a špetka prachu'
          : 'Prach a roztrhané hadry',
    amount: 1,
  });

  const titlePrefix =
    kind === 'ash_pile'
      ? (enemy.sprite === 'wraith' ? 'Ektoplazma: ' : 'Popel: ')
      : kind === 'dropped_pack'
        ? 'Zanechaný vak: '
        : 'Tělo: ';

  return {
    id: `box_${enemy.id}`,
    kind,
    label: `${titlePrefix}${enemy.name}`,
    subtitle:
      enemy.sprite==='fire_guardian'?'V žhavém popelu zůstaly součásti louče.':
      resolution === 'killed'
        ? 'Prohledej tělo, než půjdeš dál.'
        : resolution === 'spared'
          ? 'Zanechal svůj lup na kamenné dlažbě.'
          : 'Na útěku mu z vaku vypadla část kořisti.',
    floor: enemy.floor,
    x: enemy.x,
    y: enemy.y,
    items,
    looted: items.every((i) => i.item === 'dust'),
    sourceEnemyId: enemy.id,
    ...(materialOnly&&(enemy.sprite==='giant_rat'||enemy.sprite==='giant_snake'||enemy.sprite==='giant_toad'||enemy.sprite==='wolf')?{corpseSprite:enemy.sprite}:{}),
  };
}

/** Single unified death/surrender/flee handler: XP + Deadbody Box spawn + clean combat teardown. */
export function grantEnemyResolutionRewards(
  state: GameState,
  enemy: DungeonEnemy,
  resolution: 'killed' | 'spared' | 'fled'
): void {
  if (enemy.defeated) return;
  const wasEngaged=state.activeEnemyId===enemy.id;
  enemy.defeated = true;
  markDefeated(state,enemy);
  if (resolution === 'spared') enemy.spared = true;
  if (resolution === 'fled') enemy.fled = true;
  if (resolution === 'killed') leaveRemains(state, enemy);
  enemy.empoweredNextAttack = false;

  state.activeEnemyId = null;
  state.initiative = null;
  state.actedThisRound = { player: false, havel: false };
  state.party.player.guarding = false;
  state.party.havel.guarding = false;
  state.visionCloudedTurns = 0;
  if(wasEngaged)liftHavel(state);

  if(enemy.training){appendLog(state,'narrative',`${enemy.name}: ${resolution==='killed'?'poražen':resolution==='spared'?'vzdal se a odešel':'uprchl'}. Zkouška, bez zkušeností a kořisti.`);return;}

  // Spawn interactable Deadbody Box / Dropped Pack / Ash Pile on the enemy's tile!
  const fireLoot=enemy.floor===3&&enemy.sprite==='fire_guardian'&&resolution==='killed';
  // Use the current loot policy even when resuming an old in-progress battle.
  const animal=enemy.floor===3&&state.world.generatorVersion>=2&&resolution==='killed'?generatedAnimalLoot(enemy.sprite):[];
  const animalLoot=animal.length>0;
  // A vial of tonic now and then; the die is thrown only for the two who can have one.
  const source=resolution==='killed'?tonicSource(enemy):null;
  const tonic=!!source&&nextSeededRoll(state,100)<=TONIC_DROP[source];
  if (!isSpider(enemy.sprite)&&(enemy.floor!==3||fireLoot||animalLoot)&&!state.containers.some((c) => c.sourceEnemyId === enemy.id)) {
    const loot=animalLoot?animal:tonic?[...enemy.loot,{item:TONIC,amount:1}]:enemy.loot;
    state.containers.push(buildEnemyContainer(enemy,resolution,loot,animalLoot));
  }

  if(isSpider(enemy.sprite)){
    const silk=resolution==='killed'&&!state.containers.some((c) => c.sourceEnemyId === enemy.id)?silkOf(enemy,(sides)=>nextSeededRoll(state,sides),tonic):null;
    if(silk)state.containers.push(silk);
    appendLog(state,'narrative',enemy.name+(enemy.sprite==='spider_mother'?' padla. ':' padl. ')+(tonic?'V kokonu se cosi zaleskne — [F].':silk?.kind==='cocoon'?'V hnízdě zůstaly pavučiny — [F].':silk?'Zůstala po něm pavučina — [F].':'Bez odměny a kořisti.'));
    return;
  }

  // Animals still give no XP or money, even when they leave a crafting ingredient.
  if (enemy.floor===3 && enemy.id.startsWith('a:')) {
    appendLog(state, 'narrative', resolution==='killed' ?
      `Porazili jste: ${enemy.name}. ${animalLoot?'Z těla lze získat maso, kosti, případně tuk a kůži — [F].':'Bez odměny a kořisti.'}` :
      `${enemy.name} mizí v podzemí. Bez odměny.`);
    return;
  }
  const xp = enemy.floor===3&&deepFoesToday(state)>DEEP_FOES_WITH_XP?0:resolution === 'fled' ? Math.round(enemy.xpReward * 0.8) : enemy.xpReward;
  grantXp(state, xp);

  if (resolution === 'killed') {
    appendLog(
      state,
      'loot',
      `${enemy.name} ${gendered(enemy,'byl poražen','byla poražena')}! (+${xp} XP) ${fireLoot?'Zůstal žhavý popel — [F] pro uhlík a ohořelé dřevo.':animalLoot?'Z těla lze získat maso, kosti, případně tuk a kůži — [F].':enemy.floor===3?'V hlubinách nezůstala cenná kořist.':'Na zemi zůstalo tělo — stiskni [F] k prohledání kořisti.'}`
    );
  } else if (resolution === 'spared') {
    state.calm = Math.min(100, state.calm + 8);
    appendLog(
      state,
      'loot',
      `${enemy.name} ${gendered(enemy,'složil','složila')} zbraň a ${gendered(enemy,'vykoupil','vykoupila')} si odchod! (+${xp} XP, +8 Klid) ${enemy.floor===3?gendered(enemy,'Odešel','Odešla')+' bez kořisti.':'Na zemi '+gendered(enemy,'zanechal','zanechala')+' vak — stiskni [F].'}`
    );
  } else {
    const fleeLine =
      enemy.dnd.archetype === 'beast'
        ? `${enemy.name} ${gendered(enemy,'ztratil','ztratila')} odvahu a ${gendered(enemy,'uprchl','uprchla')} do tmy!`
        : enemy.dnd.archetype === 'undead'
          ? `${enemy.name} se ${gendered(enemy,'rozplynul','rozplynula')} v mlze a ${gendered(enemy,'ustoupil','ustoupila')} z chodby!`
          : `${enemy.name} ${gendered(enemy,'zpanikařil a prchl','zpanikařila a prchla')} ze sklepení!`;
    appendLog(
      state,
      'loot',
      `${fleeLine} (+${xp} XP) ${enemy.floor===3?'Nic cenného nezůstalo.':'Na dlažbě zůstaly stopy a kořist — stiskni [F].'}`
    );
  }

  if (enemy.guardsObjective==='carbunculus'||enemy.guardian===true) {
    appendLog(
      state,
      'combo',
      'Cesta k zapečetěné bráně 3. patra (Žíla Carbunculi) je volná!'
    );
  }
}

/** The fight is over: whoever still lies on the ground gets up with 1 HP. */
function liftHavel(state: GameState): void {
  if (!state.deathSaves) return;
  state.deathSaves = null;
  state.party.havel.hp = 1;
  appendLog(state, 'narrative', 'Pomohl jsi Havlovi na nohy. Sotva stojí (1 HP).');
}

/** Both had their say, or the only one standing did. */
const partyRoundDone = (state: GameState): boolean =>
  state.actedThisRound.player && (state.actedThisRound.havel || state.party.havel.hp <= 0);

/** Why an action is not possible right now; null = go ahead. Shared by the engine and the buttons. */
export function combatActionBlocker(state: GameState, action: CombatActionId): string | null {
  const enemy = getActiveEnemy(state);
  if (state.mode !== 'playing' || !enemy) return 'Teď se nebojuje';
  if (action === 'retreat') return null;
  const { player, havel } = state.party;
  if (action === 'havel_strike' || action === 'havel_guard') {
    if (havel.hp <= 0) return `${havel.name} leží na zemi`;
    if (state.actedThisRound.havel) return `${havel.name} už v tomto kole jednal`;
    if (action === 'havel_guard' && !(havel.gear.offhand && itemDef(havel.gear.offhand).guard)) return `${havel.name} nemá štít`;
    return null;
  }
  if (state.actedThisRound.player) return 'Písař už v tomto kole jednal';
  if (action === 'scribe_trip') return enemy.conditions.includes('unbalanced') ? 'Nepřítel už vrávorá' : null;
  if (action === 'player_stone' || action === 'player_stone_head') {
    if (bagCount(state, 'cave_stone') <= 0) return 'Chybí kámen';
    if (swimming(state) || onLevel(state)) return 'Odtud neházíš';
    if (isCaged(state, enemy)) return 'Kámen mříží neprojde';
    if (gridDistance(state, enemy) > STONE_RANGE) return 'Mimo dosah kamene';
    if (action === 'player_stone_head' && !canAimAtHead(buildOf(enemy))) return 'Na hlavu se mířit nedá';
    return null;
  }
  if (action === 'player_tactic') return getTacticalActionMeta(enemy, state).disabledReason ?? null;
  if(action==='player_torch')return torchBlocker(state,undefined,true);
  if(action==='spell_musca')return 'Musca se sesílá pouze z 3D pohledu mimo boj';
  if(action==='spell_vespertilio'||action==='spell_monedula')return 'Pouze z 3D pohledu mimo boj';
  if(action==='spell_aranea')return 'Aranea se sesílá pouze z 3D pohledu mimo boj';
  if(action==='spell_lux'||action==='spell_aqua'||action==='spell_glacies')return spellBlocker(state,action.slice(6) as SpellId,enemy);
  const item: ItemId = action === 'player_smoke' ? 'smoke_pellet' : action === 'player_tonic' ? TONIC : 'bandage';
  if (!state.quick.includes(item)) return 'Není na opasku';
  if (bagCount(state, item) <= 0) return 'Došlo';
  if (item === TONIC && !tonicTarget(state)) return 'Nikdo z těch, kdo stojí, není raněný';
  if (item === 'bandage' && player.hp >= player.maxHp && havel.hp >= havel.maxHp) return 'Nikdo není raněný';
  return null;
}

export function checkMoraleAfterPlayerAttack(
  state: GameState,
  enemy: DungeonEnemy,
  damageDealt: number,
  roll: RollFn
): void {
  if(isStoneGiant(enemy)){if(enemy.hp>0)rememberRangedWound(state,enemy);return;}
  if (enemy.hp <= 0 || enemy.defeated || enemy.sprite==='fire_guardian'||isSpider(enemy.sprite)) return;

  if (enemy.moraleState === 'surrendering') {
    enemy.moraleState = 'fleeing';
    enemy.overrideIntent = buildMoraleOverrideIntent(enemy, 'fleeing');
    appendLog(
      state,
      'warning',
      `${enemy.name} ${gendered(enemy,'vykřikl','vykřikla')} zděšením nad porušenou kapitulací a hledá únik!`
    );
    return;
  }

  if (enemy.moraleState === 'fleeing') return;

  const hpRatio = enemy.hp / enemy.maxHp;
  const eligibleRetreat=enemy.floor===3&&enemy.dnd.archetype==='humanoid'&&hpRatio<=.35&&!enemy.guardian;
  const trigger: 'low_hp' | 'heavy_hit' | null =
    hpRatio <= enemy.dnd.fleeHpRatio
      ? 'low_hp'
      : eligibleRetreat||damageDealt >= Math.ceil(enemy.maxHp * 0.35) && hpRatio <= 0.65
        ? 'heavy_hit'
        : null;

  if (!trigger) return;

  const check = evaluateEnemyMorale(enemy, trigger, roll);
  if (!check.checked || !check.broken) return;

  const nextMorale=eligibleRetreat&&hasLivingRetreat(state,enemy)?'fleeing':check.nextState;
  enemy.moraleState = nextMorale;
  enemy.overrideIntent = buildMoraleOverrideIntent(enemy, nextMorale);
  const badge = `Morálka MOU d20: ${check.d20}${check.mod >= 0 ? '+' : ''}${check.mod}=${check.total} vs DC ${check.dc}`;

  if (nextMorale === 'surrendering') {
    appendLog(
      state,
      'combo',
      `${enemy.name} ${gendered(enemy,'klesl','klesla')} na koleno a zvedá ruce! „Dost, mnichu — nech mě žít a dám ti svůj lup!“ ([6] Přijmout kapitulaci)`,
      badge
    );
  } else if (nextMorale === 'fleeing') {
    appendLog(
      state,
      'combo',
      `${enemy.name} ${gendered(enemy,'ztratil','ztratila')} odvahu (INT ${enemy.dnd.abilities.int}) — v příštím kole se pokusí prchnout!`,
      badge
    );
  } else if (nextMorale === 'shaken') {
    appendLog(
      state,
      'roll',
      `${enemy.name} je zviklaný a ztrácí jistotu.`,
      badge
    );
  }
}

/** Finds a passable, enemy-free retreat tile strictly away from the enemy (never walks through enemies!). */
function findSafeRetreatTile(state: GameState, enemy: DungeonEnemy,chunkReady?:(x:number,y:number)=>boolean): { x: number; y: number } | null {
  const dxAway = Math.sign(state.x - enemy.x);
  const dyAway = Math.sign(state.y - enemy.y);
  const candidates: { x: number; y: number }[] = [];

  if (dxAway !== 0 || dyAway !== 0) {
    candidates.push({ x: state.x + dxAway, y: state.y + dyAway });
  }
  const backDir = ((state.dir + 2) % 4) as Direction;
  const bv = DIR_VECTORS[backDir];
  candidates.push({ x: state.x + bv.dx, y: state.y + bv.dy });

  // Side step options if directly backed against a wall
  for (const offset of [1, 3] as const) {
    const sideDir = ((state.dir + offset) % 4) as Direction;
    const sv = DIR_VECTORS[sideDir];
    candidates.push({ x: state.x + sv.dx, y: state.y + sv.dy });
  }

  for (const pos of candidates) {
    if (pos.x === enemy.x && pos.y === enemy.y) continue;
    if(state.floor===3&&chunkReady&&!chunkReady(pos.x,pos.y))continue;
    const tile = getTileAt(state, state.floor, pos.x, pos.y);
    if (!isPassable(tile)) continue;
    if (getEnemyAt(state, state.floor, pos.x, pos.y)) continue;
    return pos;
  }
  return null;
}

export function performCombatAction(
  state: GameState,
  action: CombatActionId,
  customRoll?: RollFn,
  chunkReady?:(x:number,y:number)=>boolean
): { state: GameState; sound: 'hit' | 'crit' | 'miss' | 'combo' | 'heal' | 'retreat'; stone?: StoneRoll } {
  if (state.mode !== 'playing' || !state.activeEnemyId) {
    return { state, sound: 'miss' };
  }

  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  const enemy = getActiveEnemy(next);
  if (!enemy) {
    next.activeEnemyId = null;
    return { state: next, sound: 'miss' };
  }

  if (combatActionBlocker(state, action)) return { state, sound: 'miss' };
  if(['havel_strike','scribe_trip','player_stone','player_stone_head','player_torch','player_tactic','spell_aqua','spell_glacies'].includes(action)&&provokeSpiderBrood(next,enemy))appendLog(next,'warning','Pavoučí matka se rozzuřila a brání kokon!');
  const tired= fatiguePenalty(state);
  survivalEffort(next,'fight');

  if (action === 'retreat') {
    // Opportunity Attack if enemy is able to strike (kills hit-and-retreat infinite exploit!)
    const enemyDisabled =
      enemy.conditions.includes('blinded') ||
      enemy.moraleState === 'surrendering' ||
      enemy.moraleState === 'fleeing';

    if (!enemyDisabled) {
      resolveEnemyTurn(next, enemy, roll, true);
      if (next.mode === 'gameover') {
        return { state: next, sound: 'retreat' };
      }
    }

    next.activeEnemyId = null;
    next.initiative = null;
    next.actedThisRound = { player: false, havel: false };
    next.party.player.guarding = false;
    next.party.havel.guarding = false;
    next.visionCloudedTurns = 0;
    next.calm = Math.max(0, next.calm - 8);
    // Smoke clears, fear passes and the enemy finds his feet: nothing carries over to the next clash
    for (const cond of ['blinded', 'frightened', 'unbalanced', 'bleeding'] as EnemyCondition[]) removeEnemyCondition(enemy, cond);
    delete enemy.stoneDazed;
    liftHavel(next);
    if((enemy.roam?.rangedWound||enemy.roam?.giantProvoked)&&enemy.hp>0)rememberRangedWound(next,enemy);

    const retreatTile = findSafeRetreatTile(next, enemy,chunkReady);
    if (retreatTile) {
      next.x = retreatTile.x;
      next.y = retreatTile.y;
      if(next.floor===3){syncWorldEnemies(next);revealAround(next,3,next.x,next.y);}
    }

    appendLog(
      next,
      'warning',
      enemyDisabled
        ? `Využil jsi krytu a bezpečně ustoupil od ${enemy.name} (-8 Klid).`
        : `Družina ustoupila z dosahu ${enemy.name} pod příležitostným útokem (-8 Klid).`
    );
    return { state: next, sound: 'retreat' };
  }

  const darkPenalty = !getLocationInfo(next).isOutdoors && effectiveLight(next) <= 0;
  const calmMod = getCalmModifiers(next.calm);
  const clouded = (next.visionCloudedTurns ?? 0) > 0;
  const partyDisadv = darkPenalty || calmMod.disadvantage || clouded;
  let sound: 'hit' | 'crit' | 'miss' | 'combo' | 'heal' = 'hit';
  let stone: StoneRoll | undefined;

  // ── HAVEL ACTIONS ──────────────────────────────────────────────────────────
  if (action === 'havel_strike') {
    next.actedThisRound.havel = true;
    const havel = next.party.havel;
    const weapon = havel.gear.weapon ? itemDef(havel.gear.weapon) : null;
    const weaponDamage = weapon?.damage ?? BARE_HANDS;
    const isBlinded = enemy.conditions.includes('blinded');
    const isUnbalanced = enemy.conditions.includes('unbalanced');
    const mode = resolveRollMode(isBlinded || isUnbalanced || enemy.conditions.includes('frightened'), partyDisadv);
    const d20 = rollD20Mode(roll, mode).value;
    const modTag = formatRollModeTag(mode);
    const atkBonus = havel.stats.sil + 2 + (weapon?.hit ?? 0) + calmMod.attackBonus + tired;
    const total = d20 + atkBonus;
    const badge = `${modTag ? modTag + ' · ' : ''}d20: ${d20}${atkBonus >= 0 ? '+' : ''}${atkBonus}=${total} vs AC ${enemy.ac}`;
    if (d20 !== 1 && (d20 === 20 || total >= enemy.ac)) {
      let rawDmg = roll(weaponDamage.die) + havel.stats.sil + weaponDamage.bonus;
      if (d20 === 20) rawDmg += roll(weaponDamage.die);
      let comboLabel = '';
      if (isBlinded) {
        rawDmg *= BLINDED_DAMAGE_MULT;
        comboLabel = 'POSTUPKA · ZÁKEŘNÝ ZÁSAH';
      } else if (isUnbalanced) {
        rawDmg += UNBALANCED_DAMAGE_BONUS;
        comboLabel = 'POSTUPKA · PRŮRAZ ZBROJÍ';
      }
      const mitigated = computeDamageAgainstEnemy(rawDmg, enemy, weaponDamage.type);
      const dmg = mitigated.damage;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      if (isBlinded) removeEnemyCondition(enemy, 'blinded');
      else if (isUnbalanced) {
        removeEnemyCondition(enemy, 'unbalanced');
        setEnemyCondition(enemy, 'bleeding', BLEED_TURNS);
      }
      sound = comboLabel ? 'combo' : d20 === 20 ? 'crit' : 'hit';
      pushFx(next, {
        id: next.nextLogId,
        target: 'enemy',
        text: comboLabel ? `-${dmg} · ${comboLabel}!` : mitigated.resisted ? `-${dmg} HP (Odolnost: Ocel)` : `-${dmg} HP`,
        tone: comboLabel ? 'combo' : d20 === 20 ? 'crit' : 'hit',
        shake: comboLabel ? 13 : d20 === 20 ? 11 : 6,
        hitFlash: true,
      });
      appendLog(
        next,
        comboLabel ? 'combo' : 'combat',
        comboLabel
          ? `${comboLabel}! Havel využil odkryté slabiny a zasáhl za ${dmg} HP!`
          : mitigated.resisted
            ? `Ocel prošla mlhou jen za ${dmg} HP. Přízraka nejdřív podraz, zažehnej modlitbou [6], nebo vezmi stříbro.`
            : `Havel zasáhl za ${dmg} HP.`,
        badge
      );
      checkMoraleAfterPlayerAttack(next, enemy, dmg, roll);
    } else {
      sound = 'miss';
      if(d20!==1)recordEnemyDefenseSound(next);
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Mimo!', tone: 'miss', shake: 2, hitFlash: false });
      appendLog(next, 'roll', 'Havlova rána sklouzla po krytu nepřítele.', badge);
    }
  } else if (action === 'havel_guard') {
    next.actedThisRound.havel = true;
    next.party.havel.guarding = true;
    next.party.player.guarding = true;
    sound = 'heal';
    pushFx(next, {
      id: next.nextLogId,
      target: 'havel',
      text: 'Štítová hradba (+3 AC)',
      tone: 'heal',
      shake: 0,
      hitFlash: false,
    });
    appendLog(
      next,
      'narrative',
      'Havel zaujal štítový postoj v úzké chodbě — zachytí i chytré výpady na Písaře (+3 AC a poloviční zranění).'
    );
  }

  // ── PLAYER ACTIONS ─────────────────────────────────────────────────────────
  else if (action === 'scribe_trip') {
    next.actedThisRound.player = true;
    const staff = next.party.player.gear.weapon;
    const mode = resolveRollMode(
      enemy.conditions.includes('blinded') || enemy.conditions.includes('frightened'),
      partyDisadv || !staff
    );
    const d20 = rollD20Mode(roll, mode).value;
    const modTag = formatRollModeTag(mode);
    const mod = next.party.player.stats.obr + 2 + (staff ? (itemDef(staff).hit ?? 0) : 0) + calmMod.attackBonus + tired;
    const total = d20 + mod;
    const badge = `${modTag ? modTag + ' · ' : ''}d20: ${d20}${mod >= 0 ? '+' : ''}${mod}=${total} vs AC ${enemy.ac}`;
    if (d20 !== 1 && (d20 === 20 || total >= enemy.ac)) {
      setEnemyCondition(enemy, 'unbalanced');
      sound = 'hit';
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Rozhozen!', tone: 'combo', shake: 5, hitFlash: false });
      appendLog(next, 'combo', `Podrazil jsi mu nohy! ${enemy.name} vrávorá a Havel má otevřeno (Průraz zbrojí).`, badge);
    } else {
      sound = 'miss';
      if(d20!==1)recordEnemyDefenseSound(next);
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Vyhnul se', tone: 'miss', shake: 1, hitFlash: false });
      appendLog(next, 'roll', 'Hůl jen zametla dlažbu.', badge);
    }
  } else if (action === 'player_stone' || action === 'player_stone_head') {
    next.actedThisRound.player = true;
    if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if (provokeStoneGiant(next, enemy)) appendLog(next, 'warning', 'Kamenný obr se probouzí!');
    const distance = Math.max(1, gridDistance(next, enemy));
    stone = stoneDice(next, enemy, distance, action === 'player_stone_head' ? 'head' : 'body', partyDisadv, roll);
    if (stone.zone === 'head') enemy.stoneDazed = true;
    sound = stone.hit ? 'hit' : 'miss';
    pushFx(next, {
      id: next.nextLogId,
      target: 'enemy',
      text: stone.zone ? `-${stone.damage} HP · ${ZONE_NAMES[stone.zone]}` : 'Vedle',
      tone: !stone.hit ? 'miss' : stone.zone === 'head' ? 'combo' : 'hit',
      shake: stone.hit ? 3 : 1,
      hitFlash: stone.hit,
    });
    if (stone.hit && enemy.hp > 0) checkMoraleAfterPlayerAttack(next, enemy, stone.damage, roll);
  } else if (action === 'player_smoke') {
    next.actedThisRound.player = true;
    changeBag(next, 'smoke_pellet', -1);
    // Duration = 2 turns: Havel can use it now or in the next round
    setEnemyCondition(enemy, 'blinded', 2);
    sound = 'combo';
    pushFx(next, {
      id: next.nextLogId,
      target: 'enemy',
      text: 'Oslepen dýmem!',
      tone: 'combo',
      shake: 4,
      hitFlash: false,
    });
    appendLog(
      next,
      'combo',
      'Hodil jsi sirnou dýmovou šišku! Nepřítel je oslepen: Havlova rána teď platí dvojnásob (Zákeřný zásah) a těžký úder nepřítele je narušen.'
    );
  } else if (action === 'player_bandage') {
    next.actedThisRound.player = true;
    changeBag(next, 'bandage', -1);
    const target = moreWounded(next);
    const raised = target.id === 'havel' && target.hp <= 0;
    const heal = 8 + next.party.player.stats.duv;
    target.hp = Math.min(target.maxHp, target.hp + heal);
    if (raised) next.deathSaves = null;
    next.calm = Math.min(100, next.calm + 6);
    sound = 'heal';
    pushFx(next, {
      id: next.nextLogId,
      target: target.id,
      text: `+${heal} HP · Obvaz`,
      tone: 'heal',
      shake: 0,
      hitFlash: false,
    });
    appendLog(
      next,
      raised ? 'combo' : 'narrative',
      raised
        ? `Stáhl jsi Havlovi ránu a postavil ho na nohy (+${heal} HP)!`
        : `Bylinným obvazem jsi ošetřil (${target.name} +${heal} HP, +6 Klid).`
    );
  } else if (action === 'player_tonic') {
    next.actedThisRound.player = true;
    const drunk = drinkTonic(next)!;
    sound = 'heal';
    pushFx(next, { id: next.nextLogId, target: drunk.target.id, text: `+${drunk.healed} HP · Tonikum`, tone: 'heal', shake: 0, hitFlash: false });
    appendLog(next, 'narrative', `Tonikum síly se rozlilo v žilách (${drunk.target.name} +${drunk.healed} HP).`);
  } else if (action === 'player_torch') {
    next.actedThisRound.player = true;
    sound = 'heal';
    lightTorch(next,undefined,true);
  } else if (action === 'spell_lux' || action === 'spell_aqua' || action === 'spell_glacies') {
    next.actedThisRound.player = true;
    sound = action === 'spell_lux' ? 'heal' : 'combo';
    spellAtFoe(next, action.slice(6) as SpellId, enemy, roll);
  } else if (action === 'player_tactic') {
    if(isStoneGiant(enemy))return {state,sound:'miss'};
    const meta = getTacticalActionMeta(enemy, next);
    next.actedThisRound.player = true;

    const playerCha = next.party.player.stats.cha;
    const enemyMouMod = abilityMod(enemy.dnd.abilities.mou);

    if (meta.kind === 'intimidate_fire') {
      if (next.torchFuel < 10) {
        const wasBanked=torchReserve(next)>0;
        const desired=wasBanked&&torchReserve(next)<10?bestTorch(next):undefined;
        if(lightTorch(next,desired,false,false)&&(!wasBanked||desired))next.torchFuel=80;
      }
      next.torchFuel = Math.max(0, next.torchFuel - 5);
      const adv = next.torchFuel >= 50 || enemy.hp / enemy.maxHp <= 0.5;
      const mode = resolveRollMode(adv, calmMod.disadvantage);
      const rolled = rollD20Mode(roll, mode);
      const bonus = Math.max(playerCha, next.party.player.stats.vul) + 1 + calmMod.saveBonus;
      const total = rolled.value + bonus;
      const dc = 10 + enemyMouMod + (enemy.hp / enemy.maxHp > 0.65 ? 2 : 0);
      const badge = `${formatRollModeTag(mode) ? formatRollModeTag(mode) + ' · ' : ''}Oheň d20: ${rolled.value}+${bonus}=${total} vs DC ${dc}`;

      if (total >= dc) {
        setEnemyCondition(enemy, 'frightened', 1);
        const fireDmg = computeDamageAgainstEnemy(3 + roll(3), enemy, 'fire').damage;
        enemy.hp = Math.max(1, enemy.hp - fireDmg); // the Scribe singes, he does not kill

        const morale = evaluateEnemyMorale(enemy, 'fire', roll, 2);
        if (morale.broken && morale.nextState === 'fleeing') {
          sound = 'combo';
          pushFx(next, {
            id: next.nextLogId,
            target: 'enemy',
            text: 'Zahnán ohněm!',
            tone: 'combo',
            shake: 5,
            hitFlash: false,
          });
          appendLog(
            next,
            'combo',
            `Vykročil jsi s planoucí pochodní! ${enemy.name} ${gendered(enemy,'zakňučel před žárem a vzal','zakňučela před žárem a vzala')} nohy na ramena!`,
            badge
          );
          grantEnemyResolutionRewards(next, enemy, 'fled');
          return { state: next, sound };
        }

        sound = 'hit';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: `-${fireDmg} · Vyděšen ohněm!`,
          tone: 'combo',
          shake: 5,
          hitFlash: true,
        });
        appendLog(
          next,
          'combo',
          `Šlehl jsi pochodní! ${enemy.name} ${gendered(enemy,'couvl','couvla')} (-${fireDmg} HP) a má Nevýhodu k dalšímu útoku.`,
          badge
        );
      } else {
        sound = 'miss';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: 'Odolal ohni',
          tone: 'miss',
          shake: 2,
          hitFlash: false,
        });
        appendLog(
          next,
          'roll',
          `Máchl jsi pochodní, ale ${enemy.name} ${gendered(enemy,'vycenil tesáky a neustoupil','vycenila tesáky a neustoupila')}.`,
          badge
        );
      }
    } else if (meta.kind === 'parley') {
      if (enemy.moraleState === 'surrendering') {
        sound = 'heal';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: 'Kapitulace přijata!',
          tone: 'heal',
          shake: 0,
          hitFlash: false,
        });
        appendLog(
          next,
          'combo',
          enemy.id === 'smuggler_vit'
            ? 'Přijal jsi Vítovu kapitulaci. „Pátá cihla na východní stěně, bratře…“ šeptl a zmizel ze sklepení.'
            : `${enemy.name} se ${gendered(enemy,'vzdal','vzdala')}. Přijal jsi a necháváš ${gendered(enemy,'ho','ji')} jít.`
        );
        grantEnemyResolutionRewards(next, enemy, 'spared');
        return { state: next, sound };
      }

      const hpRatio = enemy.hp / enemy.maxHp;
      const adv = hpRatio <= 0.45 || enemy.moraleState === 'shaken';
      const mode = resolveRollMode(adv, calmMod.disadvantage);
      const rolled = rollD20Mode(roll, mode);
      const bonus = playerCha + 1;
      const total = rolled.value + bonus;
      const dc = hpRatio <= 0.4 ? 10 : hpRatio <= 0.65 ? 12 + enemyMouMod : 15 + enemyMouMod;
      const badge = `${formatRollModeTag(mode) ? formatRollModeTag(mode) + ' · ' : ''}CHA d20: ${rolled.value}+${bonus}=${total} vs DC ${dc}`;

      if (total >= dc) {
        if (hpRatio <= 0.5 || enemy.moraleState === 'shaken') {
          sound = 'heal';
          pushFx(next, {
            id: next.nextLogId,
            target: 'enemy',
            text: 'Vzdal se!',
            tone: 'heal',
            shake: 0,
            hitFlash: false,
          });
          appendLog(
            next,
            'combo',
            `Tvůj pevný hlas zlomil odpor! ${enemy.name} ${gendered(enemy,'odhodil','odhodila')} zbraň a ${gendered(enemy,'vykoupil','vykoupila')} si volný odchod.`,
            badge
          );
          grantEnemyResolutionRewards(next, enemy, 'spared');
          return { state: next, sound };
        }
        enemy.moraleState = 'shaken';
        setEnemyCondition(enemy, 'frightened', 1);
        sound = 'combo';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: 'Zviklán slovem!',
          tone: 'combo',
          shake: 0,
          hitFlash: false,
        });
        appendLog(
          next,
          'combo',
          `${enemy.name} ${gendered(enemy,'zaváhal','zaváhala')} nad tvou výzvou! Je ${gendered(enemy,'zviklaný a jeho','zviklaná a její')} další úder má Nevýhodu.`,
          badge
        );
      } else {
        sound = 'miss';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: 'Odmítl jednat',
          tone: 'miss',
          shake: 1,
          hitFlash: false,
        });
        appendLog(
          next,
          'roll',
          `${enemy.name} si odplivl: „Kázání si nech pro opatství!“ (Zraň ho, pak bude přístupnější.)`,
          badge
        );
      }
    } else if (meta.kind === 'exorcise') {
      const bonus = Math.max(next.party.player.stats.vul, next.party.player.stats.duv) + 1 + calmMod.saveBonus;
      const rolled = rollD20Mode(roll, resolveRollMode(next.calm >= 60, calmMod.disadvantage));
      const total = rolled.value + bonus;
      const dc = 10 + enemyMouMod;
      const badge = `VUL/DUV d20: ${rolled.value}+${bonus}=${total} vs DC ${dc}`;

      if (total >= dc) {
        setEnemyCondition(enemy, 'exorcised');
        const rawSacred = roll(6) + next.party.player.stats.vul + 2;
        const dmg = computeDamageAgainstEnemy(rawSacred, enemy, 'sacred').damage;
        enemy.hp = Math.max(0, enemy.hp - dmg);
        next.calm = Math.min(100, next.calm + 10);
        sound = 'combo';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: `-${dmg} · Odolnost zlomena!`,
          tone: 'combo',
          shake: 8,
          hitFlash: true,
        });
        appendLog(
          next,
          'combo',
          enemy.sprite==='fire_guardian'? `„Exsurgat Deus!“ Prokleté brnění zapraskalo (-${dmg} HP, +10 Klid)!`:
          `„Exsurgat Deus!“ Svatý žalm rozrazil mlhu za ${dmg} HP, zlomil odolnost přízraku vůči oceli a vrátil +10 Klid!`,
          badge
        );
        checkMoraleAfterPlayerAttack(next, enemy, dmg, roll);
      } else {
        const minorDmg = 2;
        enemy.hp = Math.max(0, enemy.hp - minorDmg);
        next.calm = Math.min(100, next.calm + 4);
        sound = 'heal';
        pushFx(next, {
          id: next.nextLogId,
          target: 'enemy',
          text: `-${minorDmg} · +4 Klid`,
          tone: 'heal',
          shake: 2,
          hitFlash: false,
        });
        appendLog(
          next,
          'roll',
          `Hlas se ti zachvěl, ale modlitba přesto ukrojila ${minorDmg} HP a dodala družině +4 Klid.`,
          badge
        );
      }
    }
  }

  // Check if enemy died
  if (enemy.hp <= 0) {
    grantEnemyResolutionRewards(next, enemy, 'killed');
    if(isSpider(enemy.sprite)&&next.mode==='playing'){const ally=next.enemies.find(e=>!e.defeated&&sameBrood(e,enemy)&&Math.abs(e.x-next.x)+Math.abs(e.y-next.y)===1);if(ally)engageEnemy(next,ally,roll,'Další pavouk z hnízda se vrhá do boje!',false);}
    return { state: next, sound, stone };
  }

  if(enemy.roam?.retreatWound||isSpider(enemy.sprite)&&enemy.roam)rememberEnemyRoam(next,enemy,{x:enemy.roam.homeX,y:enemy.roam.homeY},enemy.roam.investigation);

  // If both party members acted, resolve enemy turn!
  if (partyRoundDone(next)) {
    resolveEnemyTurn(next, enemy, roll, false);
  }

  return { state: next, sound, stone };
}

function resolveEnemyTurn(
  state: GameState,
  enemy: DungeonEnemy,
  roll: RollFn,
  isOpportunityAttack = false
): void {
  // a knock on the head counts against this turn alone
  const dazed = !!enemy.stoneDazed;
  delete enemy.stoneDazed;
  // Bleeding tick first (only on full enemy turn, not opportunity attack)
  if (!isOpportunityAttack && enemy.conditions.includes('bleeding')) {
    enemy.hp = Math.max(0, enemy.hp - 3);
    appendLog(state, 'combat', enemy.sprite==='fire_guardian'?'Z prasklin Ohnivého strážce uniká žár (-3 HP).':`${enemy.name} krvácí (-3 HP).`);
    if (enemy.hp <= 0) {
      grantEnemyResolutionRewards(state, enemy, 'killed');
      return;
    }
    const left = (enemy.conditionDurations?.bleeding ?? BLEED_TURNS) - 1;
    if (left <= 0) removeEnemyCondition(enemy, 'bleeding');
    else (enemy.conditionDurations ??= {}).bleeding = left;
  }

  // Morale outcomes before attacking!
  if (!isOpportunityAttack && enemy.moraleState === 'fleeing') {
    enemy.lastActionWasAttack = false;
    if(enemy.dnd.archetype==='humanoid'&&!enemy.guardian&&!enemy.guardsObjective&&enemy.hp/enemy.maxHp<=.35){
      if(retreatLivingHumanoid(state,enemy)){
        const called=callForAid(state,enemy);
        enemy.moraleState='shaken';enemy.overrideIntent=null;enemy.empoweredNextAttack=false;
        for(const cond of ['blinded','frightened','unbalanced','bleeding','guarded'] as EnemyCondition[])removeEnemyCondition(enemy,cond);
        state.activeEnemyId=null;state.initiative=null;state.combatTurn='party';state.actedThisRound={player:false,havel:false};
        state.party.player.guarding=false;state.party.havel.guarding=false;state.visionCloudedTurns=0;liftHavel(state);
        appendLog(state,'warning',`${enemy.name} ${gendered(enemy,'ustoupil','ustoupila')} do chodby a hledá úkryt. Je stále naživu, bez kořisti a zkušeností.`);
        if(called)appendLog(state,'warning','Ustupující volá o pomoc! Někdo v okolí může přijít.');
        return;
      }
      enemy.moraleState='surrendering';enemy.overrideIntent=buildMoraleOverrideIntent(enemy,'surrendering');
      appendLog(state,'warning',`${enemy.name} nemá kudy uniknout a vzdává se.`);
    }else{
      grantEnemyResolutionRewards(state, enemy, 'fled');return;
    }
  }

  if (!isOpportunityAttack && enemy.moraleState === 'surrendering') {
    advanceCombatAid(state,enemy);
    enemy.lastActionWasAttack = false;
    state.party.player.guarding = false;
    state.party.havel.guarding = false;
    state.actedThisRound = { player: false, havel: false };
    if (state.initiative) state.initiative.round += 1;
    appendLog(
      state,
      'narrative',
      `${enemy.name} drží ruce nad hlavou a neútočí — můžeš přijmout kapitulaci ([6]) nebo udeřit.`
    );
    return;
  }

  const intent = getEnemyCurrentIntent(enemy);
  const target = chooseEnemyTarget(enemy, state, intent);
  const calmMod = getCalmModifiers(state.calm);
  const effectiveAc = target.ac + (target.guarding ? 3 : 0) + calmMod.acPenalty;
  const atkMode = getEnemyAttackRollMode(enemy, state);
  const rolled = rollD20Mode(roll, atkMode);
  const d20 = rolled.value;
  const modTag = formatRollModeTag(atkMode);
  const total = d20 + enemy.atkBonus;
  const landed = attackHits(d20, total, effectiveAc);

  const wasEmpowered = Boolean(enemy.empoweredNextAttack && intent.kind === 'heavy');
  const disrupted =
    Boolean(intent.disruptable) &&
    (dazed || enemy.conditions.includes('blinded') || enemy.conditions.includes('unbalanced'));

  // Presentation only: capture the resolved attack before health/guarding changes.
  recordEnemyAttackSound(state,{
    enemy:{id:enemy.id,sprite:enemy.sprite,...(enemy.look&&{look:enemy.look}),floor:enemy.floor,x:enemy.x,y:enemy.y},
    intent:intent.kind,target:target.id,hit:landed,guarded:target.guarding,
    opportunity:isOpportunityAttack,
  });
  if (landed) {
    const [minD, maxD] = intent.damageRange;
    // Fixed off-by-one: strictly maps 1..100 -> [minD, maxD]
    const rollZeroBased = Math.max(0, Math.min(99, roll(100) - 1));
    let dmg = minD + Math.floor((rollZeroBased / 100) * (maxD - minD + 1));
    dmg = Math.max(minD, Math.min(maxD, dmg));

    if (wasEmpowered) dmg += 3;
    if (disrupted) dmg = Math.max(1, Math.floor(dmg * 0.5));
    if (target.guarding) dmg = Math.max(1, Math.floor(dmg * 0.5));
    target.hp = Math.max(0, target.hp - dmg);

    if (intent.lightDrain) {
      state.torchFuel = Math.max(0, state.torchFuel - intent.lightDrain);
    }
    if (intent.cloudsVision) {
      state.visionCloudedTurns = 1;
    }

    let saveNote = '';
    if (intent.calmLoss && intent.saveDc) {
      const saveD20 = roll(20);
      const saveTotal = saveD20 + state.party.player.stats.vul + calmMod.saveBonus;
      const saved = saveTotal >= intent.saveDc;
      const calmLoss = saved ? Math.max(2, Math.floor(intent.calmLoss / 2)) : intent.calmLoss;
      state.calm = Math.max(0, state.calm - calmLoss);
      saveNote = saved
        ? ` · Záchrana VUL OK (${saveTotal} vs DC ${intent.saveDc}, -${calmLoss} Klid)`
        : ` · Záchrana VUL neuspěla (${saveTotal} vs DC ${intent.saveDc}, -${calmLoss} Klid)`;
    }

    const extraNotes = [
      wasEmpowered ? 'posílený skok (+3 HP)' : '',
      disrupted ? 'těžký úder narušen!' : '',
      intent.cloudsVision ? 'výhled zakalen' : '',
    ]
      .filter(Boolean)
      .join(' · ');

    pushFx(state, {
      id: state.nextLogId,
      target: target.id,
      text: `-${dmg} HP`,
      tone: intent.kind === 'curse' ? 'fear' : 'hit',
      shake: isOpportunityAttack ? 6 : 8,
      hitFlash: true,
    });
    appendLog(
      state,
      'warning',
      `${isOpportunityAttack ? 'Příležitostný útok! ' : ''}${enemy.name}: ${intent.label} → ${target.name} utrpěl ${dmg} HP!${extraNotes ? ` (${extraNotes})` : ''}${saveNote}`,
      `${modTag ? modTag + ' · ' : ''}d20: ${d20}+${enemy.atkBonus}=${total} vs AC ${effectiveAc}`
    );
  } else {
    appendLog(
      state,
      'roll',
      `${isOpportunityAttack ? 'Příležitostný útok! ' : ''}${enemy.name} ${gendered(enemy,'zaútočil','zaútočila')} (${intent.label}), ale ${target.name} ránu vykryl!`,
      `${modTag ? modTag + ' · ' : ''}d20: ${d20}+${enemy.atkBonus}=${total} vs AC ${effectiveAc}`
    );
  }

  // Wolf howl empowers next heavy attack; consuming a heavy attack clears the buff
  if (wasEmpowered) {
    enemy.empoweredNextAttack = false;
  }
  if (!isOpportunityAttack && intent.empowersNextAttack) {
    enemy.empoweredNextAttack = true;
  }

  if (!isOpportunityAttack) {
    if(isSpider(enemy.sprite)&&state.party.player.hp>0){
      const supporters=spiderRound(state,enemy);
      for(const ally of supporters){
        if(state.party.player.hp<=0)break;
        const victim=state.party.havel.hp>0&&state.party.havel.hp>state.party.player.hp?state.party.havel:state.party.player;
        const ac=victim.ac+(victim.guarding?3:0)+getCalmModifiers(state.calm).acPenalty;
        const d20=roll(20),hit=attackHits(d20,d20+ally.atkBonus,ac);
        const damage=hit?Math.max(1,Math.floor((ally.sprite==='spider_mother'?3:1+roll(2))/(victim.guarding?2:1))):0;
        recordSpiderSupport(state,{enemy:{id:ally.id,sprite:ally.sprite,floor:ally.floor,x:ally.x,y:ally.y},intent:'quick',target:victim.id,hit,guarded:!!victim.guarding,opportunity:false});
        if(hit){victim.hp=Math.max(0,victim.hp-damage);pushFx(state,{id:state.nextLogId,target:victim.id,text:`-${damage} HP`,tone:'hit',shake:4,hitFlash:true});}
        appendLog(state,hit?'warning':'roll',`Útok skupiny: ${ally.name} ${hit?'kouše ('+damage+' HP)':'mine družinu'}.`,`d20: ${d20}+${ally.atkBonus} vs AC ${ac}`);
      }
    }
    if(state.party.player.hp>0)advanceCombatAid(state,enemy);
    if(state.party.player.hp>0&&(enemy.sprite==='wolf'&&intent.kind==='howl'||enemy.sprite==='giant_rat')&&callForAid(state,enemy))
      appendLog(state,'warning',`${enemy.name} volá dalšího tvora. Pokud je poblíž, začne se přibližovat za dvě kola.`);
    // Decrement prior clouded vision if this wasn't the turn that applied it
    if (!intent.cloudsVision && (state.visionCloudedTurns ?? 0) > 0) {
      state.visionCloudedTurns = Math.max(0, (state.visionCloudedTurns ?? 0) - 1);
    }
    state.party.player.guarding = false;
    state.party.havel.guarding = false;
    tickEnemyConditions(enemy);
    enemy.intentIndex = chooseNextEnemyIntentIndex(enemy, state);
    enemy.aiTurns = (enemy.aiTurns ?? 0) + 1;
    enemy.lastActionWasAttack = true;
    state.actedThisRound = { player: false, havel: false };
    if (state.initiative) state.initiative.round += 1;
  }

  if(enemy.roam?.retreatWound&&!enemy.defeated)rememberEnemyRoam(state,enemy,{x:enemy.roam.homeX,y:enemy.roam.homeY},enemy.roam.investigation);
  if (state.party.havel.hp <= 0) rollDeathSave(state, roll);
  if (state.injuryDays > 0) return;

  // Without the Scribe the expedition is over
  if (state.party.player.hp <= 0) {
    state.mode = 'gameover';
    state.outcome = 'defeat';
    state.injuryDays = roll(2);
    state.activeEnemyId = null;
    state.initiative = null;
    appendLog(
      state,
      'warning',
      state.party.havel.hp > 0
        ? 'Klesl jsi k zemi. Havel tě v poslední chvíli odtáhl nahoru a sám skončil v Infirmariu.'
        : 'Oba leží v hlubinách. Našli vás bratři a odnesli do Infirmaria.'
    );
  }
}

/** The turn he falls only starts the count; from the next one on he rolls each round. Three failures = the Infirmarium. */
function rollDeathSave(state: GameState, roll: RollFn): void {
  const havel = state.party.havel;
  if (!state.deathSaves) {
    state.deathSaves = { successes: 0, failures: 0 };
    appendLog(state, 'warning', 'Havel padl! Postaví ho obvaz, jinak každé kolo hází o život.');
    return;
  }
  if (state.deathSaves.successes >= 3) return;
  const d20 = roll(20);
  if (d20 === 20) {
    state.deathSaves = null;
    havel.hp = 1;
    appendLog(state, 'combo', 'Havel zatnul zuby a vstal (1 HP)!', 'Záchrana proti smrti d20: 20');
    return;
  }
  if (d20 >= 10) state.deathSaves.successes += 1;
  else state.deathSaves.failures += d20 === 1 ? 2 : 1;
  const { successes, failures } = state.deathSaves;
  const badge = `Záchrana proti smrti d20: ${d20} · úspěchy ${Math.min(3, successes)}/3, neúspěchy ${Math.min(3, failures)}/3`;
  if (failures >= 3) {
    state.injuryDays = roll(2);
    state.mode = 'gameover';
    state.outcome = 'defeat';
    state.activeEnemyId = null;
    state.initiative = null;
    appendLog(state, 'warning', `Havel je těžce raněn. Vlečeš ho nahoru, do Infirmaria půjde na ${state.injuryDays === 1 ? '1 den' : '2 dny'}.`, badge);
  } else if (successes >= 3) {
    appendLog(state, 'narrative', 'Havel leží, ale dýchá klidně. Z nejhoršího je venku.', badge);
  } else {
    appendLog(state, d20 >= 10 ? 'roll' : 'warning', d20 >= 10 ? 'Havel se drží.' : 'Havel ztrácí krev.', badge);
  }
}

export const hasPickaxe=(s:GameState)=>['iron_pickaxe','stone_pickaxe','worn_iron_pickaxe'].some(id=>bagCount(s,id as ItemId)>0);
export function objectiveCleared(state:GameState):boolean{
 const guards=state.enemies.filter(e=>e.guardsObjective==='carbunculus'||e.guardian===true);
 return guards.length>0&&guards.every(e=>e.defeated);
}
/** The short way home by the sealed gate. For now anybody may take it; later it is to cost a formula. */
export function returnByGate(state:GameState):GameState{
  if(state.mode!=='playing'||state.activeEnemyId||state.party.player.hp<=0)return state;
  const at=getFrontCoords(state);
  if(getTileAt(state,state.floor,at.x,at.y)?.kind!=='sealed_deep')return state;
  const next=cloneState(state),dest=HOME_POS.preview;
  delete next.explorationSmoke;delete next.slingReady;delete next.rangedEnemyId;delete next.fromDesk;delete next.yard;
  next.floor=MONASTERY_FLOOR;next.x=dest.x;next.y=dest.y;next.dir=arrivalDirection(next,dest.dir);
  next.activeInscription=null;next.activeContainerId=null;next.visionCloudedTurns=0;
  syncWorldEnemies(next);revealAround(next,next.floor,dest.x,dest.y);
  appendLog(next,'narrative','Kříž na bráně tě hřál do dlaně. Když jsi ji odtáhl, stál jsi ve Foculu.');
  return next;
}

/** For testing: whoever set out from the desk may come back to it from the Journal.
 * For the time being the way is open from anywhere on the surface as well, set out from the desk or not. */
export const canReturnToDesk=(state:GameState)=>(!!state.fromDesk||state.floor===PRECINCT)&&state.mode==='playing'&&!state.activeEnemyId&&
  state.floor!==MONASTERY_FLOOR&&state.party.player.hp>0;
export function returnToDesk(state:GameState):GameState{
  if(!canReturnToDesk(state))return state;
  const next=cloneState(state);
  delete next.explorationSmoke;delete next.slingReady;delete next.rangedEnemyId;delete next.fromDesk;delete next.yard;delete next.ice;delete next.dive;
  const desk=cellaSlot(next.floors[MONASTERY_FLOOR]?.cellaLayout,'desk');
  next.floor=MONASTERY_FLOOR;next.x=desk.x;next.y=desk.y;next.dir=desk.face;
  next.activeInscription=null;next.activeContainerId=null;next.visionCloudedTurns=0;
  leaveWorld(next);
  syncWorldEnemies(next);revealAround(next,next.floor,next.x,next.y);
  appendLog(next,'narrative','Zase sedíš u stolu ve své cele.');
  return reconcileFriendlyCat(next,state);
}

export function finishExpeditionReturn(state:GameState):GameState{
 if(state.mode!=='playing'||state.floor!==MONASTERY_FLOOR||!state.expeditionStarted||state.activeEnemyId||state.party.player.hp<=0)return state;
 const next=cloneState(state);next.mode='gameover';
 next.outcome=state.objectiveReached&&objectiveCleared(state)?'victory':'retreat';
 next.activeEnemyId=null;next.initiative=null;
 appendLog(next,'narrative','Vrátil ses živý do Foculu. Výprava byla zaznamenána.');
 if(hasGift(next.catBond,'coin')&&!next.catBond!.locked){next.grose+=8;appendLog(next,'loot',`${next.catBond!.name} ti nechala na polštáři 8 grošů. Neptej se čích.`);}
 return next;
}
export function finishExpeditionVictory(state:GameState):GameState{
 if(!state.objectiveReached||!objectiveCleared(state))return state;
 return finishExpeditionReturn(state);
}

// ═════════════════════════════════════════════════════════════════════════════
// FOCULUS & COQUINA (Monastery Upper Hall · Floor -1)
// ═════════════════════════════════════════════════════════════════════════════

/** Same game, same dungeon and enemies; a new-run entry point in the added monastery hall. */
export function createMonasteryVisit(seed = 1465): GameState {
  const next = createInitialGameState(seed, true);
  next.expeditionStarted=false;
  const p = HOME_POS.preview;
  delete next.explorationSmoke;next.floor = MONASTERY_FLOOR;
  next.x = p.x;
  next.y = p.y;
  next.dir = p.dir;
  next.logs = [];
  next.nextLogId = 1;
  revealAround(next, next.floor, p.x, p.y);
  appendLog(
    next,
    'narrative',
    'Foculus. Krb hřeje, z kuchyně se ozývá práce. Moravský poklop na západě vede do starých sklepů, schody na jihu do háje.'
  );
  return reconcileFriendlyCat(next);
}

/** The troughs as Scriptorium keeps them, and what it says to the last action. It takes the herb and the rag for a bandage
 * and remembers that; the bandage itself comes into the bag here, once, even if an earlier answer got lost. */
export function receiveLinkedGarden(state: GameState, garden: WinterGarden, text = ''): GameState {
  const old = state.monastery.garden;
  if (state.mode === 'gameover' || (!text && JSON.stringify(old) === JSON.stringify(garden))) return state;
  const next = cloneState(state);
  next.monastery.garden = garden;
  if (garden.prep?.done && !old?.prep?.done) changeBag(next, 'bandage', 1);
  if (text) appendLog(next, 'narrative', text);
  return next;
}

/** Only available at the currently inspected real fixture. No remote state or resource transfer. */
export function performHomeAction(state: GameState, action: HomeAction): GameState {
  if (state.floor !== MONASTERY_FLOOR || state.mode !== 'playing' || state.activeEnemyId) return state;
  const fixture = facingHomeFacility(state);
  if (!fixture || fixture !== state.activeInscription?.facility) return state;
  const current = state.monastery;
  const next = cloneState(state);
  const h = next.monastery;
  let message = '';

  switch (action.kind) {
    case 'take':
    case 'giveBack': {
      const id = action.item;
      // The axe standing by the stove is the cabinet's own, taken and returned the same way
      const standing = fixture === 'stove' && id === 'axe' && axeByStove(state.floors[MONASTERY_FLOOR]);
      if (!standing && (!isCabinet(fixture) || !CABINET_STOCK[fixture].includes(id))) return state;
      if (action.kind === 'take') {
        if (!fitsInBag(state, [{ item: id, amount: 1 }])) return state;
        lend(next, id);
        message = (standing ? 'Od kamen: ' : 'Ze skříně: ') + itemName(id) + '.';
      } else {
        if (!lentCount(state, id) || !bagCount(state, id)) return state;
        takeBack(next, id);
        message = (standing ? 'Zpátky ke kamnům: ' : 'Zpátky do skříně: ') + itemName(id) + '.';
      }
      break;
    }
    case 'study': {
      const item = fixture === 'bookshelf' ? containerItems('cella').find((i) => i.id === action.item) : undefined;
      if (!item?.study || studied(state, item) || !bookShown(state.floors[MONASTERY_FLOOR], item.id)) return state;
      next.aranea = 2;
      message = 'Prostudoval jsi ' + item.title + '. Formule Aranea má 2. úroveň.';
      break;
    }
    case 'stove': {
      if (fixture !== 'stove') return state;
      const stove = h.stove ?? coldStove();
      const done = useStove(next, stove, action.op);
      if (!done) return state;
      h.stove = stove;
      message = done;
      break;
    }
    case 'fuel': {
      if (fixture !== 'hearth' || current.stock[action.fuel] < 1 || current.fuel >= HOME_FUEL_MAX) return state;
      h.stock[action.fuel]--;
      h.fuel = Math.min(HOME_FUEL_MAX, h.fuel + FUEL_SECONDS[action.fuel]);
      message = 'Přiloženo: ' + FUEL_LABEL[action.fuel] + '.';
      break;
    }
    case 'sweep':
      if (
        fixture !== 'hearth' ||
        (current.lastSweep !== null && current.time - current.lastSweep < 86400) ||
        (current.fuel === 0 && current.lastSweep === null)
      ) {
        return state;
      }
      h.lastSweep = h.time;
      h.stock.ash += 4;
      h.stock.carbonBlack += 4;
      message = 'Vymetl jsi 4 dávky popela a 4 sazí.';
      break;
    case 'window':
      if (fixture === 'gardenWindow') {
        h.gardenWindowOpen = h.gardenWindowOpen === false;
        message = h.gardenWindowOpen ? 'Otevřel jsi okno do zahrady.' : 'Zavřel jsi okno do zahrady.';
        break;
      }
      if (fixture === 'cellaWindow') {
        h.cellaWindowOpen = h.cellaWindowOpen === false;
        message = h.cellaWindowOpen ? 'Otevřel jsi okenice v cele.' : 'Zavřel jsi okenice v cele.';
        break;
      }
      if (fixture !== 'window') return state;
      h.windowOpen = !h.windowOpen;
      message = h.windowOpen ? 'Otevřel jsi okenici.' : 'Zavřel jsi okenici.';
      break;
    case 'candle':
      if (fixture !== 'hearth') return state;
      h.candleLit = !h.candleLit;
      message = h.candleLit ? 'Svíce na římse hoří.' : 'Svíce na římse zhasla.';
      break;
    case 'incense':
      if (fixture !== 'incense' || h.stock.incense < 1 || h.incenseUntil > h.time) return state;
      h.stock.incense--;
      h.incenseUntil = h.time + 600;
      message = 'Rozžhavil jsi kadidelnici.';
      break;
    case 'wait':
      if (fixture === 'window' || fixture === 'gardenWindow' || fixture === 'gossip' || fixture === 'abbotTable' || fixture === 'refectoryTable' || fixture === 'pulpit') return state;
      advanceMonastery(h, action.seconds);
      message = 'Čas v klášteře pokročil o ' + action.seconds / 60 + ' min.';
      break;
    case 'rest': {
      if (fixture !== 'hearth' && fixture !== 'bench' && fixture !== 'bed') return state;
      // The bed is in the Cella, which has its own stove; the hearth is the Foculus' own
      const warmth = fixture === 'bed' ? cellaWarmth(stoveLit(h.stove), h.fuel > 0) : h.fuel > 0;
      const rested = restParty(next, fixture === 'bed' ? 'Cella · na lůžku' : 'Foculus · u krbu', warmth);
      if (rested === next) return state;
      advanceMonastery(rested.monastery, 3600);
      return rested;
    }
    case 'start': {
      const d = JOB_DEFS[action.job];
      if (d.facility !== fixture || !canStartJob(h, action.job)) return state;
      for (const [k, n] of Object.entries(d.inputs)) h.stock[k as keyof HomeStock] -= n!;
      h.jobs.push({ id: action.job, readyAt: h.time + d.duration, collected: false });
      message = 'Připravil jsi dávku: ' + d.label + '.';
      break;
    }
    case 'collect': {
      const d = JOB_DEFS[action.job];
      const j = h.jobs.find((job) => job.id === action.job && !job.collected);
      if (d.facility !== fixture || !j || j.readyAt > h.time) return state;
      j.collected = true;
      h.stock[d.output]++;
      message = 'Hotovo: ' + d.label + '.';
      break;
    }
    case 'sow':
    case 'water':
    case 'harvest': {
      const index = troughIndex(state.x, state.y);
      const done = fixture === 'trough' && index !== null && h.garden && !h.garden.linked ? tendTrough(h.garden, index, h.time, action) : null;
      if (!done) return state;
      message = done;
      break;
    }
    case 'prepare':
      if (fixture !== 'herbShelf' || !h.garden || !prepareBandage(h.garden, action.from)) return state;
      changeBag(next, 'bandage', 1);
      message = 'Připravil jsi obvaz: ' + PREPARATIONS[action.from] + ' a čistý hadr.';
      break;
    case 'setOut': {
      // The word is asked for on the screen; here only the desk and a living party count
      if (fixture !== 'desk' || next.party.player.hp <= 0 || !cellaHas(next.floors[MONASTERY_FLOOR], 'trips')) return state;
      // The portal stands behind the split wall: setting out opens it, so the way back cannot trap anyone
      next.world.breached = true;
      descend(next);
      const wall = next.floors[SANCTUM.floor]?.tiles[BREACH.y]?.[BREACH.x];
      if (wall?.kind === 'breachable_wall') next.floors[SANCTUM.floor].tiles[BREACH.y][BREACH.x] = { kind: 'floor' };
      delete next.explorationSmoke;
      next.activeInscription = null;
      next.activeContainerId = null;
      next.expeditionStarted = true;
      next.fromDesk = true;
      next.floor = DESK_OUT.floor;
      next.x = DESK_OUT.x;
      next.y = DESK_OUT.y;
      next.dir = arrivalDirection(next, DESK_OUT.dir);
      syncWorldEnemies(next);
      revealAround(next, next.floor, next.x, next.y);
      message = 'Zavřel jsi Knihu zakázek a stojíš v jeskyni u Útočiště. Zpátky se dostaneš z Deníku.';
      break;
    }
    case 'toYard': {
      // The training ground on the garth; the word is asked on the screen, the way back is the desk's own
      if (fixture !== 'desk' || next.party.player.hp <= 0 || !cellaHas(next.floors[MONASTERY_FLOOR], 'trips')) return state;
      delete next.explorationSmoke;
      next.activeInscription = null;
      next.activeContainerId = null;
      next.fromDesk = true;
      next.yard = true;
      next.floor = PRECINCT;
      next.x = YARD_ENTRY.x;
      next.y = YARD_ENTRY.y;
      next.dir = arrivalDirection(next, YARD_ENTRY.dir);
      syncWorldEnemies(next);
      revealAround(next, next.floor, next.x, next.y);
      message = 'Stojíš na cvičišti v rajském dvoře. Schody a hrany fungují v RT 3D. Zpátky se dostaneš z Deníku.';
      break;
    }
  }
  appendLog(next, 'narrative', message);
  return next;
}

// ═════════════════════════════════════════════════════════════════════════════
// REAL-TIME 3D D&D 5e COMBAT RESOLVERS (Ultima Underworld II Fork)
// Pure deterministic resolvers that reuse every D&D rule, morale, loot & audio trace.
// ═════════════════════════════════════════════════════════════════════════════

export type RealtimeStrikeStyle = MeleeAttackMode | 'slash' | 'bash';

export interface RealtimeMeleeTarget {
  enemyId: string;
  distance: number;
  flanking?: boolean;
  enemyWindingUp?: boolean;
}

export interface RealtimeMeleeHitResult {
  enemyId: string;
  hit: boolean;
  crit: boolean;
  damage: number;
  interrupted: boolean;
  staggered: boolean;
  killed: boolean;
  comboLabel: string;
}

export interface RealtimeMeleeResolution {
  state: GameState;
  hits: RealtimeMeleeHitResult[];
  sound: 'hit' | 'crit' | 'miss' | 'combo';
}

const STRIKE_STYLE_LABELS: Record<RealtimeStrikeStyle, string> = {
  slash: 'Sek',
  bash: 'Drtivý úder',
  thrust: 'Bodnutí',
  overhead: MELEE_MODE_SPECS.overhead.label,
  slash_left: MELEE_MODE_SPECS.slash_left.label,
  slash_right: MELEE_MODE_SPECS.slash_right.label,
  underhand: MELEE_MODE_SPECS.underhand.label,
};

/**
 * Resolves Havel's Ultima Underworld II real-time 3D directional swing with full D&D 5e math.
 * - `slash`: wide horizontal arc, balanced reach & damage, can cleave 2 foes at high charge.
 * - `bash`: overhead smash, +2 damage, interrupts winding-up enemies & staggers (unbalanced).
 * - `thrust`: fast precision lunge, +2 hit, 2x Sneak/Precision strike vs blinded or flanked foes.
 */
export function resolveRealtimeMeleeStrike(
  state: GameState,
  style: RealtimeStrikeStyle,
  chargeRatio: number,
  targets: RealtimeMeleeTarget[],
  customRoll?: RollFn,
  comboCount = 1
): RealtimeMeleeResolution {
  if (state.mode !== 'playing' || state.party.havel.hp <= 0) {
    return { state, hits: [], sound: 'miss' };
  }
  const clampedCharge = Math.max(0, Math.min(1, chargeRatio));
  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  const tired = fatiguePenalty(state);
  survivalEffort(next, 'fight');

  if (targets.length === 0) {
    return { state: next, hits: [], sound: 'miss' };
  }

  const havel = next.party.havel;
  const weapon = havel.gear.weapon ? itemDef(havel.gear.weapon) : null;
  const weaponDamage = weapon?.damage ?? BARE_HANDS;
  const darkPenalty = !getLocationInfo(next).isOutdoors && effectiveLight(next) <= 0;
  const calmMod = getCalmModifiers(next.calm);
  const clouded = (next.visionCloudedTurns ?? 0) > 0;
  const partyDisadv = darkPenalty || calmMod.disadvantage || clouded;

  // Ultima Underworld II charge tiers: quick (<0.35), solid (0.35..0.79), full power (>=0.80)
  const chargeDmgMult = clampedCharge >= 0.8 ? 1.35 : clampedCharge >= 0.35 ? 1.0 : 0.7;
  const chargeHitBonus = clampedCharge >= 0.8 ? 2 : clampedCharge >= 0.35 ? 1 : 0;
  const directional = style !== 'slash' && style !== 'bash';
  const spec = MELEE_MODE_SPECS[directionMode(style)];
  const styleHitBonus = style === 'thrust' ? 2 : spec.breaksGuard ? -1 : 0;
  const styleDmgBonus = !directional && style === 'bash' ? 2 : 0;
  const comboMult = 1 + Math.min(.3, Math.max(0, comboCount - 1) * .12);
  let hitCount = 0;
  const chargeTag = clampedCharge >= 0.8 ? 'Plný rozmach' : clampedCharge >= 0.35 ? 'Rozmach' : 'Rychlý';

  const hits: RealtimeMeleeHitResult[] = [];
  let bestSound: 'hit' | 'crit' | 'miss' | 'combo' = 'miss';

  const seen = new Set<string>();
  for (const t of targets) {
    if (directional && hitCount >= spec.maxTargets) break;
    if (seen.has(t.enemyId)) continue;
    seen.add(t.enemyId);
    const enemy = next.enemies.find((e) => e.id === t.enemyId && !isCellaFriend(e) && !e.defeated && e.floor === next.floor);
    if (!enemy || isCaged(next,enemy)) continue;
    if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if(provokeStoneGiant(next,enemy))appendLog(next,'warning','Kamenný obr se probouzí!');
    if (provokeSpiderBrood(next, enemy)) {
      appendLog(next, 'warning', 'Pavoučí matka se rozzuřila a brání kokon!');
    }

    const isBlinded = enemy.conditions.includes('blinded');
    const isUnbalanced = enemy.conditions.includes('unbalanced');
    const hasAdv = isBlinded || isUnbalanced || enemy.conditions.includes('frightened') || Boolean(t.flanking);
    const mode = resolveRollMode(hasAdv, partyDisadv);
    const d20 = rollD20Mode(roll, mode).value;
    const modTag = formatRollModeTag(mode);
    const atkBonus = havel.stats.sil + 2 + (weapon?.hit ?? 0) + chargeHitBonus + styleHitBonus + calmMod.attackBonus + tired;
    const total = d20 + atkBonus;
    const badge = `${STRIKE_STYLE_LABELS[style]} · ${modTag ? modTag + ' · ' : ''}d20: ${d20}${atkBonus >= 0 ? '+' : ''}${atkBonus}=${total} vs AC ${enemy.ac}`;

    if (d20 !== 1 && (d20 === 20 || total >= enemy.ac)) {
      const baseDie = roll(weaponDamage.die) + havel.stats.sil + weaponDamage.bonus + styleDmgBonus;
      let rawDmg = Math.max(1, Math.round(baseDie * (directional ? spec.damageMul * (1 + clampedCharge * .35) * comboMult * (hitCount === 0 ? 1 : .82) : chargeDmgMult)));
      hitCount++;
      if (d20 === 20) rawDmg += roll(weaponDamage.die);

      let comboLabel = '';
      let interrupted = false;
      let staggered = false;

      if (isBlinded || (style === 'thrust' && t.flanking && clampedCharge >= 0.5)) {
        rawDmg = Math.round(rawDmg * BLINDED_DAMAGE_MULT);
        comboLabel = style === 'thrust' ? 'ZÁKEŘNÉ BODNUTÍ (2×)' : 'ZÁKEŘNÝ ZÁSAH';
      } else if (isUnbalanced) {
        rawDmg += UNBALANCED_DAMAGE_BONUS;
        comboLabel = 'PRŮRAZ ZBROJÍ';
      }

      if (directional ? (spec.tripsTarget || spec.breaksGuard || (t.enemyWindingUp && clampedCharge >= .4)) : (style === 'bash' && (t.enemyWindingUp || clampedCharge >= .72))) {
        setEnemyCondition(enemy, 'unbalanced', 2);
        staggered = true;
        if (t.enemyWindingUp) {
          interrupted = true;
          comboLabel = comboLabel || 'PŘERUŠENÍ ÚTOKU';
        }
      }

      const mitigated = computeDamageAgainstEnemy(rawDmg, enemy, weaponDamage.type);
      const dmg = mitigated.damage;
      enemy.hp = Math.max(0, enemy.hp - dmg);

      if (isBlinded) removeEnemyCondition(enemy, 'blinded');
      else if (isUnbalanced) {
        removeEnemyCondition(enemy, 'unbalanced');
        setEnemyCondition(enemy, 'bleeding', BLEED_TURNS);
      }

      // A fresh directional trip/guard break must survive consumption of a pre-existing unbalanced condition.
      if (directional && staggered) setEnemyCondition(enemy, 'unbalanced', 2);
      const killed = enemy.hp <= 0;
      const curSound: 'hit' | 'crit' | 'combo' = comboLabel ? 'combo' : d20 === 20 ? 'crit' : 'hit';
      if (curSound === 'combo' || (curSound === 'crit' && bestSound !== 'combo') || (curSound === 'hit' && bestSound === 'miss')) {
        bestSound = curSound;
      }

      pushFx(next, {
        id: next.nextLogId,
        target: 'enemy',
        text: comboLabel ? `-${dmg} · ${comboLabel}!` : mitigated.resisted ? `-${dmg} HP (Odolnost)` : `-${dmg} HP`,
        tone: comboLabel ? 'combo' : d20 === 20 ? 'crit' : 'hit',
        shake: comboLabel ? 11 : d20 === 20 ? 10 : clampedCharge >= 0.8 ? 7 : 4,
        hitFlash: true,
      });

      appendLog(
        next,
        comboLabel ? 'combo' : 'combat',
        comboLabel
          ? `${comboLabel}! ${havel.name} (${STRIKE_STYLE_LABELS[style]}, ${chargeTag}) zasáhl ${enemy.name} za ${dmg} HP!`
          : mitigated.resisted
            ? `${STRIKE_STYLE_LABELS[style]} prošel mlhou jen za ${dmg} HP — použij stříbro nebo modlitbu [7].`
            : `${havel.name} (${STRIKE_STYLE_LABELS[style]} · ${chargeTag}) zasáhl ${enemy.name} za ${dmg} HP.`,
        badge
      );

      if (killed) {
        grantEnemyResolutionRewards(next, enemy, 'killed');
        if (next.deathSaves && !next.enemies.some((e) => !isCellaFriend(e) && !e.defeated && e.floor === next.floor && Math.hypot(e.x - next.x, e.y - next.y) <= 4)) {
          liftHavel(next);
        }
      } else {
        checkMoraleAfterPlayerAttack(next, enemy, dmg, roll);
      }

      hits.push({ enemyId: enemy.id, hit: true, crit: d20 === 20, damage: dmg, interrupted, staggered, killed, comboLabel });
    } else {
      if (d20 !== 1) recordEnemyDefenseSound(next);
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Mimo!', tone: 'miss', shake: 1, hitFlash: false });
      appendLog(next, 'roll', `${havel.name}: ${STRIKE_STYLE_LABELS[style]} minul kryt ${enemy.name}.`, badge);
      hits.push({ enemyId: enemy.id, hit: false, crit: false, damage: 0, interrupted: false, staggered: false, killed: false, comboLabel: '' });
    }
  }

  return { state: next, hits, sound: bestSound };
}

export interface RealtimeEnemyStrikeResult {
  state: GameState;
  outcome: 'parried' | 'dodged' | 'blocked' | 'hit' | 'miss';
  damage: number;
  targetId: 'havel' | 'player';
}

/**
 * Resolves a single real-time 3D enemy attack after its wind-up telegraph completes.
 * Supports spatial dodge (player stepped out of 3D reach), timed Perfect Parry (0 dmg + stagger),
 * active Shield Block (+3 AC, 50% dmg), and all D&D intent effects (calm, light drain, curse).
 */
export function resolveRealtimeEnemyStrike(
  state: GameState,
  enemyId: string,
  defense: { blocking: boolean; perfectParry: boolean; dodged: boolean },
  customRoll?: RollFn
): RealtimeEnemyStrikeResult {
  const baseEnemy = state.enemies.find((e) => e.id === enemyId && !isCellaFriend(e) && !e.defeated && e.floor === state.floor);
  if (state.mode !== 'playing' || !baseEnemy || isDormantStoneGiant(baseEnemy) || dormantWinged(baseEnemy)) {
    return { state, outcome: 'miss', damage: 0, targetId: 'havel' };
  }

  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  const enemy = next.enemies.find((e) => e.id === enemyId)!;
  const intent = getEnemyCurrentIntent(enemy);
  const target = chooseEnemyTarget(enemy, next, intent);

  // Spatial Dodge: player physically stepped/strafed outside 3D weapon reach!
  if (defense.dodged) {
    enemy.intentIndex = chooseNextEnemyIntentIndex(enemy, next);
    enemy.aiTurns = (enemy.aiTurns ?? 0) + 1;
    enemy.lastActionWasAttack = true;
    pushFx(next, { id: next.nextLogId, target: 'player', text: 'Uskočil jsi!', tone: 'heal', shake: 0, hitFlash: false });
    appendLog(next, 'roll', `${enemy.name} ${gendered(enemy,'promáchl','promáchla')} (${intent.label}) — družina včas ustoupila z dosahu.`);
    return { state: next, outcome: 'dodged', damage: 0, targetId: target.id };
  }

  // Timed Perfect Parry: shield lifted right as blow lands -> 0 DMG + enemy staggered (unbalanced)!
  const hasShield = hasMeleeShield(next);
  const weaponParry = !hasShield && canWeaponParry(next);
  if (defense.perfectParry && (hasShield || weaponParry) && intent.kind !== 'curse' && intent.kind !== 'howl') {
    setEnemyCondition(enemy, 'unbalanced', 2);
    enemy.empoweredNextAttack = false;
    enemy.intentIndex = chooseNextEnemyIntentIndex(enemy, next);
    enemy.aiTurns = (enemy.aiTurns ?? 0) + 1;
    recordEnemyAttackSound(next, {
      enemy: { id: enemy.id, sprite: enemy.sprite, ...(enemy.look && { look: enemy.look }), floor: enemy.floor, x: enemy.x, y: enemy.y },
      intent: intent.kind,
      target: target.id,
      hit: false,
      guarded: true,
      opportunity: false,
    });
    pushFx(next, { id: next.nextLogId, target: 'havel', text: 'DOKONALÝ KRYT! · Rozhozen', tone: 'combo', shake: 5, hitFlash: false });
    appendLog(next, 'combo', `Dokonalé vykrytí ${hasShield ? 'štítem' : 'zbraní'}! ${enemy.name} ${gendered(enemy,'ztratil','ztratila')} rovnováhu a je ${gendered(enemy,'odkrytý','odkrytá')} pro protiúder!`);
    return { state: next, outcome: 'parried', damage: 0, targetId: target.id };
  }

  // Standard D&D 5e resolution with Active Shield Block
  const guarding = defense.blocking && (hasShield || weaponParry);
  const guardName = hasShield ? 'štítem' : 'zbraní';
  const calmMod = getCalmModifiers(next.calm);
  const effectiveAc = target.ac + (guarding ? (hasShield ? 3 : 2) : 0) + calmMod.acPenalty;
  const atkMode = getEnemyAttackRollMode(enemy, next);
  const d20 = rollD20Mode(roll, atkMode).value;
  const modTag = formatRollModeTag(atkMode);
  const total = d20 + enemy.atkBonus;
  const landed = attackHits(d20, total, effectiveAc);

  const wasEmpowered = Boolean(enemy.empoweredNextAttack && intent.kind === 'heavy');
  const disrupted = Boolean(intent.disruptable) && (enemy.conditions.includes('blinded') || enemy.conditions.includes('unbalanced'));

  recordEnemyAttackSound(next, {
    enemy: { id: enemy.id, sprite: enemy.sprite, ...(enemy.look && { look: enemy.look }), floor: enemy.floor, x: enemy.x, y: enemy.y },
    intent: intent.kind,
    target: target.id,
    hit: landed,
    guarded: guarding,
    opportunity: false,
  });

  let outcome: 'blocked' | 'hit' | 'miss' = 'miss';
  let dmg = 0;

  if (landed) {
    const [minD, maxD] = intent.damageRange;
    const rollZeroBased = Math.max(0, Math.min(99, roll(100) - 1));
    dmg = Math.max(minD, Math.min(maxD, minD + Math.floor((rollZeroBased / 100) * (maxD - minD + 1))));
    if (wasEmpowered) dmg += 3;
    if (disrupted) dmg = Math.max(1, Math.floor(dmg * 0.5));
    if (guarding) dmg = Math.max(1, hasShield ? Math.floor(dmg * .5) : Math.round(dmg * .58));
    target.hp = Math.max(0, target.hp - dmg);
    outcome = guarding ? 'blocked' : 'hit';

    if (intent.lightDrain) next.torchFuel = Math.max(0, next.torchFuel - intent.lightDrain);
    if (intent.cloudsVision) next.visionCloudedTurns = 1;

    let saveNote = '';
    if (intent.calmLoss && intent.saveDc) {
      const saveTotal = roll(20) + next.party.player.stats.vul + calmMod.saveBonus;
      const saved = saveTotal >= intent.saveDc;
      const calmLoss = saved ? Math.max(2, Math.floor(intent.calmLoss / 2)) : intent.calmLoss;
      next.calm = Math.max(0, next.calm - calmLoss);
      saveNote = saved
        ? ` · Záchrana VUL OK (-${calmLoss} Klid)`
        : ` · Záchrana VUL neuspěla (-${calmLoss} Klid)`;
    }

    pushFx(next, {
      id: next.nextLogId,
      target: target.id,
      text: guarding ? `-${dmg} HP (Kryt ${guardName})` : `-${dmg} HP`,
      tone: intent.kind === 'curse' ? 'fear' : guarding ? 'heal' : 'hit',
      shake: guarding ? 4 : 8,
      hitFlash: !guarding,
    });
    appendLog(
      next,
      guarding ? 'roll' : 'warning',
      `${enemy.name}: ${intent.label} → ${target.name} ${guarding ? `zkrotil ránu ${guardName} (-${dmg} HP)` : `utrpěl ${dmg} HP!`}${saveNote}`,
      `${modTag ? modTag + ' · ' : ''}d20: ${d20}+${enemy.atkBonus}=${total} vs AC ${effectiveAc}`
    );
  } else {
    outcome = guarding ? 'blocked' : 'miss';
    pushFx(next, { id: next.nextLogId, target: target.id, text: guarding ? `Vykryto ${guardName}!` : 'Mimo!', tone: 'heal', shake: guarding ? 2 : 0, hitFlash: false });
    appendLog(
      next,
      'roll',
      `${enemy.name} ${gendered(enemy,'zaútočil','zaútočila')} (${intent.label}), ale ${target.name} ránu ${guarding ? 'vykryl '+guardName : 'odrazil'}!`,
      `${modTag ? modTag + ' · ' : ''}d20: ${d20}+${enemy.atkBonus}=${total} vs AC ${effectiveAc}`
    );
  }

  if (wasEmpowered) enemy.empoweredNextAttack = false;
  if (intent.empowersNextAttack) enemy.empoweredNextAttack = true;
  if (!intent.cloudsVision && (next.visionCloudedTurns ?? 0) > 0) {
    next.visionCloudedTurns = Math.max(0, (next.visionCloudedTurns ?? 0) - 1);
  }

  enemy.intentIndex = chooseNextEnemyIntentIndex(enemy, next);
  enemy.aiTurns = (enemy.aiTurns ?? 0) + 1;
  enemy.lastActionWasAttack = true;

  if (next.party.havel.hp <= 0 && !next.deathSaves) {
    rollDeathSave(next, roll);
  }
  if (next.party.player.hp <= 0) {
    next.mode = 'gameover';
    next.outcome = 'defeat';
    next.injuryDays = roll(2);
    next.activeEnemyId = null;
    next.initiative = null;
    appendLog(
      next,
      'warning',
      next.party.havel.hp > 0
        ? 'Klesl jsi k zemi. Havel tě v poslední chvíli odtáhl nahoru a sám skončil v Infirmariu.'
        : 'Oba leží v hlubinách. Našli vás bratři a odnesli do Infirmaria.'
    );
  }

  return { state: next, outcome, damage: dmg, targetId: target.id };
}

export type RealtimeScribeActionId =
  | 'scribe_trip'
  | 'player_smoke'
  | 'player_bandage'
  | 'player_tonic'
  | 'player_torch'
  | 'player_tactic'
  | 'spell_lux'
  | 'spell_aqua'
  | 'spell_musca'
  | 'spell_aranea'
  | 'spell_vespertilio'
  | 'spell_monedula'
  | 'spell_glacies';

/**
 * Resolves Písař's real-time tactical cooldown skills against the focused/nearest 3D enemy
 * without requiring turn-based activeEnemyId lock.
 */
export function resolveRealtimeScribeAction(
  state: GameState,
  action: RealtimeScribeActionId,
  targetEnemyId: string | null,
  customRoll?: RollFn
): { state: GameState; ok: boolean; interrupted: boolean; sound: 'hit' | 'combo' | 'heal' | 'miss' } {
  if (state.mode !== 'playing' || action === 'spell_musca' || action === 'spell_aranea' || action === 'spell_vespertilio' || action === 'spell_monedula') return { state, ok: false, interrupted: false, sound: 'miss' };
  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  const enemy = targetEnemyId
    ? next.enemies.find((e) => e.id === targetEnemyId && !isCellaFriend(e) && !e.defeated && e.floor === next.floor) ?? null
    : null;
  const calmMod = getCalmModifiers(next.calm);
  const darkPenalty = !getLocationInfo(next).isOutdoors && effectiveLight(next) <= 0;
  const tired = fatiguePenalty(state);

  if (action === 'player_bandage') {
    if (bagCount(next, 'bandage') <= 0) return { state, ok: false, interrupted: false, sound: 'miss' };
    if (next.party.player.hp >= next.party.player.maxHp && next.party.havel.hp >= next.party.havel.maxHp && !next.deathSaves) {
      return { state, ok: false, interrupted: false, sound: 'miss' };
    }
    changeBag(next, 'bandage', -1);
    const target = moreWounded(next);
    const raised = target.id === 'havel' && target.hp <= 0;
    const heal = 8 + next.party.player.stats.duv;
    target.hp = Math.min(target.maxHp, target.hp + heal);
    if (raised) next.deathSaves = null;
    next.calm = Math.min(100, next.calm + 6);
    pushFx(next, { id: next.nextLogId, target: target.id, text: `+${heal} HP · Obvaz`, tone: 'heal', shake: 0, hitFlash: false });
    appendLog(
      next,
      raised ? 'combo' : 'narrative',
      raised ? `Stáhl jsi Havlovi ránu a postavil ho na nohy (+${heal} HP)!` : `Bylinným obvazem jsi ošetřil (${target.name} +${heal} HP, +6 Klid).`
    );
    return { state: next, ok: true, interrupted: false, sound: 'heal' };
  }

  if (action === 'player_tonic') {
    const drunk = drinkTonic(next);
    if (!drunk) return { state, ok: false, interrupted: false, sound: 'miss' };
    pushFx(next, { id: next.nextLogId, target: drunk.target.id, text: `+${drunk.healed} HP · Tonikum`, tone: 'heal', shake: 0, hitFlash: false });
    appendLog(next, 'narrative', `Tonikum síly se rozlilo v žilách (${drunk.target.name} +${drunk.healed} HP).`);
    return { state: next, ok: true, interrupted: false, sound: 'heal' };
  }

  if (action === 'spell_lux' || action === 'spell_aqua' || action === 'spell_glacies') {
    const id = action.slice(6) as SpellId;
    // Without a foe within reach the formula is spoken as in peace: a light, a blessed sip, ice on the pool.
    if (id === 'lux' || !enemy || Math.hypot(enemy.x - next.x, enemy.y - next.y) > SPELL_RANGE[id]) {
      const cast = castSpell(state, id);
      return cast === state ? { state, ok: false, interrupted: false, sound: 'miss' } : { state: cast, ok: true, interrupted: false, sound: 'heal' };
    }
    if (spellBlocker(state, id, enemy)) return { state, ok: false, interrupted: false, sound: 'miss' };
    if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if(provokeStoneGiant(next,enemy))appendLog(next,'warning','Kamenný obr se probouzí!');
    if (provokeSpiderBrood(next, enemy)) appendLog(next, 'warning', 'Pavoučí matka se rozzuřila a brání kokon!');
    const { interrupted } = spellAtFoe(next, id, enemy, roll);
    settleSpellKill(next, enemy);
    if(isStoneGiant(enemy)&&!enemy.defeated)rememberRangedWound(next,enemy);
    return { state: next, ok: true, interrupted, sound: 'combo' };
  }

  if (action === 'player_torch') {
    if (torchBlocker(next, undefined, true)) return { state, ok: false, interrupted: false, sound: 'miss' };
    lightTorch(next, undefined, true);
    return { state: next, ok: true, interrupted: false, sound: 'heal' };
  }

  if (action === 'player_smoke') {
    if (bagCount(next, 'smoke_pellet') <= 0) return { state, ok: false, interrupted: false, sound: 'miss' };
    changeBag(next, 'smoke_pellet', -1);
    // Blind target enemy and any other foe within 2.5 tiles of target (or player)
    const cx = enemy ? enemy.x : next.x;
    const cy = enemy ? enemy.y : next.y;
    let blindedCount = 0;
    for (const foe of next.enemies) {
      if (isCellaFriend(foe) || foe.defeated || foe.floor !== next.floor) continue;
      if (foe.id === enemy?.id || !isCaged(next, foe) && Math.hypot(foe.x - cx, foe.y - cy) <= 2.4) {
        setEnemyCondition(foe, 'blinded', 2);
        blindedCount++;
      }
    }
    pushFx(next, { id: next.nextLogId, target: 'enemy', text: blindedCount > 0 ? 'Oslepen dýmem!' : 'Dýmová clona', tone: 'combo', shake: 4, hitFlash: false });
    appendLog(
      next,
      'combo',
      blindedCount > 0
        ? `Hodil jsi sirnou dýmovou šišku! ${blindedCount === 1 && enemy ? enemy.name : `${blindedCount} protivníci`} oslepeni — Havlův úder teď platí dvojnásob!`
        : 'Hodil jsi sirnou dýmovou šišku do chodby.'
    );
    return { state: next, ok: true, interrupted: blindedCount > 0, sound: 'combo' };
  }

  if (!enemy) return { state, ok: false, interrupted: false, sound: 'miss' };

  if (action === 'scribe_trip') {
    if(provokeWinged(next,enemy))appendLog(next,'warning','Vyrušené zvíře se brání!');
  if(provokeStoneGiant(next,enemy))appendLog(next,'warning','Kamenný obr se probouzí!');
    const staff = next.party.player.gear.weapon;
    const mode = resolveRollMode(enemy.conditions.includes('blinded') || enemy.conditions.includes('frightened'), darkPenalty || calmMod.disadvantage || !staff);
    const d20 = rollD20Mode(roll, mode).value;
    const mod = next.party.player.stats.obr + 2 + (staff ? (itemDef(staff).hit ?? 0) : 0) + calmMod.attackBonus + tired;
    const total = d20 + mod;
    const badge = `Hůl d20: ${d20}${mod >= 0 ? '+' : ''}${mod}=${total} vs AC ${enemy.ac}`;
    if (d20 !== 1 && (d20 === 20 || total >= enemy.ac)) {
      setEnemyCondition(enemy, 'unbalanced', 2);
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Podražen!', tone: 'combo', shake: 5, hitFlash: false });
      appendLog(next, 'combo', `Podrazil jsi holí ${enemy.name}! Vrávorá a Havel má otevřeno pro Průraz zbrojí.`, badge);
      return { state: next, ok: true, interrupted: true, sound: 'combo' };
    }
    pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Vyhnul se holi', tone: 'miss', shake: 1, hitFlash: false });
    appendLog(next, 'roll', 'Poutnická hůl jen zametla dlažbu.', badge);
    return { state: next, ok: true, interrupted: false, sound: 'miss' };
  }

  // player_tactic (parley / intimidate_fire / exorcise)
  if(isStoneGiant(enemy))return {state,ok:false,interrupted:false,sound:'miss'};
  const meta = getTacticalActionMeta(enemy, next);
  if (meta.disabledReason) return { state, ok: false, interrupted: false, sound: 'miss' };
  const playerCha = next.party.player.stats.cha;
  const enemyMouMod = abilityMod(enemy.dnd.abilities.mou);

  if (meta.kind === 'parley') {
    if (enemy.moraleState === 'surrendering') {
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Kapitulace přijata!', tone: 'heal', shake: 0, hitFlash: false });
      appendLog(
        next,
        'combo',
        enemy.id === 'smuggler_vit'
          ? 'Přijal jsi Vítovu kapitulaci. „Pátá cihla na východní stěně, bratře…“ šeptl a zmizel ze sklepení.'
          : `${enemy.name} se ${gendered(enemy,'vzdal','vzdala')}. Přijal jsi a necháváš ${gendered(enemy,'ho','ji')} jít.`
      );
      grantEnemyResolutionRewards(next, enemy, 'spared');
      return { state: next, ok: true, interrupted: true, sound: 'heal' };
    }
    const hpRatio = enemy.hp / enemy.maxHp;
    const rolled = rollD20Mode(roll, resolveRollMode(hpRatio <= 0.45 || enemy.moraleState === 'shaken', calmMod.disadvantage));
    const total = rolled.value + playerCha + 1;
    const dc = hpRatio <= 0.4 ? 10 : hpRatio <= 0.65 ? 12 + enemyMouMod : 15 + enemyMouMod;
    const badge = `CHA d20: ${rolled.value}+${playerCha + 1}=${total} vs DC ${dc}`;
    if (total >= dc) {
      if (hpRatio <= 0.5 || enemy.moraleState === 'shaken') {
        pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Vzdal se!', tone: 'heal', shake: 0, hitFlash: false });
        appendLog(next, 'combo', `Tvůj pevný hlas zlomil odpor! ${enemy.name} ${gendered(enemy,'odhodil zbraň a ustoupil','odhodila zbraň a ustoupila')}.`, badge);
        grantEnemyResolutionRewards(next, enemy, 'spared');
        return { state: next, ok: true, interrupted: true, sound: 'heal' };
      }
      enemy.moraleState = 'shaken';
      setEnemyCondition(enemy, 'frightened', 2);
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Zviklán slovem!', tone: 'combo', shake: 0, hitFlash: false });
      appendLog(next, 'combo', `${enemy.name} ${gendered(enemy,'zaváhal','zaváhala')} nad tvou výzvou! Je ${gendered(enemy,'zviklaný','zviklaná')} a má Nevýhodu.`, badge);
      return { state: next, ok: true, interrupted: true, sound: 'combo' };
    }
    pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Odmítl jednat', tone: 'miss', shake: 1, hitFlash: false });
    appendLog(next, 'roll', `${enemy.name} si odplivl: „Kázání si nech pro opatství!“`, badge);
    return { state: next, ok: true, interrupted: false, sound: 'miss' };
  }

  if (meta.kind === 'intimidate_fire') {
    next.torchFuel = Math.max(0, next.torchFuel - 5);
    const adv = next.torchFuel >= 50 || enemy.hp / enemy.maxHp <= 0.5;
    const rolled = rollD20Mode(roll, resolveRollMode(adv, calmMod.disadvantage));
    const bonus = Math.max(playerCha, next.party.player.stats.vul) + 1 + calmMod.saveBonus;
    const total = rolled.value + bonus;
    const dc = 10 + enemyMouMod + (enemy.hp / enemy.maxHp > 0.65 ? 2 : 0);
    const badge = `Oheň d20: ${rolled.value}+${bonus}=${total} vs DC ${dc}`;
    if (total >= dc) {
      setEnemyCondition(enemy, 'frightened', 2);
      const fireDmg = computeDamageAgainstEnemy(3 + roll(3), enemy, 'fire').damage;
      enemy.hp = Math.max(1, enemy.hp - fireDmg);
      const morale = evaluateEnemyMorale(enemy, 'fire', roll, 2);
      if (morale.broken && morale.nextState === 'fleeing') {
        pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Zahnán ohněm!', tone: 'combo', shake: 5, hitFlash: false });
        appendLog(next, 'combo', `Vykročil jsi s planoucí pochodní! ${enemy.name} ${gendered(enemy,'vzal','vzala')} nohy na ramena!`, badge);
        grantEnemyResolutionRewards(next, enemy, 'fled');
        return { state: next, ok: true, interrupted: true, sound: 'combo' };
      }
      pushFx(next, { id: next.nextLogId, target: 'enemy', text: `-${fireDmg} · Vyděšen ohněm!`, tone: 'combo', shake: 5, hitFlash: true });
      appendLog(next, 'combo', `Šlehl jsi pochodní! ${enemy.name} ${gendered(enemy,'couvl','couvla')} (-${fireDmg} HP) a má Nevýhodu.`, badge);
      return { state: next, ok: true, interrupted: true, sound: 'hit' };
    }
    pushFx(next, { id: next.nextLogId, target: 'enemy', text: 'Odolal ohni', tone: 'miss', shake: 1, hitFlash: false });
    appendLog(next, 'roll', `${enemy.name} ${gendered(enemy,'vycenil','vycenila')} tesáky a před ohněm ${gendered(enemy,'neustoupil','neustoupila')}.`, badge);
    return { state: next, ok: true, interrupted: false, sound: 'miss' };
  }

  // exorcise
  const bonus = Math.max(next.party.player.stats.vul, next.party.player.stats.duv) + 1 + calmMod.saveBonus;
  const rolled = rollD20Mode(roll, resolveRollMode(next.calm >= 60, calmMod.disadvantage));
  const total = rolled.value + bonus;
  const dc = 10 + enemyMouMod;
  const badge = `VUL/DUV d20: ${rolled.value}+${bonus}=${total} vs DC ${dc}`;
  if (total >= dc) {
    setEnemyCondition(enemy, 'exorcised');
    const dmg = computeDamageAgainstEnemy(roll(6) + next.party.player.stats.vul + 2, enemy, 'sacred').damage;
    enemy.hp = Math.max(0, enemy.hp - dmg);
    next.calm = Math.min(100, next.calm + 10);
    pushFx(next, { id: next.nextLogId, target: 'enemy', text: `-${dmg} · Odolnost zlomena!`, tone: 'combo', shake: 8, hitFlash: true });
    appendLog(next, 'combo', `„Exsurgat Deus!“ Svatý žalm rozrazil mlhu za ${dmg} HP a zlomil odolnost vůči oceli (+10 Klid)!`, badge);
    if (enemy.hp <= 0) grantEnemyResolutionRewards(next, enemy, 'killed');
    else checkMoraleAfterPlayerAttack(next, enemy, dmg, roll);
    return { state: next, ok: true, interrupted: true, sound: 'combo' };
  }
  enemy.hp = Math.max(0, enemy.hp - 2);
  next.calm = Math.min(100, next.calm + 4);
  pushFx(next, { id: next.nextLogId, target: 'enemy', text: '-2 · +4 Klid', tone: 'heal', shake: 2, hitFlash: false });
  appendLog(next, 'roll', 'Modlitba ukrojila 2 HP a dodala družině +4 Klid.', badge);
  if (enemy.hp <= 0) grantEnemyResolutionRewards(next, enemy, 'killed');
  return { state: next, ok: true, interrupted: false, sound: 'heal' };
}

/** Ticks bleeding damage (-3 HP) on a bleeding enemy in real-time combat. */
export function tickRealtimeEnemyBleed(state: GameState, enemyId: string): GameState {
  const src = state.enemies.find((e) => e.id === enemyId && !isCellaFriend(e) && !e.defeated && e.floor === state.floor);
  if (!src || !src.conditions.includes('bleeding') || state.mode !== 'playing') return state;
  const next = cloneState(state);
  const enemy = next.enemies.find((e) => e.id === enemyId)!;
  enemy.hp = Math.max(0, enemy.hp - 3);
  pushFx(next, { id: next.nextLogId, target: 'enemy', text: '-3 HP · Krvácí', tone: 'hit', shake: 1, hitFlash: true });
  appendLog(next, 'combat', enemy.sprite === 'fire_guardian' ? 'Z prasklin Ohnivého strážce uniká žár (-3 HP).' : `${enemy.name} krvácí (-3 HP).`);
  if (enemy.hp <= 0) grantEnemyResolutionRewards(next, enemy, 'killed');
  return next;
}

/** Clears an expired temporary enemy condition in real-time mode. */
export function expireRealtimeEnemyCondition(state: GameState, enemyId: string, cond: EnemyCondition): GameState {
  const src = state.enemies.find((e) => e.id === enemyId && !isCellaFriend(e) && !e.defeated && e.floor === state.floor);
  if (!src || !src.conditions.includes(cond)) return state;
  const next = cloneState(state);
  const enemy = next.enemies.find((e) => e.id === enemyId)!;
  removeEnemyCondition(enemy, cond);
  return next;
}

/** Resolves a fleeing enemy escaping in real-time mode. */
export function resolveRealtimeEnemyFled(state: GameState, enemyId: string): GameState {
  const src = state.enemies.find((e) => e.id === enemyId && !isCellaFriend(e) && !e.defeated && e.floor === state.floor);
  if (!src || state.mode !== 'playing') return state;
  const next = cloneState(state);
  const enemy = next.enemies.find((e) => e.id === enemyId)!;
  grantEnemyResolutionRewards(next, enemy, 'fled');
  return next;
}

/** Advances Havel's death save roll in real-time combat when he is down (0 HP). */
export function tickRealtimeDeathSave(state: GameState, customRoll?: RollFn): GameState {
  if (state.mode !== 'playing' || state.party.havel.hp > 0 || !state.deathSaves) return state;
  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  rollDeathSave(next, roll);
  return next;
}

/** Updates an enemy's discrete tile coordinate when its 3D real-time position crosses a tile boundary. */
export function syncRealtimeEnemyTile(state: GameState, enemyId: string, tx: number, ty: number): GameState {
  const src = state.enemies.find((e) => e.id === enemyId && !isCellaFriend(e) && !e.defeated && e.floor === state.floor);
  if (!src || (src.x === tx && src.y === ty)) return state;
  const next = cloneState(state);
  const enemy = next.enemies.find((e) => e.id === enemyId)!;
  enemy.x = tx;
  enemy.y = ty;
  if(enemy.sprite==='giant_fly'&&enemy.floor===3){
    const home=generatedEnemyOrigin(enemy.id);if(home&&Math.abs(tx-home.x)+Math.abs(ty-home.y)<=48)rememberEnemyRoam(next,enemy,home);
  }
  return next;
}

