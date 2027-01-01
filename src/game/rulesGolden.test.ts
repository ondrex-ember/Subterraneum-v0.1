// Guard of docs/PRAVIDLA-DND.md: the numbers on that card. A test here may change only together
// with the card, after the author has decided the rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { abilityMod, attackHits, computeDamageAgainstEnemy, getCalmModifiers, webEscape } from './dndRules';
import {
  createInitialGameState, fireSling, grantXp, moveParty, performCombatAction,
  resolveRealtimeEnemyStrike, resolveRealtimeMeleeStrike, useBandageOutOfCombat,
} from './engine';
import { combatSoundTrace } from './audio/combatTrace';
import { itemDef } from './itemCatalog';
import { markEnemyEngaged, openingSurprise } from './enemyRoaming';
import { spiderEnemy } from './spiderNest';
import { SPELLS } from './spells';
import { BODY_ALARM, MUSCA_RANGE, MUSCA_SECONDS } from './musca';
import { fatiguePenalty } from './survival';
import { getChunk, patchTile, syncWorldEnemies } from './world/worldStore';
import { VECTORS, caveChunk } from './world/coords';
import type { DungeonEnemy, DungeonTile, GameState, SpiderBrood } from './types';

/** d20 gives the wanted face, every other die gives `other`. */
const dice = (d20: number, other = 1) => (sides: number) => (sides === 20 ? d20 : other);
/** A fixed sequence; running out is an error, so an extra or missing roll is noticed. */
const seq = (...values: number[]) => () => {
  assert.ok(values.length, 'more dice rolled than expected');
  return values.shift()!;
};
const badges = (s: GameState) => s.logs.map((l) => l.rollBadge ?? '').join(' | ');

function duel(): { s: GameState; foe: DungeonEnemy } {
  const start = createInitialGameState(1465, true);
  const vit = start.enemies.find((e) => e.id === 'smuggler_vit')!;
  start.x = vit.x;
  start.y = vit.y + 1;
  start.dir = 0;
  const s = moveParty(start, 'forward', () => 10).state;
  assert.equal(s.activeEnemyId, vit.id);
  const foe = s.enemies.find((e) => e.id === vit.id)!;
  foe.hp = foe.maxHp = 200;
  foe.ac = 15;
  foe.conditions = [];
  return { s, foe };
}
const foeHp = (s: GameState) => s.enemies.find((e) => e.id === 'smuggler_vit')!.hp;

test('ability modifier of an enemy score', () => {
  assert.deepEqual([0, 8, 10, 11, 15, 22].map(abilityMod), [-5, -1, 0, 0, 2, 6]);
});

test('natural 20 always hits, natural 1 always misses', () => {
  assert.equal(attackHits(20, 22, 23), true);
  assert.equal(attackHits(1, 30, 10), false);
  assert.equal(attackHits(12, 15, 15), true);
  assert.equal(attackHits(12, 14, 15), false);
});

test('resistance halves (down, at least 1); vulnerability is x1.5, a house rule', () => {
  const { foe } = duel();
  foe.dnd.resistances = ['steel'];
  foe.dnd.vulnerabilities = ['sacred'];
  assert.equal(computeDamageAgainstEnemy(9, foe, 'steel').damage, 4);
  assert.equal(computeDamageAgainstEnemy(1, foe, 'steel').damage, 1);
  assert.equal(computeDamageAgainstEnemy(10, foe, 'sacred').damage, 15);
  foe.conditions = ['blinded'];
  assert.equal(computeDamageAgainstEnemy(9, foe, 'steel').damage, 9);
});

test('party at level 1', () => {
  const { player, havel } = createInitialGameState(1465, true).party;
  const row = (m: typeof player) => [m.level, m.maxHp, m.base.ac, m.ac, m.xp, m.nextLevelXp];
  assert.deepEqual(row(player), [1, 24, 12, 12, 20, 100]);
  assert.deepEqual(row(havel), [1, 32, 11, 14, 20, 100]);
  assert.deepEqual(player.stats, { sil: 0, obr: 2, odo: 1, duv: 3, vul: 2, cha: 2 });
  assert.deepEqual(havel.stats, { sil: 3, obr: 1, odo: 2, duv: 1, vul: 1, cha: 0 });
});

