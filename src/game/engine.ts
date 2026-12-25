import { createInitialEnemies, createInitialFloors } from './dungeonData';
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
} from './dndRules';
import {
  advanceMonastery,
  canStartJob,
  createMonasteryState,
  FACILITIES,
  FUEL_LABEL,
  FUEL_SECONDS,
  HOME_FUEL_MAX,
  HOME_POS,
  HomeAction,
  HomeStock,
  JOB_DEFS,
  MONASTERY_FLOOR,
} from './monasteryData';
import { GAME_STATE_VERSION } from './saveState';
import {
  ContainerIconKind,
  ContainerItem,
  Direction,
  DungeonEnemy,
  DungeonTile,
  EnemyCondition,
  FloorId,
  GameState,
  LogEntry,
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

function resolveRollFn(state: GameState, customRoll?: RollFn): RollFn {
  if (customRoll) return customRoll;
  return (sides: number) => nextSeededRoll(state, sides);
}

export const defaultRoll: RollFn = (sides) => Math.floor(Math.random() * sides) + 1;

function cloneState(state: GameState): GameState {
  return structuredClone(state);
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

export function revealAround(state: GameState, floorId: FloorId, cx: number, cy: number): void {
  const map = state.floors[floorId];
  const radius = map.isOutdoors || floorId === MONASTERY_FLOOR ? 2 : 1;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < map.width && ny < map.height) {
        map.explored[ny][nx] = true;
      }
    }
  }
}

export function appendLog(
  state: GameState,
  kind: LogEntry['kind'],
  text: string,
  rollBadge?: string
): void {
  state.logs.unshift({
    id: state.nextLogId++,
    kind,
    text,
    rollBadge,
  });
  if (state.logs.length > 28) {
    state.logs.length = 28;
  }
}

function pushFx(state: GameState, fx: NonNullable<GameState['lastFx']>): void {
  state.lastFx = fx;
  state.recentFx = [...(state.recentFx ?? []).slice(-3), fx];
}

export function createInitialGameState(seed = 1465, autoStart = false): GameState {
  const floors = createInitialFloors(seed);
  const enemies = createInitialEnemies();

  const state: GameState = {
    stateVersion: GAME_STATE_VERSION,
    mode: autoStart ? 'playing' : 'title',
    outcome: null,
    seed,
    rngState: (seed * 2654435761) >>> 0 || 1465,
    floor: 1,
    x: 3,
    y: 8,
    dir: 0, // Facing North straight down an open 5-tile vaulted stone corridor!
    steps: 0,
    torchFuel: 88,
    calm: 92,
    visionCloudedTurns: 0,
    hasKey: false,
    grose: 14,
    antimonyFound: 0,
    foliosFound: 0,
    secretsFound: 0,
    totalSecrets: 1,
    monastery: createMonasteryState(),
    belt: {
      torches: 3,
      bandages: 3,
      smokePellets: 2,
      charcoal: 1,
      lockpicks: 2,
    },
    party: {
      player: {
        id: 'player',
        name: 'Bratr Písař',
        role: 'Kronikář & Ranhojič',
        level: 1,
        xp: 20,
        nextLevelXp: 100,
        hp: 24,
        maxHp: 24,
        ac: 12,
        weaponName: 'Dýka',
        stats: { sil: 0, obr: 2, odo: 1, duv: 3, vul: 2, cha: 2 },
        guarding: false,
      },
      havel: {
        id: 'havel',
        name: 'Havel',
        role: 'Žoldnéř · Hlídka',
        level: 1,
        xp: 20,
        nextLevelXp: 100,
        hp: 32,
        maxHp: 32,
        ac: 14,
        weaponName: 'Okovaný cep',
        stats: { sil: 3, obr: 1, odo: 2, duv: 1, vul: 1, cha: 0 },
        guarding: false,
      },
    },
    floors,
    enemies,
    containers: [],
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

  revealAround(state, 1, 3, 8);
  appendLog(
    state,
    'narrative',
    'Sestoupil jsi s Havlem do starých sklepů pod klášterem. Pochodeň praská a chodba se otevírá na sever.'
  );
  return state;
}

export function getTileAt(state: GameState, floorId: FloorId, x: number, y: number): DungeonTile | null {
  const map = state.floors[floorId];
  if (!map || x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  return map.tiles[y][x];
}

export function getEnemyAt(state: GameState, floorId: FloorId, x: number, y: number): DungeonEnemy | undefined {
  return state.enemies.find((e) => !e.defeated && e.floor === floorId && e.x === x && e.y === y);
}

export function getContainerAt(
  state: GameState,
  floorId: FloorId,
  x: number,
  y: number
): WorldContainer | undefined {
  return (
    state.containers.find((c) => !c.looted && c.floor === floorId && c.x === x && c.y === y) ??
    state.containers.find((c) => c.floor === floorId && c.x === x && c.y === y)
  );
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
    tile.kind === 'foculus_up'
  );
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
  approachText: string
): void {
  state.dir = directionFromTo(state.x, state.y, enemy.x, enemy.y, state.dir);
  state.activeEnemyId = enemy.id;
  state.activeContainerId = null;
  state.activeInscription = null;
  state.combatTurn = 'party';
  state.actedThisRound = { player: false, havel: false };
  state.party.player.guarding = false;
  state.party.havel.guarding = false;

  const partyInitMod = Math.max(state.party.player.stats.obr, state.party.havel.stats.obr);
  const enemyInitMod = abilityMod(enemy.dnd.abilities.obr);
  const partyRoll = roll(20) + partyInitMod;
  const enemyRoll = roll(20) + enemyInitMod;
  const order: ('party' | 'enemy')[] = partyRoll >= enemyRoll ? ['party', 'enemy'] : ['enemy', 'party'];

  state.initiative = {
    round: 1,
    partyRoll,
    enemyRoll,
    order,
  };

  appendLog(
    state,
    'combat',
    approachText,
    `Iniciativa: Družina ${partyRoll} vs ${enemy.name} ${enemyRoll}`
  );
}

export function turnParty(state: GameState, delta: -1 | 1): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId) return state;
  const next = cloneState(state);
  next.dir = ((((next.dir + delta) % 4) + 4) % 4) as Direction;
  next.activeInscription = null;
  next.activeContainerId = null;
  return next;
}

