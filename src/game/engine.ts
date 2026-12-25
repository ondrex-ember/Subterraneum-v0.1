import { MONASTERY_FLOOR, HOME_POS, createMonasteryState, advanceMonastery, FACILITIES, facilityNote, FUEL_SECONDS, FUEL_LABEL, HOME_FUEL_MAX, JOB_DEFS, canStartJob, type HomeAction, type HomeStock } from './monasteryData';
import { createInitialEnemies, createInitialFloors } from './dungeonData';
import {
  Direction,
  DungeonEnemy,
  DungeonTile,
  FloorId,
  GameState,
  LogEntry,
  PartyMember,
} from './types';

export const DIR_VECTORS: Record<Direction, { dx: number; dy: number; label: string; short: string }> = {
  0: { dx: 0, dy: -1, label: 'Sever', short: 'S' },
  1: { dx: 1, dy: 0, label: 'Východ', short: 'V' },
  2: { dx: 0, dy: 1, label: 'Jih', short: 'J' },
  3: { dx: -1, dy: 0, label: 'Západ', short: 'Z' },
};

export type RollFn = (sides: number) => number;

export const defaultRoll: RollFn = (sides) => Math.floor(Math.random() * sides) + 1;

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

export function revealAround(state: GameState, floorId: FloorId, cx: number, cy: number): void {
  const map = state.floors[floorId];
  const radius = map.isOutdoors || floorId===MONASTERY_FLOOR ? 2 : 1;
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

export function createInitialGameState(seed = 1465, autoStart = false): GameState {
  const floors = createInitialFloors(seed);
  const enemies = createInitialEnemies();

  const state: GameState = {
    mode: autoStart ? 'playing' : 'title',
    outcome: null,
    seed,
    floor: 1,
    x: 3,
    y: 8,
    dir: 0, // Facing North straight down an open 5-tile vaulted stone corridor!
    steps: 0,
    torchFuel: 88,
    calm: 92,
    hasKey: false,
    grose: 14,
    antimonyFound: 0,
    foliosFound: 0,
    secretsFound: 0,
    totalSecrets: 1,
    monastery:createMonasteryState(),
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
        stats: { sil: 0, obr: 2, odo: 1, duv: 3, vul: 2 },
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
        stats: { sil: 3, obr: 1, odo: 2, duv: 1, vul: 1 },
        guarding: false,
      },
    },
    floors,
    enemies,
    activeEnemyId: null,
    combatTurn: 'party',
    actedThisRound: { player: false, havel: false },
    activeInscription: null,
    logs: [],
    nextLogId: 1,
    lastFx: null,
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
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  return map.tiles[y][x];
}

export function getEnemyAt(state: GameState, floorId: FloorId, x: number, y: number): DungeonEnemy | undefined {
  return state.enemies.find((e) => !e.defeated && e.floor === floorId && e.x === x && e.y === y);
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
    tile.kind === 'monastery_up' || tile.kind === 'monastery_down' || tile.kind === 'foculus_up'
  );
}

export function getFrontCoords(state: GameState): { x: number; y: number } {
  const v = DIR_VECTORS[state.dir];
  return { x: state.x + v.dx, y: state.y + v.dy };
}

export function turnParty(state: GameState, delta: -1 | 1): GameState {
  if (state.mode !== 'playing' || state.activeEnemyId) return state;
  const next = cloneState(state);
  next.dir = (((next.dir + delta) % 4) + 4) % 4 as Direction;
  next.activeInscription = null;
  return next;
}