test('levels: 100 XP, then 180 more, level 3 is the last', () => {
  const s = createInitialGameState(1465, true);
  const { player, havel } = s.party;
  player.hp = 10;
  grantXp(s, 79);
  assert.equal(player.level, 1);
  grantXp(s, 1);
  assert.deepEqual([player.level, player.xp, player.nextLevelXp], [2, 0, 180]);
  assert.deepEqual([player.maxHp, player.hp, player.base.ac, player.stats.duv, player.stats.obr], [29, 16, 13, 4, 3]);
  assert.deepEqual([havel.maxHp, havel.base.ac, havel.stats.sil, havel.stats.odo], [39, 12, 4, 3]);
  grantXp(s, 179);
  assert.equal(player.level, 2);
  grantXp(s, 1);
  assert.deepEqual([player.level, player.maxHp, havel.maxHp, havel.base.ac], [3, 34, 46, 13]);
  grantXp(s, 5000);
  assert.deepEqual([player.level, havel.level], [3, 3]);
});

test('armour class of gear', () => {
  assert.deepEqual(
    (['wooden_shield', 'pavise', 'gambeson', 'mail_shirt', 'silver_ring'] as const).map((id) => itemDef(id).ac),
    [1, 2, 2, 4, 1],
  );
});

test('calm, fatigue and the price of formulae', () => {
  const row = (calm: number) => {
    const c = getCalmModifiers(calm);
    return [c.attackBonus, c.saveBonus, c.acPenalty, c.disadvantage];
  };
  assert.deepEqual(row(80), [0, 1, 0, false]);
  assert.deepEqual(row(79), [0, 0, 0, false]);
  assert.deepEqual(row(36), [0, 0, 0, false]);
  assert.deepEqual(row(35), [-1, -1, 0, true]);
  assert.deepEqual(row(1), [-1, -1, 0, true]);
  assert.deepEqual(row(0), [-2, -2, -2, true]);
  const s = createInitialGameState(1465, true);
  s.floor = 3; // fatigue counts only on the third floor
  const tired = (fatigue: number) => fatiguePenalty({ ...s, survival: { hunger: 0, fatigue, starvationTicks: 0 } });
  assert.deepEqual([54, 55, 84, 85].map(tired), [0, -1, -1, -2]);
  assert.deepEqual([SPELLS.lux.cost, SPELLS.aqua.cost, SPELLS.glacies.cost], [8, 6, 6]);
});

test('a bandage heals 8 + DUV', () => {
  const s = createInitialGameState(1465, true);
  s.party.havel.hp = 1;
  const after = useBandageOutOfCombat(s);
  assert.equal(after.party.havel.hp, 1 + 8 + s.party.player.stats.duv);
});

test('Havel in step combat: d20 + SIL 3 + proficiency 2; a 20 adds one die, a 1 misses', () => {
  const strike = (...rolls: number[]) => {
    const { s } = duel();
    s.party.havel.gear.weapon = null; // bare hands: k2, no bonus
    return performCombatAction(s, 'havel_strike', seq(...rolls)).state;
  };
  const hit = strike(10, 2); // 15 against AC 15
  assert.match(badges(hit), /d20: 10\+5=15 vs AC 15/);
  assert.equal(foeHp(hit), 200 - 5); // die 2 + SIL 3
  assert.equal(foeHp(strike(9)), 200);
  assert.equal(foeHp(strike(20, 2, 2)), 200 - 7);
  assert.equal(foeHp(strike(1)), 200);
});

test('staff trip: d20 + OBR 2 + proficiency 2', () => {
  const { s } = duel();
  const after = performCombatAction(s, 'scribe_trip', dice(11)).state;
  assert.match(badges(after), /d20: 11\+4=15 vs AC 15/);
});