export function moveParty(
  state: GameState,
  moveKind: 'forward' | 'backward' | 'strafe_left' | 'strafe_right',
  customRoll?: RollFn
): { state: GameState; moved: boolean; bumpReason?: string; steppedWater?: boolean } {
  if (state.mode !== 'playing' || state.activeEnemyId) {
    return { state, moved: false };
  }

  const dirOffset =
    moveKind === 'forward' ? 0 : moveKind === 'backward' ? 2 : moveKind === 'strafe_right' ? 1 : 3;
  const moveDir = ((state.dir + dirOffset) % 4) as Direction;
  const vec = DIR_VECTORS[moveDir];
  const tx = state.x + vec.dx;
  const ty = state.y + vec.dy;

  const targetTile = getTileAt(state, state.floor, tx, ty);
  const next = cloneState(state);
  const roll = resolveRollFn(next, customRoll);
  next.activeInscription = null;
  next.activeContainerId = null;

  if (!isPassable(targetTile)) {
    const reason =
      targetTile?.kind === 'door_locked'
        ? 'Kovaná mříž je zamčená. Klikni na mříž nebo stiskni [F] pro akci.'
        : targetTile?.kind === 'secret_wall'
        ? 'Zeď vypadá pevně, ale spára kolem kamene se lehce drolí… zkus ji prohledat [F].'
        : targetTile?.kind === 'sealed_deep'
        ? 'Zapečetěná brána do 3. patra. Klikni na ni nebo stiskni [F] pro prohlídku.'
        : 'Cesta je zablokovaná.';
    appendLog(next, 'narrative', reason);
    return { state: next, moved: false, bumpReason: reason };
  }

  // Check if an enemy stands on target tile -> rotate to face them & engage in combat!
  const enemy = getEnemyAt(next, next.floor, tx, ty);
  if (enemy) {
    engageEnemy(next, enemy, roll, `V chodbě před tebou stojí ${enemy.name}! (${enemy.subtitle})`);
    return { state: next, moved: false, bumpReason: 'combat_start' };
  }

  next.x = tx;
  next.y = ty;
  next.steps += 1;
  next.visionCloudedTurns = 0;
  revealAround(next, next.floor, tx, ty);

  // Torch consumption indoors (Foculus is safe and runs local room clock)
  const currentMap = next.floors[next.floor];
  if (next.floor === MONASTERY_FLOOR) {
    advanceMonastery(next.monastery, 10); // local simulation, not Chronicon time
  } else if (!currentMap.isOutdoors) {
    next.torchFuel = Math.max(0, next.torchFuel - 2);
    if (next.torchFuel === 0) {
      next.calm = Math.max(0, next.calm - 6);
      appendLog(next, 'warning', 'Pochodeň dohořela! Ve tmě klesá klid družiny a útoky mají nevýhodu.');
    }
  } else {
    // Outdoors twilight slightly calms nerves
    next.calm = Math.min(100, next.calm + 2);
  }

  // Tile hazard & passive sensing
  let steppedWater = false;
  if (targetTile?.kind === 'water') {
    steppedWater = true;
    appendLog(next, 'narrative', 'Ledová spodní voda ti sahá po kotníky. Krok zní tišeji, ale podlaha klouže.');
  } else if (targetTile?.kind === 'gas') {
    const calmMod = getCalmModifiers(next.calm);
    const save = roll(20) + next.party.player.stats.odo + calmMod.saveBonus;
    next.torchFuel = Math.max(0, next.torchFuel - 8);
    if (save < 12) {
      next.party.player.hp = Math.max(1, next.party.player.hp - 3);
      next.calm = Math.max(0, next.calm - 8);
      appendLog(
        next,
        'warning',
        'Důlní zátuch! Plamen pochodně zmodral a vzduch tě dusí (-3 HP, -8 Klid).',
        `ODO d20: ${save} vs DC 12`
      );
    } else {
      appendLog(
        next,
        'roll',
        'Zátuch! Plamen zmodral, ale včas jsi zadržel dech a přiložil mokrý šátek.',
        `ODO d20: ${save} vs DC 12`
      );
    }
  }

  // Passive enemy encounter check if enemy is 1 tile directly ahead after moving
  const ahead = getFrontCoords(next);
  const aheadEnemy = getEnemyAt(next, next.floor, ahead.x, ahead.y);
  if (aheadEnemy) {
    engageEnemy(next, aheadEnemy, roll, `Ze stínu před tebou vystoupil ${aheadEnemy.name}! Připrav družinu.`);
  }

  return { state: next, moved: true, steppedWater };
}

export function getContextualInteractLabel(state: GameState): string | null {
  if (state.activeEnemyId || state.activeContainerId) return null;
  const here = getTileAt(state, state.floor, state.x, state.y);
  const frontPos = getFrontCoords(state);
  const front = getTileAt(state, state.floor, frontPos.x, frontPos.y);

  // Deadbody box / dropped pack on current tile or directly ahead
  const hereContainer = getContainerAt(state, state.floor, state.x, state.y);
  if (hereContainer && !hereContainer.looted) {
    return `Prohledat: ${hereContainer.label}`;
  }
  const frontContainer = getContainerAt(state, state.floor, frontPos.x, frontPos.y);
  if (frontContainer && !frontContainer.looted) {
    return `Prohledat: ${frontContainer.label}`;
  }

  // Foculus & Monastery portals and stations
  if (state.floor === MONASTERY_FLOOR && (here?.kind === 'hatch_down' || front?.kind === 'hatch_down')) {
    return 'Sestoupit moravským poklopem do podzemí';
  }
  if (state.floor === 1 && here?.kind === 'foculus_up') return 'Vystoupat žebříkem do Foculu';
  if (here?.kind === 'monastery_up' || front?.kind === 'monastery_up') return 'Vystoupat do Foculu a kuchyně';
  if (here?.kind === 'monastery_down' || front?.kind === 'monastery_down') return 'Sestoupit do klášterního háje';
  if (state.floor === MONASTERY_FLOOR && front?.facility) return FACILITIES[front.facility].label;

  if (here?.kind === 'hatch_up') return 'Vylézt žebříkem nahoru do křovin (Chronicon)';
  if (here?.kind === 'hatch_down') return 'Sestoupit poklopem zpět do sklepení';
  if (here?.kind === 'stairs_down') return 'Sestoupit do 2. patra (Zatopená krypta)';
  if (here?.kind === 'stairs_up') return 'Vystoupat do 1. patra (Staré sklepy)';
  if (here?.kind === 'alcove' && here.loot && !here.loot.collected) return `Prohledat výklenek: ${here.loot.label}`;
  if (here?.kind === 'shrine') return 'Odpočinout u Božích muk (obnoví HP a Klid)';
  if (here?.kind === 'inscription') return 'Přečíst latinský nápis';

  if (front?.kind === 'door_locked') {
    return state.hasKey
      ? 'Odemknout mříž klíčem'
      : 'Otevřít kovanou mříž (paklíč OBR / vypáčit SIL)';
  }
  if (front?.kind === 'secret_wall') return 'Prozkoumat uvolněnou cihlu (Postřeh DUV)';
  if (front?.kind === 'alcove' && front.loot && !front.loot.collected) return 'Dosáhnout do výklenku';
  if (front?.kind === 'inscription') return 'Přečíst nápis na stěně';
  if (front?.kind === 'sealed_deep') return 'Prohlédnout zapečetěnou bránu (Patro III)';
  if (front?.kind === 'hatch_up') return 'Přistoupit k žebříku nahoru';
  if (front?.kind === 'stairs_down') return 'Přistoupit ke schodům dolů';

  // Even empty/looted deadbody box can still be inspected if nothing else takes precedence
  if (hereContainer) return `Prohlédnout: ${hereContainer.label}`;
  if (frontContainer) return `Prohlédnout: ${frontContainer.label}`;

  return null;
}