export function moveParty(
  state: GameState,
  moveKind: 'forward' | 'backward' | 'strafe_left' | 'strafe_right',
  roll: RollFn = defaultRoll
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
  next.activeInscription = null;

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

  // Check if an enemy stands on target tile -> engage in corridor combat right in front!
  const enemy = getEnemyAt(next, next.floor, tx, ty);
  if (enemy) {
    next.activeEnemyId = enemy.id;
    next.combatTurn = 'party';
    next.actedThisRound = { player: false, havel: false };
    next.party.player.guarding = false;
    next.party.havel.guarding = false;
    appendLog(
      next,
      'combat',
      `V chodbě před tebou stojí ${enemy.name}! (${enemy.subtitle})`
    );
    return { state: next, moved: false, bumpReason: 'combat_start' };
  }

  next.x = tx;
  next.y = ty;
  next.steps += 1;
  revealAround(next, next.floor, tx, ty);

  // Torch consumption indoors
  const currentMap = next.floors[next.floor];
  if(next.floor===MONASTERY_FLOOR){
    advanceMonastery(next.monastery,10); // local simulation, not Chronicon time
  } else if (!currentMap.isOutdoors) {
    next.torchFuel = Math.max(0, next.torchFuel - 2);
    if (next.torchFuel === 0) {
      next.calm = Math.max(10, next.calm - 6);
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
    const save = roll(20) + next.party.player.stats.odo;
    next.torchFuel = Math.max(0, next.torchFuel - 8);
    if (save < 12) {
      next.party.player.hp = Math.max(1, next.party.player.hp - 3);
      next.calm = Math.max(10, next.calm - 8);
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
    next.activeEnemyId = aheadEnemy.id;
    next.combatTurn = 'party';
    next.actedThisRound = { player: false, havel: false };
    appendLog(
      next,
      'combat',
      `Ze stínu před tebou vystoupil ${aheadEnemy.name}! Připrav družinu.`
    );
  }

  return { state: next, moved: true, steppedWater };
}

function facingHomeFacility(state:GameState){
  if(state.floor!==MONASTERY_FLOOR)return undefined;
  const here=getTileAt(state,state.floor,state.x,state.y);
  if(here?.wallFacility?.face===state.dir)return here.wallFacility.facility;
  const front=getFrontCoords(state);
  return getTileAt(state,state.floor,front.x,front.y)?.facility;
}

export function getContextualInteractLabel(state: GameState): string | null {
  if (state.activeEnemyId) return null;
  const here = getTileAt(state, state.floor, state.x, state.y);
  const frontPos = getFrontCoords(state);
  const front = getTileAt(state, state.floor, frontPos.x, frontPos.y);

  if(state.floor===MONASTERY_FLOOR&&(here?.kind==='hatch_down'||front?.kind==='hatch_down'))return 'Sestoupit moravským poklopem do podzemí';
  if(state.floor===1&&here?.kind==='foculus_up')return 'Vystoupat žebříkem do Foculu';
  if(here?.kind==='monastery_up')return 'Vystoupat do Foculu a kuchyně';
  if(here?.kind==='monastery_down')return 'Sestoupit do klášterního háje';
  if(front?.kind==='monastery_up')return 'Vystoupat do Foculu a kuchyně';
  if(front?.kind==='monastery_down')return 'Sestoupit do klášterního háje';
  const facility=facingHomeFacility(state);if(facility)return FACILITIES[facility].label;
  if (here?.kind === 'hatch_up') return 'Vylézt žebříkem nahoru do křovin (Chronicon)';
  if (here?.kind === 'hatch_down') return 'Sestoupit poklopem zpět do sklepení';
  if (here?.kind === 'stairs_down') return 'Sestoupit do 2. patra (Zatopená krypta)';
  if (here?.kind === 'stairs_up') return 'Vystoupat do 1. patra (Staré sklepy)';
  if (here?.kind === 'alcove' && here.loot && !here.loot.collected) return `Prohledat výklenek: ${here.loot.label}`;
  if (here?.kind === 'shrine') return 'Prohlédnout Boží muka u cesty';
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

export function interactDungeon(
  state: GameState,
  mode: 'default' | 'force' = 'default',
  roll: RollFn = defaultRoll
): { state: GameState; sound: 'none' | 'door' | 'secret' | 'stairs' | 'loot' | 'fail' } {
  if (state.mode !== 'playing' || state.activeEnemyId) {
    return { state, sound: 'none' };
  }

  const next = cloneState(state);
  const here = getTileAt(next, next.floor, next.x, next.y);
  const frontPos = getFrontCoords(next);
  const front = getTileAt(next, next.floor, frontPos.x, frontPos.y);

  // The new hatch leads to the original expedition spawn, not the grove escape hatch.
  // The same party, inventory, enemies, explored map, fuel and local home state travel with the player.
  if(next.floor===MONASTERY_FLOOR&&(here?.kind==='hatch_down'||front?.kind==='hatch_down')){
    const dest=HOME_POS.cellar;next.floor=1;next.x=dest.x;next.y=dest.y;next.dir=dest.dir;
    next.activeInscription=null;revealAround(next,1,dest.x,dest.y);
    appendLog(next,'narrative','Otevřel jsi moravský dubový poklop a sestoupil do starých sklepů. Před tebou se táhne Bertoldova chodba.');
    return {state:next,sound:'stairs'};
  }
  if(next.floor===1&&here?.kind==='foculus_up'){
    const dest=HOME_POS.hatch;next.floor=MONASTERY_FLOOR;next.x=dest.x;next.y=dest.y;next.dir=dest.dir;
    next.activeInscription=null;revealAround(next,next.floor,dest.x,dest.y);
    appendLog(next,'narrative','Vystoupal jsi žebříkem a zavřel za sebou moravský poklop ve Foculu.');
    return {state:next,sound:'stairs'};
  }

  // Independent connection between the surface and the new upper monastery floor.
  if(next.floor===0&&(here?.kind==='monastery_up'||front?.kind==='monastery_up')){
    const dest=HOME_POS.entry;next.floor=MONASTERY_FLOOR;next.x=dest.x;next.y=dest.y;next.dir=dest.dir;
    next.activeInscription=null;revealAround(next,next.floor,dest.x,dest.y);
    appendLog(next,'narrative','Po kamenných schodech jsi vstoupil do kláštera. V Foculu žhne krb, vedle voní kuchyně.');
    return {state:next,sound:'stairs'};
  }
  if(next.floor===MONASTERY_FLOOR&&(here?.kind==='monastery_down'||front?.kind==='monastery_down')){
    const dest=HOME_POS.garden;next.floor=0;next.x=dest.x;next.y=dest.y;next.dir=dest.dir;
    next.activeInscription=null;revealAround(next,0,dest.x,dest.y);
    appendLog(next,'narrative','Vrátil ses do klášterního háje.');
    return {state:next,sound:'stairs'};
  }
  const facility=facingHomeFacility(next);
  if(facility){
    next.activeInscription=facilityNote(facility);return {state:next,sound:'none'};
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
    if (here.note) next.activeInscription = here.note;
    return { state: next, sound: 'loot' };
  }
  if (here?.note && (here.kind === 'inscription' || here.kind === 'shrine')) {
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
      appendLog(
        next,
        'warning',
        useSil
          ? 'Mříž jen hlasitě zařinčela, zámek drží. Zkus najít klíč v západním výklenku.'
          : 'Paklíč se smekl a zlomil. Můžeš zkusit sílu nebo najít klíč v západním výklenku.',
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
      appendLog(
        next,
        'roll',
        'Spára je podezřelá, ale západku jsi zatím nenahmatal. Zkus to znovu s lepším světlem.',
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

  return { state: next, sound: 'none' };
}

export function relightTorch(state: GameState): GameState {
  if (state.mode !== 'playing' || state.floor===MONASTERY_FLOOR || state.belt.torches <= 0) return state;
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
// TACTICAL IN-CORRIDOR COMBAT (d20 + Intent + Party Combos)
// ═════════════════════════════════════════════════════════════════════════════

export type CombatActionId =
  | 'havel_flail' // Setup: Unbalanced!
  | 'havel_guard' // Shield wall / Guard party
  | 'player_dagger' // Finisher: Armor-piercing bleed on Unbalanced, or Ambush Crit on Blinded!
  | 'player_smoke' // Setup: Blinded!
  | 'player_bandage' // Heal wounded ally
  | 'retreat';

function getActiveEnemy(state: GameState): DungeonEnemy | undefined {
  if (!state.activeEnemyId) return undefined;
  return state.enemies.find((e) => e.id === state.activeEnemyId && !e.defeated);
}

export function getEnemyCurrentIntent(enemy: DungeonEnemy) {
  return enemy.intents[enemy.intentIndex % enemy.intents.length];
}

function rollAttack(roll: RollFn, disadvantage: boolean, advantage: boolean): number {
  const r1 = roll(20);
  if (advantage && !disadvantage) return Math.max(r1, roll(20));
  if (disadvantage && !advantage) return Math.min(r1, roll(20));
  return r1;
}

export function performCombatAction(
  state: GameState,
  action: CombatActionId,
  roll: RollFn = defaultRoll
): { state: GameState; sound: 'hit' | 'crit' | 'miss' | 'combo' | 'heal' | 'retreat' } {
  if (state.mode !== 'playing' || !state.activeEnemyId) {
    return { state, sound: 'miss' };
  }

  const next = cloneState(state);
  const enemy = getActiveEnemy(next);
  if (!enemy) {
    next.activeEnemyId = null;
    return { state: next, sound: 'miss' };
  }

  if (action === 'retreat') {
    next.activeEnemyId = null;
    next.calm = Math.max(0, next.calm - 8);
    // Step back 1 tile if passable
    const backDir = ((next.dir + 2) % 4) as Direction;
    const bv = DIR_VECTORS[backDir];
    const backTile = getTileAt(next, next.floor, next.x + bv.dx, next.y + bv.dy);
    if (isPassable(backTile)) {
      next.x += bv.dx;
      next.y += bv.dy;
    }
    appendLog(next, 'warning', `Družina ustoupila z dosahu nepřítele (${enemy.name} zůstává v chodbě).`);
    return { state: next, sound: 'retreat' };
  }

  const darkPenalty = !next.floors[next.floor].isOutdoors && next.torchFuel <= 0;
  let sound: 'hit' | 'crit' | 'miss' | 'combo' | 'heal' = 'hit';

  // ── HAVEL ACTIONS ──────────────────────────────────────────────────────────
  if (action === 'havel_flail' && !next.actedThisRound.havel) {
    next.actedThisRound.havel = true;
    const adv = enemy.conditions.includes('blinded');
    const d20 = rollAttack(roll, darkPenalty, adv);
    const total = d20 + next.party.havel.stats.sil + 2;
    if (d20 === 20 || total >= enemy.ac) {
      const dmg = roll(6) + next.party.havel.stats.sil + (d20 === 20 ? 5 : 2);
      enemy.hp = Math.max(0, enemy.hp - dmg);
      if (!enemy.conditions.includes('unbalanced')) {
        enemy.conditions.push('unbalanced');
      }
      sound = d20 === 20 ? 'crit' : 'hit';
      next.lastFx = {
        id: next.nextLogId,
        target: 'enemy',
        text: `-${dmg} · Rozhozen!`,
        tone: d20 === 20 ? 'crit' : 'hit',
        shake: d20 === 20 ? 11 : 6,
        hitFlash: true,
      };
      appendLog(
        next,
        'combat',
        `Havel zasáhl okovaným cepem za ${dmg} HP a vyvedl cíl z rovnováhy! (Postupka připravena pro Dýku)`,
        `d20: ${d20}+${next.party.havel.stats.sil + 2}=${total} vs AC ${enemy.ac}`
      );
    } else {
      sound = 'miss';
      next.lastFx = {
        id: next.nextLogId,
        target: 'enemy',
        text: 'Mimo!',
        tone: 'miss',
        shake: 2,
        hitFlash: false,
      };
      appendLog(
        next,
        'roll',
        `Havlův cep sklouzl po krytu nepřítele.`,
        `d20: ${d20}+${next.party.havel.stats.sil + 2}=${total} vs AC ${enemy.ac}`
      );
    }
  } else if (action === 'havel_guard' && !next.actedThisRound.havel) {
    next.actedThisRound.havel = true;
    next.party.havel.guarding = true;
    next.party.player.guarding = true;
    sound = 'heal';
    next.lastFx = {
      id: next.nextLogId,
      target: 'havel',
      text: 'Štítová hradba (+3 AC)',
      tone: 'heal',
      shake: 0,
      hitFlash: false,
    };
    appendLog(
      next,
      'narrative',
      'Havel zaujal štítový postoj v úzké chodbě — kryje celou družinu (+3 AC a poloviční zranění v tomto kole).'
    );
  }

  // ── PLAYER ACTIONS ─────────────────────────────────────────────────────────
  else if (action === 'player_dagger' && !next.actedThisRound.player) {
    next.actedThisRound.player = true;
    const isUnbalanced = enemy.conditions.includes('unbalanced');
    const isBlinded = enemy.conditions.includes('blinded');
    const d20 = rollAttack(roll, darkPenalty, isUnbalanced || isBlinded);
    const mod = next.party.player.stats.obr + 2;
    const total = d20 + mod;

    if (isBlinded || isUnbalanced || d20 === 20 || total >= enemy.ac) {
      let dmg = roll(6) + next.party.player.stats.obr + 2;
      let comboLabel = '';
      if (isBlinded) {
        dmg = dmg * 2;
        enemy.conditions = enemy.conditions.filter((c) => c !== 'blinded');
        comboLabel = 'POSTUPKA · ZÁKEŘNÝ ZÁSAH';
        sound = 'combo';
      } else if (isUnbalanced) {
        dmg += 6;
        enemy.conditions = enemy.conditions.filter((c) => c !== 'unbalanced');
        if (!enemy.conditions.includes('bleeding')) enemy.conditions.push('bleeding');
        comboLabel = 'POSTUPKA · PRŮRAZ ZBROJÍ';
        sound = 'combo';
      } else {
        sound = d20 === 20 ? 'crit' : 'hit';
      }

      enemy.hp = Math.max(0, enemy.hp - dmg);
      next.lastFx = {
        id: next.nextLogId,
        target: 'enemy',
        text: comboLabel ? `-${dmg} · ${comboLabel}!` : `-${dmg} HP`,
        tone: comboLabel ? 'combo' : d20 === 20 ? 'crit' : 'hit',
        shake: comboLabel ? 13 : 6,
        hitFlash: true,
      };
      appendLog(
        next,
        comboLabel ? 'combo' : 'combat',
        comboLabel
          ? `${comboLabel}! Využil jsi odkryté slabiny — dýka zasáhla za ${dmg} HP!`
          : `Zasáhl jsi dýkou za ${dmg} HP.`,
        `d20: ${d20}+${mod}=${total} vs AC ${enemy.ac}`
      );
    } else {
      sound = 'miss';
      next.lastFx = {
        id: next.nextLogId,
        target: 'enemy',
        text: 'Vyhnul se',
        tone: 'miss',
        shake: 1,
        hitFlash: false,
      };
      appendLog(
        next,
        'roll',
        'Tvůj výpad dýkou minul cíl.',
        `d20: ${d20}+${mod}=${total} vs AC ${enemy.ac}`
      );
    }
  } else if (action === 'player_smoke' && !next.actedThisRound.player) {
    if (next.belt.smokePellets <= 0) return { state, sound: 'miss' };
    next.actedThisRound.player = true;
    next.belt.smokePellets -= 1;
    if (!enemy.conditions.includes('blinded')) enemy.conditions.push('blinded');
    sound = 'combo';
    next.lastFx = {
      id: next.nextLogId,
      target: 'enemy',
      text: 'Oslepen dýmem!',
      tone: 'combo',
      shake: 4,
      hitFlash: false,
    };
    appendLog(
      next,
      'combo',
      'Hodil jsi sirnou dýmovou šišku! Nepřítel je oslepen — další útok má výhodu a dýka spustí Zákeřný zásah.'
    );
  } else if (action === 'player_bandage' && !next.actedThisRound.player) {
    if (next.belt.bandages <= 0) return { state, sound: 'miss' };
    next.actedThisRound.player = true;
    next.belt.bandages -= 1;
    // Heal whoever has lower HP ratio
    const pRatio = next.party.player.hp / next.party.player.maxHp;
    const hRatio = next.party.havel.hp / next.party.havel.maxHp;
    const target = pRatio <= hRatio ? next.party.player : next.party.havel;
    const heal = 8 + next.party.player.stats.duv;
    target.hp = Math.min(target.maxHp, target.hp + heal);
    next.calm = Math.min(100, next.calm + 6);
    sound = 'heal';
    next.lastFx = {
      id: next.nextLogId,
      target: target.id,
      text: `+${heal} HP · Obvaz`,
      tone: 'heal',
      shake: 0,
      hitFlash: false,
    };
    appendLog(next, 'narrative', `Bylinným obvazem jsi ošetřil (${target.name} +${heal} HP, +6 Klid).`);
  }

  // Check if enemy died
  if (enemy.hp <= 0) {
    enemy.defeated = true;
    next.activeEnemyId = null;
    next.grose += 12;
    if (enemy.lootItem === 'antimony') next.antimonyFound += 1;
    else if (enemy.lootItem === 'forbidden_folio') next.foliosFound += 1;
    else if (enemy.lootItem === 'cellar_key') next.hasKey = true;
    else if (enemy.lootItem) next.belt[enemy.lootItem] += 1;

    grantXp(next, enemy.xpReward);
    appendLog(
      next,
      'loot',
      `${enemy.name} byl poražen! Získáno +${enemy.xpReward} XP a kořist: ${enemy.lootText}.`
    );

    // Victory check if guardian of Floor 2 defeated!
    if (enemy.id === 'wraith_censer') {
      appendLog(
        next,
        'combo',
        'Cesta k zapečetěné bráně 3. patra (Žíla Carbunculi) je volná!'
      );
    }
    return { state: next, sound };
  }

  // If both party members acted, resolve enemy turn!
  if (next.actedThisRound.player && next.actedThisRound.havel) {
    resolveEnemyTurn(next, enemy, roll);
  }

  return { state: next, sound };
}

function resolveEnemyTurn(state: GameState, enemy: DungeonEnemy, roll: RollFn): void {
  // Bleeding tick first
  if (enemy.conditions.includes('bleeding')) {
    enemy.hp = Math.max(0, enemy.hp - 3);
    appendLog(state, 'combat', `${enemy.name} krvácí (-3 HP).`);
    if (enemy.hp <= 0) {
      enemy.defeated = true;
      state.activeEnemyId = null;
      grantXp(state, enemy.xpReward);
      appendLog(state, 'loot', `${enemy.name} podlehl zraněním (+${enemy.xpReward} XP).`);
      return;
    }
  }

  const intent = getEnemyCurrentIntent(enemy);
  const blinded = enemy.conditions.includes('blinded');
  // Target Havel preferentially (frontline shield) unless Havel is down
  const target = state.party.havel.hp > 0 ? state.party.havel : state.party.player;
  const effectiveAc = target.ac + (target.guarding ? 3 : 0);
  const d20 = rollAttack(roll, blinded, false);
  const total = d20 + enemy.atkBonus;

  if (total >= effectiveAc) {
    const [minD, maxD] = intent.damageRange;
    let dmg = minD + Math.floor((roll(100) / 100) * (maxD - minD + 1));
    if (target.guarding) dmg = Math.max(1, Math.floor(dmg * 0.5));
    target.hp = Math.max(0, target.hp - dmg);

    if (intent.kind === 'drain_light') {
      state.torchFuel = Math.max(0, state.torchFuel - 12);
    }
    if (intent.kind === 'curse' || intent.kind === 'howl') {
      const willReduce = Math.max(2, 10 - state.party.player.stats.vul * 2);
      state.calm = Math.max(0, state.calm - willReduce);
    }

    state.lastFx = {
      id: state.nextLogId,
      target: target.id,
      text: `-${dmg} HP`,
      tone: intent.kind === 'curse' ? 'fear' : 'hit',
      shake: 8,
      hitFlash: true,
    };
    appendLog(
      state,
      'warning',
      `${enemy.name}: ${intent.label} → ${target.name} utrpěl ${dmg} HP!`,
      `d20: ${d20}+${enemy.atkBonus}=${total} vs AC ${effectiveAc}`
    );
  } else {
    appendLog(
      state,
      'roll',
      `${enemy.name} zaútočil (${intent.label}), ale ${target.name} ránu vykryl!`,
      `d20: ${d20}+${enemy.atkBonus}=${total} vs AC ${effectiveAc}`
    );
  }

  // Clear one-round buffs and advance enemy intent
  state.party.player.guarding = false;
  state.party.havel.guarding = false;
  enemy.conditions = enemy.conditions.filter((c) => c !== 'blinded');
  enemy.intentIndex = (enemy.intentIndex + 1) % enemy.intents.length;
  state.actedThisRound = { player: false, havel: false };

  // Check defeat condition (both down or player down)
  if (state.party.player.hp <= 0 || (state.party.havel.hp <= 0 && state.party.player.hp <= 4)) {
    state.mode = 'gameover';
    state.outcome = 'defeat';
    state.activeEnemyId = null;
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
  return next;
}

/** Same game, same dungeon and enemies; a new-run entry point in the added monastery hall. */
export function createMonasteryVisit(seed=1465):GameState {
  const next=createInitialGameState(seed,true),p=HOME_POS.preview;
  next.floor=MONASTERY_FLOOR;next.x=p.x;next.y=p.y;next.dir=p.dir;
  next.logs=[];next.nextLogId=1;revealAround(next,next.floor,p.x,p.y);
  appendLog(next,'narrative','Foculus. Krb hřeje, z kuchyně se ozývá práce. Schodiště vede zpět do háje a podzemí.');
  return next;
}
/** Only available at the currently inspected real fixture. No remote state or resource transfer. */
export function performHomeAction(state:GameState,action:HomeAction):GameState {
  if(state.floor!==MONASTERY_FLOOR||state.mode!=='playing'||state.activeEnemyId)return state;
  const fixture=facingHomeFacility(state);
  if(!fixture||fixture!==state.activeInscription?.facility)return state;
  const current=state.monastery,next=cloneState(state),h=next.monastery;
  let message='';
  switch(action.kind){
    case 'fuel':{
      if(fixture!=='hearth'||current.stock[action.fuel]<1||current.fuel>=HOME_FUEL_MAX)return state;
      h.stock[action.fuel]--;h.fuel=Math.min(HOME_FUEL_MAX,h.fuel+FUEL_SECONDS[action.fuel]);message='Přiloženo: '+FUEL_LABEL[action.fuel]+'.';break;
    }
    case 'sweep':
      if(fixture!=='hearth'||(current.lastSweep!==null&&current.time-current.lastSweep<86400)||current.fuel===0&&current.lastSweep===null)return state;
      h.lastSweep=h.time;h.stock.ash+=4;h.stock.carbonBlack+=4;message='Vymetl jsi 4 dávky popela a 4 sazí.';break;
    case 'window':
      if(fixture==='gardenWindow'){h.gardenWindowOpen=h.gardenWindowOpen===false;message=h.gardenWindowOpen?'Otevřel jsi okno do zahrady.':'Zavřel jsi okno do zahrady.';break;}
      if(fixture!=='window')return state;
      h.windowOpen=!h.windowOpen;message=h.windowOpen?'Otevřel jsi okenici.':'Zavřel jsi okenici.';break;
    case 'candle':
      if(fixture!=='hearth')return state;h.candleLit=!h.candleLit;message=h.candleLit?'Svíce na římse hoří.':'Svíce na římse zhasla.';break;
    case 'incense':
      if(fixture!=='incense'||h.stock.incense<1||h.incenseUntil>h.time)return state;
      h.stock.incense--;h.incenseUntil=h.time+600;message='Rozžhavil jsi kadidelnici.';break;
    case 'wait':
      if(fixture==='window'||fixture==='gardenWindow'||fixture==='gossip')return state;
      advanceMonastery(h,action.seconds);message='Čas v klášteře pokročil o '+(action.seconds/60)+' min.';break;
    case 'start':{
      const d=JOB_DEFS[action.job];
      if(d.facility!==fixture||!canStartJob(h,action.job))return state;
      for(const [k,n] of Object.entries(d.inputs))h.stock[k as keyof HomeStock]-=n!;
      h.jobs.push({id:action.job,readyAt:h.time+d.duration,collected:false});message='Připravil jsi dávku: '+d.label+'.';break;
    }
    case 'collect':{
      const d=JOB_DEFS[action.job],j=h.jobs.find(j=>j.id===action.job&&!j.collected);
      if(d.facility!==fixture||!j||j.readyAt>h.time)return state;
      j.collected=true;h.stock[d.output]++;message='Hotovo: '+d.label+'.';break;
    }
  }
  appendLog(next,'narrative',message);
  return next;
}