test('sling: d20 + OBR 1 + proficiency 2, two less at four squares', () => {
  for (const [distance, bonus] of [[3, 3], [4, 1]] as const) {
    const s = createInitialGameState(1465, true);
    s.floor = 3;
    s.world.breached = true;
    s.expeditionStarted = true;
    s.torchFuel = 100;
    s.enemies = s.enemies.filter((e) => e.floor !== 3);
    s.bag = { sling: 1, cave_stone: 1 };
    let chunk: ReturnType<typeof getChunk> | undefined, at = 0, cx = 0, cy = 0;
    for (cy = -3; cy <= 3 && !chunk; cy++)
      for (cx = -3; cx <= 3 && !chunk; cx++) {
        if (caveChunk(cx, cy)) continue;
        const found = getChunk(s.world, cx, cy);
        const i = found.tiles.findIndex((t) => t.kind === 'floor');
        if (i >= 0) { chunk = found; at = i; }
      }
    s.x = (cx - 1) * 16 + (at % 16);
    s.y = (cy - 1) * 16 + Math.floor(at / 16);
    s.dir = 1;
    const [dx, dy] = VECTORS[s.dir];
    for (let i = 0; i <= 4; i++) patchTile(s, s.x + dx * i, s.y + dy * i, { kind: 'floor' });
    syncWorldEnemies(s);
    const template = createInitialGameState(1465, true).enemies.find((e) => e.id === 'smuggler_vit')!;
    s.enemies = [{ ...structuredClone(template), id: 'target', floor: 3, x: s.x + dx * distance, y: s.y + dy * distance, ac: 30 }];
    const after = fireSling(s, dice(10)).state;
    assert.match(badges(after), new RegExp(`d20: 10\\+${bonus}=${10 + bonus} vs AC 30`));
  }
});

test('Havel in 3D: charge adds 0 / 1 / 2, style adds 0 / -1 / +2', () => {
  const bonus = (style: 'slash' | 'bash' | 'thrust', charge: number) => {
    const { s, foe } = duel();
    s.party.havel.gear.weapon = null;
    const after = resolveRealtimeMeleeStrike(s, style, charge, [{ enemyId: foe.id, distance: 1 }], dice(2)).state;
    return Number(/d20: 2\+(-?\d+)=/.exec(badges(after))![1]);
  };
  assert.deepEqual([0.34, 0.35, 0.79, 0.8].map((c) => bonus('slash', c)), [5, 6, 6, 7]);
  assert.deepEqual([bonus('bash', 0), bonus('thrust', 0)], [4, 7]);
  const damage = (d20: number) => {
    const { s, foe } = duel();
    s.party.havel.gear.weapon = null;
    foe.ac = 1;
    return resolveRealtimeMeleeStrike(s, 'slash', 0.5, [{ enemyId: foe.id, distance: 1 }], dice(d20, 2)).hits[0].damage;
  };
  assert.deepEqual([damage(19), damage(20)], [5, 7], 'a 20 adds one die in 3D too');
});

test('enemy natural 20 and 1 in step combat', () => {
  const turn = (d20: number, ac: number) => {
    const { s, foe } = duel();
    foe.atkBonus = 5;
    for (const m of [s.party.player, s.party.havel]) { m.ac = ac; m.hp = m.maxHp = 100; }
    s.actedThisRound = { player: true, havel: false };
    const after = performCombatAction(s, 'havel_guard', dice(d20)).state;
    return 200 - after.party.player.hp - after.party.havel.hp;
  };
  assert.ok(turn(20, 99) > 0, 'a 20 hits whatever the armour class');
  assert.equal(turn(1, 0), 0, 'a 1 misses whatever the armour class');
});

test('enemy natural 20 and 1 in 3D combat', () => {
  const strike = (d20: number, ac: number) => {
    const { s, foe } = duel();
    foe.atkBonus = 5;
    for (const m of [s.party.player, s.party.havel]) { m.ac = ac; m.hp = m.maxHp = 100; }
    return resolveRealtimeEnemyStrike(s, foe.id, { blocking: false, perfectParry: false, dodged: false }, dice(d20)).outcome;
  };
  assert.equal(strike(20, 99), 'hit');
  assert.equal(strike(1, 0), 'miss');
});