function collectLoot(state: GameState, tile: DungeonTile): void {
  if (!tile.loot || tile.loot.collected) return;
  tile.loot.collected = true;
  const { item, amount, label } = tile.loot;
  if (item === 'cellar_key') {
    state.hasKey = true;
    state.belt.torches += 1;
  } else if (item === 'antimony') {
    state.antimonyFound += amount;
  } else if (item === 'forbidden_folio') {
    state.foliosFound += amount;
  } else if (item === 'grose') {
    state.grose += amount;
  } else {
    state.belt[item] += amount;
  }
  grantXp(state, 25);
  appendLog(state, 'loot', `Získáno: ${label} (+25 XP).`);
}

export function grantXp(state: GameState, amount: number): void {
  const members: PartyMember[] = [state.party.player, state.party.havel];
  for (const m of members) {
    if (m.level >= 3) {
      m.xp += amount;
      continue;
    }
    m.xp += amount;
    while (m.xp >= m.nextLevelXp && m.level < 3) {
      m.xp -= m.nextLevelXp;
      m.level = (m.level + 1) as 1 | 2 | 3;
      m.nextLevelXp = m.level === 2 ? 180 : 300;
      m.maxHp += m.id === 'havel' ? 7 : 5;
      m.hp = Math.min(m.maxHp, m.hp + 6);
      m.ac += 1;
      if (m.id === 'player') {
        m.stats.duv += 1;
        m.stats.obr += 1;
      } else {
        m.stats.sil += 1;
        m.stats.odo += 1;
      }
      appendLog(
        state,
        'combo',
        `Postup na ${m.level}. úroveň! ${m.name} získává +HP, +1 AC a zlepšuje atributy.`
      );
    }
  }
}

/** Sanctuary rest helper shared by Boží muka shrine and Foculus hearth/bench. */
export function restParty(
  state: GameState,
  sanctuaryName = 'Foculus',
  warmHearth = true
): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId) return state;
  const next = cloneState(state);
  const p = next.party.player;
  const h = next.party.havel;
  const needHp = p.hp < p.maxHp || h.hp < h.maxHp;
  const needCalm = next.calm < 100;
  if (!needHp && !needCalm) return state;

  p.hp = p.maxHp;
  h.hp = h.maxHp;
  next.calm = warmHearth ? 100 : Math.min(100, next.calm + 30);
  next.visionCloudedTurns = 0;
  appendLog(
    next,
    'narrative',
    warmHearth
      ? `Družina si odpočinula (${sanctuaryName}). Zranění jsou ošetřena a Klid obnoven na 100 %.`
      : `Družina si krátce vydechla (${sanctuaryName}). Zranění jsou ošetřena (+30 Klid, bez žáru krbu je však chladno).`
  );
  return next;
}

/** Out-of-combat bandaging so the player can heal between encounters. */
export function useBandageOutOfCombat(state: GameState): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId || state.belt.bandages <= 0) return state;
  const pNeed = state.party.player.hp < state.party.player.maxHp;
  const hNeed = state.party.havel.hp < state.party.havel.maxHp;
  if (!pNeed && !hNeed && state.calm >= 100) return state;

  const next = cloneState(state);
  next.belt.bandages -= 1;
  const pRatio = next.party.player.hp / next.party.player.maxHp;
  const hRatio = next.party.havel.hp / next.party.havel.maxHp;
  const target = pRatio <= hRatio ? next.party.player : next.party.havel;
  const heal = 8 + next.party.player.stats.duv;
  target.hp = Math.min(target.maxHp, target.hp + heal);
  next.calm = Math.min(100, next.calm + 6);
  appendLog(
    next,
    'narrative',
    `Mimo boj jsi převázal rány (${target.name} +${heal} HP, +6 Klid · zbývá ${next.belt.bandages} obvazů).`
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
  const nextContainer = next.containers.find((c) => c.id === containerId)!;
  nextContainer.items = nextContainer.items.filter((i) => i.id !== itemId);

  let tookLoot = false;
  if (item.kind === 'dust') {
    appendLog(next, 'narrative', `Prohrábl jsi ${item.label.toLowerCase()} — nic použitelného tam nebylo.`);
  } else {
    tookLoot = true;
    applyContainerItem(next, item);
    appendLog(
      next,
      'loot',
      `Sebráno z ${nextContainer.label}: ${item.label}${item.amount > 1 ? ` (×${item.amount})` : ''}.`
    );
  }

  const remainingReal = nextContainer.items.some((i) => i.kind !== 'dust');
  if (!remainingReal) nextContainer.looted = true;
  if (nextContainer.items.length === 0) next.activeContainerId = null;

  return { state: next, tookLoot };
}

export function takeAllContainerItems(
  state: GameState,
  containerId: string
): { state: GameState; tookLoot: boolean } {
  const container = state.containers.find((c) => c.id === containerId);
  if (!container) return { state, tookLoot: false };
  const realItems = container.items.filter((i) => i.kind !== 'dust');
  if (realItems.length === 0) return { state, tookLoot: false };

  const next = cloneState(state);
  const nextContainer = next.containers.find((c) => c.id === containerId)!;
  const takenLabels: string[] = [];

  for (const item of realItems) {
    applyContainerItem(next, item);
    takenLabels.push(`${item.label}${item.amount > 1 ? ` ×${item.amount}` : ''}`);
  }

  nextContainer.items = nextContainer.items.filter((i) => i.kind === 'dust');
  nextContainer.looted = true;
  next.activeContainerId = null;
  appendLog(next, 'loot', `Sebrána veškerá kořist (${nextContainer.label}): ${takenLabels.join(', ')}.`);
  return { state: next, tookLoot: true };
}

export function closeContainer(state: GameState): GameState {
  if (!state.activeContainerId) return state;
  return { ...state, activeContainerId: null };
}