test('enemy natural 20 and 1 in a spider pack', () => {
  const pack = (d20: number, ac: number) => {
    const start = createInitialGameState(1465, true);
    start.floor = 1;
    start.x = 5;
    start.y = 5;
    start.dir = 0;
    const floor = start.floors[1];
    floor.tiles = floor.tiles.map((row, y) =>
      row.map((_, x): DungeonTile => ({ kind: x === 0 || y === 0 || x === floor.width - 1 || y === floor.height - 1 ? 'wall' : 'floor' })));
    const brood: SpiderBrood = { id: 'mother', homeX: 5, homeY: 7, x0: 2, y0: 2 };
    start.enemies = [
      spiderEnemy('spider_mother', 'mother', 1, 5, 7, brood),
      spiderEnemy('spiderling', 'a', 1, 5, 4, brood),
      spiderEnemy('spiderling', 'b', 1, 4, 5, brood),
    ];
    start.containers = [];
    start.enemies[1].hp = start.enemies[1].maxHp = 40;
    const s = moveParty(start, 'forward', () => 20).state;
    assert.equal(s.activeEnemyId, 'a');
    markEnemyEngaged(s, s.enemies.find((e) => e.id === 'a')!);
    for (const m of [s.party.player, s.party.havel]) { m.ac = ac; m.hp = m.maxHp = 100; }
    s.actedThisRound = { player: true, havel: false };
    const support = combatSoundTrace(performCombatAction(s, 'havel_guard', dice(d20)).state).spiderSupport!;
    assert.ok(support.length, 'the pack joins in');
    return support.map((t) => t.hit);
  };
  assert.ok(pack(20, 99).every(Boolean));
  assert.ok(pack(1, -20).every((hit) => !hit));
});

test('death saves: 10+ success, 1 counts twice, 20 stands him up, three failures end the venture', () => {
  const round = (d20: number, before = { successes: 0, failures: 0 }) => {
    const { s } = duel();
    s.party.havel.hp = 0;
    s.deathSaves = { ...before };
    s.actedThisRound = { player: false, havel: true };
    s.party.player.ac = 99;
    return performCombatAction(s, 'player_smoke', (sides: number) => (sides === 20 ? d20 : 1)).state;
  };
  assert.deepEqual(round(10).deathSaves, { successes: 1, failures: 0 });
  assert.deepEqual(round(9).deathSaves, { successes: 0, failures: 1 });
  assert.deepEqual(round(1).deathSaves, { successes: 0, failures: 2 });
  const up = round(20);
  assert.deepEqual([up.deathSaves, up.party.havel.hp], [null, 1]);
  assert.equal(round(5, { successes: 0, failures: 2 }).mode, 'gameover');
});

test('the coiled snake surprises by passive perception 10 + VUL below 13', () => {
  const walkUp = (vul: number) => {
    const s = createInitialGameState(1465, true);
    s.mode = 'playing';
    s.floor = 1;
    s.x = 5;
    s.y = 6;
    s.dir = 0;
    s.torchFuel = 100;
    s.containers = [];
    const size = 15;
    s.floors[1] = {
      ...s.floors[1], width: size, height: size,
      tiles: Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x): DungeonTile => ({ kind: x === 0 || y === 0 || x === size - 1 || y === size - 1 ? 'wall' : 'floor' }))),
      explored: Array.from({ length: size }, () => Array(size).fill(true)),
    };
    const template = s.enemies.find((e) => e.dnd.archetype === 'beast')!;
    s.enemies = [{ ...structuredClone(template), id: 'snake', sprite: 'giant_snake', floor: 1, x: 5, y: 4, guardian: undefined, guardsObjective: undefined, roam: undefined }];
    s.party.player.stats.vul = vul;
    const after = moveParty(s, 'forward', () => 10).state;
    assert.equal(after.activeEnemyId, 'snake');
    assert.equal(openingSurprise(s, s.enemies[0], true), vul < 3 ? 'enemy' : null);
    return after.logs.some((l) => l.text.includes('Had číhal'));
  };
  assert.equal(walkUp(2), true, 'the Scribe as he starts');
  assert.equal(walkUp(3), false, 'with the scapular');
});

test('a web: k20 + SIL against 12, the great ones with advantage', () => {
  const foe = spiderEnemy('spiderling', 'x', 1, 0, 0); // SIL 6, -2
  assert.equal(webEscape(foe, 12, false, seq(14)).ok, true);
  assert.equal(webEscape(foe, 12, false, seq(13)).ok, false);
  assert.equal(webEscape(foe, 12, true, seq(2, 14)).ok, true);
  assert.equal(SPELLS.aranea.cost, 12);
});

test('incarnation: price, reach, time and how near a roused foe calls the mind back', () => {
  assert.deepEqual([SPELLS.musca.cost, SPELLS.aranea.cost], [12, 12]);
  assert.deepEqual([MUSCA_RANGE, MUSCA_SECONDS, BODY_ALARM], [3, 30, 1.5]);
});