function applyContainerItem(state: GameState, item: ContainerItem): void {
  switch (item.kind) {
    case 'grose':
      state.grose += item.amount;
      break;
    case 'antimony':
      state.antimonyFound += item.amount;
      break;
    case 'forbidden_folio':
      state.foliosFound += item.amount;
      break;
    case 'cellar_key':
      state.hasKey = true;
      break;
    case 'torches':
      state.belt.torches += item.amount;
      break;
    case 'bandages':
      state.belt.bandages += item.amount;
      break;
    case 'smokePellets':
      state.belt.smokePellets += item.amount;
      break;
    case 'lockpicks':
      state.belt.lockpicks += item.amount;
      break;
    case 'dust':
    default:
      break;
  }
}

export function interactDungeon(
  state: GameState,
  mode: 'default' | 'force' = 'default',
  customRoll?: RollFn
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
  const hereUnlooted = getContainerAt(next, next.floor, next.x, next.y);
  if (hereUnlooted && !hereUnlooted.looted) {
    next.activeContainerId = hereUnlooted.id;
    next.activeInscription = null;
    return { state: next, sound: 'none' };
  }
  const frontUnlooted = getContainerAt(next, next.floor, frontPos.x, frontPos.y);
  if (frontUnlooted && !frontUnlooted.looted) {
    next.activeContainerId = frontUnlooted.id;
    next.activeInscription = null;
    return { state: next, sound: 'none' };
  }

  // 0.5 Foculus & Monastery transitions and stations
  // The Moravian hatch at (1,3) leads to original cellar spawn (3,8), preserving entire party & expedition state.
  if (next.floor === MONASTERY_FLOOR && (here?.kind === 'hatch_down' || front?.kind === 'hatch_down')) {
    const dest = HOME_POS.cellar;
    next.floor = 1;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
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
    next.floor = MONASTERY_FLOOR;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    next.activeInscription = null;
    revealAround(next, next.floor, dest.x, dest.y);
    appendLog(next, 'narrative', 'Vystoupal jsi žebříkem a zavřel za sebou moravský poklop ve Foculu.');
    return { state: next, sound: 'stairs' };
  }
  if (next.floor === 0 && (here?.kind === 'monastery_up' || front?.kind === 'monastery_up')) {
    const dest = HOME_POS.entry;
    next.floor = MONASTERY_FLOOR;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    next.activeInscription = null;
    revealAround(next, next.floor, dest.x, dest.y);
    appendLog(
      next,
      'narrative',
      'Po kamenných schodech jsi vstoupil do kláštera. Ve Foculu žhne krb, vedle voní kuchyně.'
    );
    return { state: next, sound: 'stairs' };
  }
  if (next.floor === MONASTERY_FLOOR && (here?.kind === 'monastery_down' || front?.kind === 'monastery_down')) {
    const dest = HOME_POS.garden;
    next.floor = 0;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    next.activeInscription = null;
    revealAround(next, 0, dest.x, dest.y);
    appendLog(next, 'narrative', 'Vrátil ses do klášterního háje.');
    return { state: next, sound: 'stairs' };
  }
  if (next.floor === MONASTERY_FLOOR && front?.facility && front.note) {
    next.activeInscription = front.note;
    return { state: next, sound: 'none' };
  }

  // 1. Vertical transitions on current tile
  if (here?.kind === 'hatch_up' && next.floor === 1) {
    const dest = next.floors[0].entryFromBelow!;
    next.floor = 0;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    revealAround(next, 0, dest.x, dest.y);
    appendLog(
      next,
      'narrative',
      'Vytlačil jsi dubový poklop v trní. Nad tebou se klene soumrak nad Olomouckem — vstoupil jsi do světa Chroniconu.'
    );
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'hatch_down' && next.floor === 0) {
    const dest = next.floors[1].entryFromAbove!;
    next.floor = 1;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    revealAround(next, 1, dest.x, dest.y);
    appendLog(next, 'narrative', 'Sklouzl jsi zpět poklopem do ticha Bertoldovy chodby.');
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'stairs_down' && next.floor === 1) {
    const dest = next.floors[2].entryFromAbove!;
    next.floor = 2;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    revealAround(next, 2, dest.x, dest.y);
    appendLog(
      next,
      'narrative',
      'Sestoupil jsi do 2. patra — Zatopená krypta (1419). Klenba tu kape a východní žíla se mění podle podzemních vod.'
    );
    return { state: next, sound: 'stairs' };
  }

  if (here?.kind === 'stairs_up' && next.floor === 2) {
    const dest = next.floors[1].entryFromBelow!;
    next.floor = 1;
    next.x = dest.x;
    next.y = dest.y;
    next.dir = dest.dir;
    revealAround(next, 1, dest.x, dest.y);
    appendLog(next, 'narrative', 'Vystoupal jsi zpět do starých sklepů (Patro I).');
    return { state: next, sound: 'stairs' };
  }

  // 2. Current tile loot or shrine/inscription
  if (here?.loot && !here.loot.collected) {
    collectLoot(next, here);
    if (here.kind === 'shrine') {
      const rested = restParty(next, 'Boží muka u cesty', true);
      if (here.note) rested.activeInscription = here.note;
      return { state: rested, sound: 'loot' };
    }
    if (here.note) next.activeInscription = here.note;
    return { state: next, sound: 'loot' };
  }
  if (here?.kind === 'shrine') {
    const rested = restParty(next, 'Boží muka u cesty', true);
    if (here.note) rested.activeInscription = here.note;
    return { state: rested, sound: 'none' };
  }
  if (here?.note && here.kind === 'inscription') {
    next.activeInscription = here.note;
    return { state: next, sound: 'none' };
  }

  // 3. Front tile interactions
  if (front?.kind === 'door_locked') {
    if (next.hasKey) {
      front.kind = 'door_open';
      grantXp(next, 20);
      appendLog(next, 'loot', 'Zrezivělý klíč zapadl do zámku — kovaná mříž se se skřípěním otevřela.');
      return { state: next, sound: 'door' };
    }
    const dc = front.lockDc ?? 13;
    const useSil = mode === 'force' || next.belt.lockpicks <= 0;
    const mod = useSil ? next.party.havel.stats.sil : next.party.player.stats.obr + 1;
    const d20 = roll(20);
    const total = d20 + mod;
    if (!useSil) next.belt.lockpicks = Math.max(0, next.belt.lockpicks - 1);

    if (total >= dc) {
      front.kind = 'door_open';
      grantXp(next, 30);
      appendLog(
        next,
        'roll',
        useSil
          ? 'Havel opřel rameno a páčidlem vyrazil zrezivělou závoru! Mříž je otevřená.'
          : 'Jemný cvakot západky — paklíčem jsi mříž tiše odemkl.',
        `${useSil ? 'SIL' : 'OBR'} d20: ${d20}+${mod}=${total} vs DC ${dc}`
      );
      return { state: next, sound: 'door' };
    } else {
      // Failed lock attempt costs real time/torch/calm (and bruised shoulder on nat 1 force!)
      if (!next.floors[next.floor].isOutdoors && next.floor !== MONASTERY_FLOOR) {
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
      return { state: next, sound: 'fail' };
    }
  }

  if (front?.kind === 'secret_wall') {
    const dc = front.secretDc ?? 12;
    const d20 = roll(20);
    const mod = next.party.player.stats.duv;
    const total = d20 + mod;
    if (total >= dc) {
      front.kind = 'secret_open';
      next.secretsFound += 1;
      grantXp(next, 40);
      appendLog(
        next,
        'combo',
        'Zatlačil jsi na pátou cihlu! Skrytý vápencový blok se zasunul a odkryl tajnou chodbu opata Bertolda (+40 XP).',
        `DUV d20: ${d20}+${mod}=${total} vs DC ${dc}`
      );
      return { state: next, sound: 'secret' };
    } else {
      // Failed search burns torch & calm so retries are never free
      if (!next.floors[next.floor].isOutdoors && next.floor !== MONASTERY_FLOOR) {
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
    collectLoot(next, front);
    return { state: next, sound: 'loot' };
  }

  if (front?.kind === 'sealed_deep' && front.note) {
    next.activeInscription = front.note;
    if (next.foliosFound > 0 || next.antimonyFound > 0) {
      appendLog(
        next,
        'combo',
        'Stanul jsi před zapečetěnou bránou 3. patra s cennými objevy z hlubin! Výpravu můžeš završit vítězným návratem nebo dál prozkoumávat.'
      );
    }
    return { state: next, sound: 'none' };
  }

  if (front?.note) {
    next.activeInscription = front.note;
    return { state: next, sound: 'none' };
  }

  // Fallback: inspect already-looted deadbody box
  if (hereUnlooted) {
    next.activeContainerId = hereUnlooted.id;
    return { state: next, sound: 'none' };
  }
  if (frontUnlooted) {
    next.activeContainerId = frontUnlooted.id;
    return { state: next, sound: 'none' };
  }

  return { state: next, sound: 'none' };
}

export function relightTorch(state: GameState): GameState {
  if (state.mode !== 'playing' || state.floor === MONASTERY_FLOOR || state.belt.torches <= 0) return state;
  const next = cloneState(state);
  next.belt.torches -= 1;
  next.torchFuel = 100;
  next.calm = Math.min(100, next.calm + 10);
  appendLog(next, 'narrative', 'Rozžehl jsi čerstvou smolnou louč. Plamen zahnal stíny a vrátil družině klid (+10).');
  return next;
}

export function toggleChalkMark(state: GameState): GameState {
  if (state.mode !== 'playing') return state;
  const next = cloneState(state);
  const tile = getTileAt(next, next.floor, next.x, next.y);
  if (!tile) return state;
  tile.chalkMark = !tile.chalkMark;
  appendLog(
    next,
    'narrative',
    tile.chalkMark
      ? 'Křídou jsi na kamennou zeď nakreslil křížek pro orientaci.'
      : 'Setřel jsi křídovou značku ze zdi.'
  );
  return next;
}

// ═════════════════════════════════════════════════════════════════════════════
// TACTICAL IN-CORRIDOR COMBAT (D&D 6-Stat Rules + Intelligence AI + Party Combos)
// ═════════════════════════════════════════════════════════════════════════════

export type CombatActionId =
  | 'havel_flail' // Setup: Unbalanced!
  | 'havel_guard' // Shield wall / Guard party (intercepts clever enemy flanking)
  | 'player_dagger' // Finisher: Armor-piercing bleed on Unbalanced, or Ambush Crit on Blinded!
  | 'player_smoke' // Setup: Blinded (2 turns -> stays active into Písař's next turn!)
  | 'player_bandage' // Heal wounded ally
  | 'player_tactic' // Contextual D&D tactic: Intimidate with Fire / Parley / Exorcism
  | 'retreat';

function getActiveEnemy(state: GameState): DungeonEnemy | undefined {
  if (!state.activeEnemyId) return undefined;
  return state.enemies.find((e) => e.id === state.activeEnemyId && !e.defeated);
}

export function getEnemyCurrentIntent(enemy: DungeonEnemy) {
  return enemy.overrideIntent ?? enemy.intents[enemy.intentIndex % enemy.intents.length];
}

function setEnemyCondition(enemy: DungeonEnemy, cond: EnemyCondition, duration?: number): void {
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
  resolution: 'killed' | 'spared' | 'fled'
): WorldContainer {
  const kind: ContainerIconKind =
    enemy.dnd.archetype === 'undead'
      ? 'ash_pile'
      : resolution === 'killed'
        ? 'corpse'
        : 'dropped_pack';

  const items: ContainerItem[] = [];
  const groseAmount =
    enemy.lootGrose !== undefined
      ? resolution === 'fled'
        ? Math.max(4, Math.floor(enemy.lootGrose * 0.5))
        : enemy.lootGrose
      : resolution === 'fled'
        ? 6
        : 12;

  if (groseAmount > 0) {
    items.push({
      id: `${enemy.id}_grose`,
      kind: 'grose',
      label: 'Stříbrné groše',
      amount: groseAmount,
      description: 'Olomoucká mince z měšce',
    });
  }

  if (enemy.lootItem) {
    const amt = enemy.lootItemAmount ?? 1;
    const labelMap: Record<NonNullable<DungeonEnemy['lootItem']>, { label: string; desc: string }> = {
      smokePellets: { label: 'Dýmová šiška', desc: 'Oslepí nepřítele v boji' },
      bandages: { label: 'Bylinný obvaz', desc: 'Obnoví zdraví i v chodbě mimo boj' },
      torches: { label: 'Smolná louč', desc: 'Doplní světlo a zklidní družinu' },
      lockpicks: { label: 'Paklíč', desc: 'K otevírání mříží' },
      charcoal: { label: 'Křída', desc: 'Značení chodeb' },
      cellar_key: { label: 'Zrezivělý klíč', desc: 'Odemkne sklepní mříž' },
      antimony: { label: 'Žíla antimonitu', desc: 'Vzácná ruda pro Scriptorium' },
      forbidden_folio: { label: 'Zakázané folium', desc: 'Vzácný rukopis' },
    };
    const meta = labelMap[enemy.lootItem];
    if (enemy.lootItem !== 'charcoal') {
      items.push({
        id: `${enemy.id}_${enemy.lootItem}`,
        kind: enemy.lootItem,
        label: meta.label,
        amount: amt,
        description: meta.desc,
      });
    }
  }

  // Always leave tactile flavor dust so every deadbody box feels physical
  items.push({
    id: `${enemy.id}_dust`,
    kind: 'dust',
    label:
      kind === 'ash_pile'
        ? 'Chladný popel a rezavý článek řetězu'
        : kind === 'dropped_pack'
          ? 'Roztrhaný řemen a špetka prachu'
          : 'Prach a roztrhané hadry',
    amount: 1,
    description: 'Bezcenné zbytky',
  });

  const titlePrefix =
    kind === 'ash_pile'
      ? 'Popel: '
      : kind === 'dropped_pack'
        ? 'Zanechaný vak: '
        : 'Tělo: ';

  return {
    id: `box_${enemy.id}`,
    kind,
    label: `${titlePrefix}${enemy.name}`,
    subtitle:
      resolution === 'killed'
        ? 'Prohledej tělo, než půjdeš dál.'
        : resolution === 'spared'
          ? 'Zanechal svůj lup na kamenné dlažbě.'
          : 'Na útěku mu z vaku vypadla část kořisti.',
    floor: enemy.floor,
    x: enemy.x,
    y: enemy.y,
    items,
    looted: items.every((i) => i.kind === 'dust'),
    sourceEnemyId: enemy.id,
  };
}

/** Single unified death/surrender/flee handler: XP + Deadbody Box spawn + clean combat teardown. */
function grantEnemyResolutionRewards(
  state: GameState,
  enemy: DungeonEnemy,
  resolution: 'killed' | 'spared' | 'fled'
): void {
  if (enemy.defeated) return;
  enemy.defeated = true;
  if (resolution === 'spared') enemy.spared = true;
  if (resolution === 'fled') enemy.fled = true;
  enemy.empoweredNextAttack = false;

  state.activeEnemyId = null;
  state.initiative = null;
  state.actedThisRound = { player: false, havel: false };
  state.party.player.guarding = false;
  state.party.havel.guarding = false;
  state.visionCloudedTurns = 0;

  // Spawn interactable Deadbody Box / Dropped Pack / Ash Pile on the enemy's tile!
  if (!state.containers.some((c) => c.sourceEnemyId === enemy.id)) {
    state.containers.push(buildEnemyContainer(enemy, resolution));
  }

  const xp = resolution === 'fled' ? Math.round(enemy.xpReward * 0.8) : enemy.xpReward;
  grantXp(state, xp);

  if (resolution === 'killed') {
    appendLog(
      state,
      'loot',
      `${enemy.name} byl poražen! (+${xp} XP) Na zemi zůstalo tělo — stiskni [F] k prohledání kořisti.`
    );
  } else if (resolution === 'spared') {
    state.calm = Math.min(100, state.calm + 8);
    appendLog(
      state,
      'loot',
      `${enemy.name} složil zbraň a vykoupil si odchod! (+${xp} XP, +8 Klid) Na zemi zanechal vak — stiskni [F].`
    );
  } else {
    const fleeLine =
      enemy.dnd.archetype === 'beast'
        ? `${enemy.name} ztratil odvahu a uprchl do tmy!`
        : enemy.dnd.archetype === 'undead'
          ? `${enemy.name} se rozplynul v mlze a ustoupil z chodby!`
          : `${enemy.name} zpanikařil a prchl ze sklepení!`;
    appendLog(
      state,
      'loot',
      `${fleeLine} (+${xp} XP) Na dlažbě zůstaly stopy a kořist — stiskni [F].`
    );
  }

  if (enemy.id === 'wraith_censer') {
    appendLog(
      state,
      'combo',
      'Cesta k zapečetěné bráně 3. patra (Žíla Carbunculi) je volná!'
    );
  }
}

function checkMoraleAfterPlayerAttack(
  state: GameState,
  enemy: DungeonEnemy,
  damageDealt: number,
  roll: RollFn
): void {
  if (enemy.hp <= 0 || enemy.defeated) return;

  if (enemy.moraleState === 'surrendering') {
    enemy.moraleState = 'fleeing';
    enemy.overrideIntent = buildMoraleOverrideIntent(enemy, 'fleeing');
    appendLog(
      state,
      'warning',
      `${enemy.name} vykřikl zděšením nad porušenou kapitulací a hledá únik!`
    );
    return;
  }

  if (enemy.moraleState === 'fleeing') return;

  const hpRatio = enemy.hp / enemy.maxHp;
  const trigger: 'low_hp' | 'heavy_hit' | null =
    hpRatio <= enemy.dnd.fleeHpRatio
      ? 'low_hp'
      : damageDealt >= Math.ceil(enemy.maxHp * 0.35) && hpRatio <= 0.65
        ? 'heavy_hit'
        : null;

  if (!trigger) return;

  const check = evaluateEnemyMorale(enemy, trigger, roll);
  if (!check.checked || !check.broken) return;

  enemy.moraleState = check.nextState;
  enemy.overrideIntent = buildMoraleOverrideIntent(enemy, check.nextState);
  const badge = `Morálka MOU d20: ${check.d20}${check.mod >= 0 ? '+' : ''}${check.mod}=${check.total} vs DC ${check.dc}`;

  if (check.nextState === 'surrendering') {
    appendLog(
      state,
      'combo',
      `${enemy.name} klesl na koleno a zvedá ruce! „Dost, mnichu — nech mě žít a dám ti svůj lup!“ ([6] Přijmout kapitulaci)`,
      badge
    );
  } else if (check.nextState === 'fleeing') {
    appendLog(
      state,
      'combo',
      `${enemy.name} ztratil odvahu (INT ${enemy.dnd.abilities.int}) — v příštím kole se pokusí prchnout!`,
      badge
    );
  } else if (check.nextState === 'shaken') {
    appendLog(
      state,
      'roll',
      `${enemy.name} je zviklaný a ztrácí jistotu.`,
      badge
    );
  }
}

/** Finds a passable, enemy-free retreat tile strictly away from the enemy (never walks through enemies!). */
function findSafeRetreatTile(state: GameState, enemy: DungeonEnemy): { x: number; y: number } | null {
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
  customRoll?: RollFn
): { state: GameState; sound: 'hit' | 'crit' | 'miss' | 'combo' | 'heal' | 'retreat' } {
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

    const retreatTile = findSafeRetreatTile(next, enemy);
    if (retreatTile) {
      next.x = retreatTile.x;
      next.y = retreatTile.y;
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

  const darkPenalty = !next.floors[next.floor].isOutdoors && next.torchFuel <= 0;
  const calmMod = getCalmModifiers(next.calm);
  const clouded = (next.visionCloudedTurns ?? 0) > 0;
  const partyDisadv = darkPenalty || calmMod.disadvantage || clouded;
  let sound: 'hit' | 'crit' | 'miss' | 'combo' | 'heal' = 'hit';

  // ── HAVEL ACTIONS ──────────────────────────────────────────────────────────
  if (action === 'havel_flail' && !next.actedThisRound.havel) {
    next.actedThisRound.havel = true;
    const adv = enemy.conditions.includes('blinded') || enemy.conditions.includes('frightened');
    const mode = resolveRollMode(adv, partyDisadv);
    const rolled = rollD20Mode(roll, mode);
    const d20 = rolled.value;
    const modTag = formatRollModeTag(mode);
    const atkBonus = next.party.havel.stats.sil + 2 + calmMod.attackBonus;
    const total = d20 + atkBonus;
    if (d20 === 20 || total >= enemy.ac) {
      const rawDmg = roll(6) + next.party.havel.stats.sil + (d20 === 20 ? 5 : 2);
      const mitigated = computeDamageAgainstEnemy(rawDmg, enemy, 'steel');
      const dmg = mitigated.damage;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      setEnemyCondition(enemy, 'unbalanced');
      sound = d20 === 20 ? 'crit' : 'hit';
      pushFx(next, {
        id: next.nextLogId,
        target: 'enemy',
        text: mitigated.resisted ? `-${dmg} (Odolnost) · Rozhozen!` : `-${dmg} · Rozhozen!`,
        tone: d20 === 20 ? 'crit' : 'hit',
        shake: d20 === 20 ? 11 : 6,
        hitFlash: true,
      });
      appendLog(
        next,
        'combat',
        mitigated.resisted
          ? `Havel zasáhl cepem za ${dmg} HP (ocel oslabena přízrakem!), ale vyvedl cíl z rovnováhy!`
          : `Havel zasáhl okovaným cepem za ${dmg} HP a vyvedl cíl z rovnováhy! (Postupka připravena pro Dýku)`,
        `${modTag ? modTag + ' · ' : ''}d20: ${d20}${atkBonus >= 0 ? '+' : ''}${atkBonus}=${total} vs AC ${enemy.ac}`
      );
      checkMoraleAfterPlayerAttack(next, enemy, dmg, roll);
    } else {
      sound = 'miss';
      pushFx(next, {
        id: next.nextLogId,
        target: 'enemy',
        text: 'Mimo!',
        tone: 'miss',
        shake: 2,
        hitFlash: false,
      });
      appendLog(
        next,
        'roll',
        'Havlův cep sklouzl po krytu nepřítele.',
        `${modTag ? modTag + ' · ' : ''}d20: ${d20}${atkBonus >= 0 ? '+' : ''}${atkBonus}=${total} vs AC ${enemy.ac}`
      );
    }
  } else if (action === 'havel_guard' && !next.actedThisRound.havel) {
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
  else if (action === 'player_dagger' && !next.actedThisRound.player) {
    next.actedThisRound.player = true;
    const isUnbalanced = enemy.conditions.includes('unbalanced');
    const isBlinded = enemy.conditions.includes('blinded');
    const isFrightened = enemy.conditions.includes('frightened');
    const mode = resolveRollMode(isUnbalanced || isBlinded || isFrightened, partyDisadv);
    const rolled = rollD20Mode(roll, mode);
    const d20 = rolled.value;
    const modTag = formatRollModeTag(mode);
    const mod = next.party.player.stats.obr + 2 + calmMod.attackBonus;
    const total = d20 + mod;

    if (isBlinded || isUnbalanced || d20 === 20 || total >= enemy.ac) {
      let rawDmg = roll(6) + next.party.player.stats.obr + 2;
      let comboLabel = '';
      if (isBlinded) {
        rawDmg = rawDmg * 2;
        removeEnemyCondition(enemy, 'blinded');
        comboLabel = 'POSTUPKA · ZÁKEŘNÝ ZÁSAH';
        sound = 'combo';
      } else if (isUnbalanced) {
        rawDmg += 6;
        removeEnemyCondition(enemy, 'unbalanced');
        setEnemyCondition(enemy, 'bleeding');
        comboLabel = 'POSTUPKA · PRŮRAZ ZBROJÍ';
        sound = 'combo';
      } else {
        sound = d20 === 20 ? 'crit' : 'hit';
      }

      const mitigated = comboLabel
        ? { damage: rawDmg, resisted: false, vulnerable: false }
        : computeDamageAgainstEnemy(rawDmg, enemy, 'steel');
      const dmg = mitigated.damage;

      enemy.hp = Math.max(0, enemy.hp - dmg);
      pushFx(next, {
        id: next.nextLogId,
        target: 'enemy',
        text: comboLabel
          ? `-${dmg} · ${comboLabel}!`
          : mitigated.resisted
            ? `-${dmg} HP (Odolnost: Ocel)`
            : `-${dmg} HP`,
        tone: comboLabel ? 'combo' : d20 === 20 ? 'crit' : 'hit',
        shake: comboLabel ? 13 : 6,
        hitFlash: true,
      });
      appendLog(
        next,
        comboLabel ? 'combo' : 'combat',
        comboLabel
          ? `${comboLabel}! Využil jsi odkryté slabiny — dýka zasáhla za ${dmg} HP!`
          : mitigated.resisted
            ? `Dýka prošla mlhou jen za ${dmg} HP (přízrak odolává oceli — zkus [6] Modlitbu nebo jej rozhoď)!`
            : `Zasáhl jsi dýkou za ${dmg} HP.`,
        `${modTag ? modTag + ' · ' : ''}d20: ${d20}${mod >= 0 ? '+' : ''}${mod}=${total} vs AC ${enemy.ac}`
      );
      checkMoraleAfterPlayerAttack(next, enemy, dmg, roll);
    } else {
      sound = 'miss';
      pushFx(next, {
        id: next.nextLogId,
        target: 'enemy',
        text: 'Vyhnul se',
        tone: 'miss',
        shake: 1,
        hitFlash: false,
      });
      appendLog(
        next,
        'roll',
        'Tvůj výpad dýkou minul cíl.',
        `${modTag ? modTag + ' · ' : ''}d20: ${d20}${mod >= 0 ? '+' : ''}${mod}=${total} vs AC ${enemy.ac}`
      );
    }
  } else if (action === 'player_smoke' && !next.actedThisRound.player) {
    if (next.belt.smokePellets <= 0) return { state, sound: 'miss' };
    next.actedThisRound.player = true;
    next.belt.smokePellets -= 1;
    // Duration = 2 turns so blinded survives enemy's turn and stays playable for Písař's next Zákeřný zásah (2×)!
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
      'Hodil jsi sirnou dýmovou šišku! Nepřítel je oslepen — v příštím kole dýka spustí Zákeřný zásah (2×) a těžký úder nepřítele je narušen.'
    );
  } else if (action === 'player_bandage' && !next.actedThisRound.player) {
    if (next.belt.bandages <= 0) return { state, sound: 'miss' };
    next.actedThisRound.player = true;
    next.belt.bandages -= 1;
    const pRatio = next.party.player.hp / next.party.player.maxHp;
    const hRatio = next.party.havel.hp / next.party.havel.maxHp;
    const target = pRatio <= hRatio ? next.party.player : next.party.havel;
    const heal = 8 + next.party.player.stats.duv;
    target.hp = Math.min(target.maxHp, target.hp + heal);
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
    appendLog(next, 'narrative', `Bylinným obvazem jsi ošetřil (${target.name} +${heal} HP, +6 Klid).`);
  } else if (action === 'player_tactic' && !next.actedThisRound.player) {
    const meta = getTacticalActionMeta(enemy, next);
    if (meta.disabledReason) return { state, sound: 'miss' };
    next.actedThisRound.player = true;

    const playerCha = next.party.player.stats.cha ?? 2;
    const enemyMouMod = abilityMod(enemy.dnd.abilities.mou);

    if (meta.kind === 'intimidate_fire') {
      if (next.torchFuel < 10 && next.belt.torches > 0) {
        next.belt.torches -= 1;
        next.torchFuel = 80;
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
        enemy.hp = Math.max(0, enemy.hp - fireDmg);

        if (enemy.hp <= 0) {
          sound = 'combo';
          pushFx(next, {
            id: next.nextLogId,
            target: 'enemy',
            text: `-${fireDmg} · Oheň!`,
            tone: 'combo',
            shake: 7,
            hitFlash: true,
          });
          appendLog(next, 'combo', `Plamen pochodně ožehl ${enemy.name} (-${fireDmg} HP) a zahnal ho navždy!`, badge);
          grantEnemyResolutionRewards(next, enemy, 'killed');
          return { state: next, sound };
        }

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
            `Vykročil jsi s planoucí pochodní! ${enemy.name} zakňučel před žárem a vzal nohy na ramena!`,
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
          `Šlehl jsi pochodní! ${enemy.name} couvl (-${fireDmg} HP) a má Nevýhodu k dalšímu útoku.`,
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
          `Máchl jsi pochodní, ale ${enemy.name} vycenil tesáky a neustoupil.`,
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
          `Přijal jsi Vítovu kapitulaci. „Pátá cihla na východní stěně, bratře…“ šeptl a zmizel ze sklepení.`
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
            `Tvůj pevný hlas zlomil odpor! ${enemy.name} odhodil zbraň a vykoupil si volný odchod.`,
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
          `${enemy.name} zaváhal nad tvou výzvou! Je zviklaný a jeho další úder má Nevýhodu.`,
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
    return { state: next, sound };
  }

  // If both party members acted, resolve enemy turn!
  if (next.actedThisRound.player && next.actedThisRound.havel) {
    resolveEnemyTurn(next, enemy, roll, false);
  }

  return { state: next, sound };
}

function resolveEnemyTurn(
  state: GameState,
  enemy: DungeonEnemy,
  roll: RollFn,
  isOpportunityAttack = false
): void {
  // Bleeding tick first (only on full enemy turn, not opportunity attack)
  if (!isOpportunityAttack && enemy.conditions.includes('bleeding')) {
    enemy.hp = Math.max(0, enemy.hp - 3);
    appendLog(state, 'combat', `${enemy.name} krvácí (-3 HP).`);
    if (enemy.hp <= 0) {
      grantEnemyResolutionRewards(state, enemy, 'killed');
      return;
    }
  }

  // Morale outcomes before attacking!
  if (!isOpportunityAttack && enemy.moraleState === 'fleeing') {
    enemy.lastActionWasAttack = false;
    grantEnemyResolutionRewards(state, enemy, 'fled');
    return;
  }

  if (!isOpportunityAttack && enemy.moraleState === 'surrendering') {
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

  const wasEmpowered = Boolean(enemy.empoweredNextAttack && intent.kind === 'heavy');
  const disrupted =
    Boolean(intent.disruptable) &&
    (enemy.conditions.includes('blinded') || enemy.conditions.includes('unbalanced'));

  if (total >= effectiveAc) {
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
      `${isOpportunityAttack ? 'Příležitostný útok! ' : ''}${enemy.name} zaútočil (${intent.label}), ale ${target.name} ránu vykryl!`,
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

  // Check defeat condition (both down or player down)
  if (state.party.player.hp <= 0 || (state.party.havel.hp <= 0 && state.party.player.hp <= 4)) {
    state.mode = 'gameover';
    state.outcome = 'defeat';
    state.activeEnemyId = null;
    state.initiative = null;
    appendLog(
      state,
      'warning',
      'Družina podlehla v hlubinách. Havel tě v poslední chvíli odtáhl k východu do Infirmaria.'
    );
  }
}

export function finishExpeditionVictory(state: GameState): GameState {
  const next = cloneState(state);
  next.mode = 'gameover';
  next.outcome = 'victory';
  next.activeEnemyId = null;
  next.initiative = null;
  return next;
}

// ═════════════════════════════════════════════════════════════════════════════
// FOCULUS & COQUINA (Monastery Upper Hall · Floor -1)
// ═════════════════════════════════════════════════════════════════════════════

/** Same game, same dungeon and enemies; a new-run entry point in the added monastery hall. */
export function createMonasteryVisit(seed = 1465): GameState {
  const next = createInitialGameState(seed, true);
  const p = HOME_POS.preview;
  next.floor = MONASTERY_FLOOR;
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
  return next;
}

/** Only available at the currently inspected real fixture. No remote state or resource transfer. */
export function performHomeAction(state: GameState, action: HomeAction): GameState {
  if (state.floor !== MONASTERY_FLOOR || state.mode !== 'playing' || state.activeEnemyId) return state;
  const front = getFrontCoords(state);
  const fixture = getTileAt(state, state.floor, front.x, front.y)?.facility;
  if (!fixture || fixture !== state.activeInscription?.facility) return state;
  const current = state.monastery;
  const next = cloneState(state);
  const h = next.monastery;
  let message = '';

  switch (action.kind) {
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
      if (fixture === 'window' || fixture === 'gossip') return state;
      advanceMonastery(h, action.seconds);
      message = 'Čas v klášteře pokročil o ' + action.seconds / 60 + ' min.';
      break;
    case 'rest': {
      if (fixture !== 'hearth' && fixture !== 'bench') return state;
      const warm = h.fuel > 0;
      const rested = restParty(next, 'Foculus · u krbu', warm);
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
  }
  appendLog(next, 'narrative', message);
  return next;
}
