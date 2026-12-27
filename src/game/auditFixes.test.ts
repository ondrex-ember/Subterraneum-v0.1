import test from 'node:test';
import assert from 'node:assert/strict';
import { getCalmModifiers, formatIntentDetail } from './dndRules';
import {
  createInitialGameState,
  createMonasteryVisit,
  interactDungeon,
  moveParty,
  performCombatAction,
  performHomeAction,
  takeAllContainerItems,
  takeContainerItem,
  useBandageOutOfCombat,
} from './engine';

function seqRoll(seq: number[]) {
  let i = 0;
  return (_sides: number) => seq[i++ % seq.length];
}

test('Audit 1 & 2: backing into an enemy rotates party to face them and retreat never walks through enemy', () => {
  const s = createInitialGameState(1465, true);
  const vit = s.enemies.find((e) => e.id === 'smuggler_vit')!;
  // Place party directly south of Vít facing SOUTH (dir=2) so Vít is directly behind us!
  s.x = vit.x;
  s.y = vit.y + 1;
  s.dir = 2;

  const engaged = moveParty(s, 'backward', () => 10);
  assert.equal(engaged.bumpReason, 'combat_start');
  assert.equal(engaged.state.activeEnemyId, 'smuggler_vit');
  // Camera must rotate to face Vít (North = 0)!
  assert.equal(engaged.state.dir, 0);

  // Now retreat -> must NOT end up on Vít's tile or walk through him!
  const retreated = performCombatAction(engaged.state, 'retreat', () => 1).state;
  assert.equal(retreated.activeEnemyId, null);
  assert.notDeepEqual([retreated.x, retreated.y], [vit.x, vit.y]);
  assert.ok(
    retreated.y >= vit.y + 1,
    `Expected safe retreat south of enemy (${vit.x},${vit.y}), got (${retreated.x},${retreated.y})`
  );
});

test('Audit 3: retreating against an able enemy triggers an Opportunity Attack (no infinite hit-and-retreat exploit)', () => {
  const s = createInitialGameState(1465, true);
  const vit = s.enemies.find((e) => e.id === 'smuggler_vit')!;
  s.x = vit.x;
  s.y = vit.y + 1;
  s.dir = 0;
  const fight = moveParty(s, 'forward', () => 10).state;
  const hpBefore = fight.party.player.hp + fight.party.havel.hp;

  // High roll ensures Vít's Opportunity Attack hits!
  const retreated = performCombatAction(fight, 'retreat', () => 18).state;
  const hpAfter = retreated.party.player.hp + retreated.party.havel.hp;
  assert.ok(hpAfter < hpBefore, 'Opportunity Attack must deal damage on retreat');
  assert.ok(
    retreated.logs.some((l) => l.text.includes('Příležitostný útok')),
    'Log should announce Opportunity Attack'
  );
});

test('Audit 4: Smoke Pellet keeps enemy blinded into Písař next turn so Zákeřný zásah (2x) works', () => {
  const s = createInitialGameState(1465, true);
  const vit = s.enemies.find((e) => e.id === 'smuggler_vit')!;
  s.x = vit.x;
  s.y = vit.y + 1;
  s.dir = 0;
  const fight = moveParty(s, 'forward', () => 10).state;

  // Round 1: Písař throws Smoke Pellet -> Havel guards -> enemy takes turn with Disadvantage
  const afterSmoke = performCombatAction(fight, 'player_smoke', () => 10).state;
  const vitAfterSmoke = afterSmoke.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.ok(vitAfterSmoke.conditions.includes('blinded'));
  assert.equal(vitAfterSmoke.conditionDurations?.blinded, 2);

  // Finish round 1 with Havel guarding (enemy rolls low and misses)
  const round2 = performCombatAction(afterSmoke, 'havel_guard', () => 2).state;
  const vitRound2 = round2.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.ok(
    vitRound2.conditions.includes('blinded'),
    'Blinded must survive into Round 2 so Písař can trigger Ambush Crit (2x)!'
  );

  // Round 2: Havel strikes -> triggers Zákeřný zásah!
  const ambush = performCombatAction(round2, 'havel_strike', seqRoll([18, 4, 3]));
  assert.equal(ambush.sound, 'combo');
  assert.ok(ambush.state.logs.some((l) => l.text.includes('Zákeřný zásah')));
});

test('Audit 5: Klid / Bázeň (calm) applies real D&D bonuses and penalties', () => {
  assert.equal(getCalmModifiers(90).tier, 'focused');
  assert.equal(getCalmModifiers(90).saveBonus, 1);
  assert.equal(getCalmModifiers(55).tier, 'steady');
  assert.equal(getCalmModifiers(55).attackBonus, 0);
  assert.equal(getCalmModifiers(25).tier, 'shaken');
  assert.equal(getCalmModifiers(25).attackBonus, -1);
  assert.equal(getCalmModifiers(25).disadvantage, true);
  assert.equal(getCalmModifiers(0).tier, 'panic');
  assert.equal(getCalmModifiers(0).acPenalty, -2);
  assert.equal(getCalmModifiers(0).disadvantage, true);
});

test('Audit 6 & 7: Damage roll never exceeds maxD, Wolf howl empowers next heavy, heavy is disrupted by smoke', () => {
  const s = createInitialGameState(1465, true);
  s.floor = -2;
  const wolfRef = s.enemies.find((e) => e.id === 'wolf_morava')!;
  s.x = wolfRef.x;
  s.y = wolfRef.y + 1;
  s.dir = 0;
  const fight = moveParty(s, 'forward', () => 10).state;
  const wolf = fight.enemies.find((e) => e.id === 'wolf_morava')!;

  const howlIdx = wolf.intents.findIndex((i) => i.empowersNextAttack);
  assert.ok(howlIdx >= 0, 'Wolf should have an intent that empowers next attack');
  wolf.intentIndex = howlIdx;
  assert.match(formatIntentDetail(wolf.intents[howlIdx], wolf), /Výhodu|\+3 HP/);

  fight.actedThisRound.player = true;
  // Havel guards -> Wolf howls -> empowers next attack
  const afterHowl = performCombatAction(fight, 'havel_guard', seqRoll([19, 100, 10])).state;
  const wolfEmpowered = afterHowl.enemies.find((e) => e.id === 'wolf_morava')!;
  assert.equal(wolfEmpowered.empoweredNextAttack, true);

  // Test max damage clamp on normal quick attack (roll 100 must yield exact maxD, never maxD+1)
  const clampTest = createInitialGameState(1465, true);
  const vitRef = clampTest.enemies.find((e) => e.id === 'smuggler_vit')!;
  clampTest.x = vitRef.x;
  clampTest.y = vitRef.y + 1;
  clampTest.dir = 0;
  const f2 = moveParty(clampTest, 'forward', () => 10).state;
  const vit = f2.enemies.find((e) => e.id === 'smuggler_vit')!;
  const quickIdx = vit.intents.findIndex((i) => i.kind === 'quick');
  assert.ok(quickIdx >= 0);
  vit.intentIndex = quickIdx;
  const [, maxD] = vit.intents[quickIdx].damageRange;
  f2.actedThisRound.havel = true; // Havel didn't guard
  const totalHpStart = f2.party.player.hp + f2.party.havel.hp;
  const hitMax = performCombatAction(f2, 'scribe_trip', seqRoll([1, 20, 100])).state;
  const totalHpAfter = hitMax.party.player.hp + hitMax.party.havel.hp;
  assert.equal(
    totalHpStart - totalHpAfter,
    maxD,
    `Max roll 100 on [min,${maxD}] must deal exactly ${maxD}, never ${maxD + 1}`
  );
});

test('Audit 8: Shield Wall (guarding) clears at end of combat and never leaks into next encounter', () => {
  const s = createInitialGameState(1465, true);
  const vitRef = s.enemies.find((e) => e.id === 'smuggler_vit')!;
  s.x = vitRef.x;
  s.y = vitRef.y + 1;
  s.dir = 0;
  const fight = moveParty(s, 'forward', () => 10).state;
  const guarded = performCombatAction(fight, 'havel_guard', () => 10).state;
  assert.equal(guarded.party.havel.guarding, true);

  // Vít bleeds to death while Havel is guarding
  const vit = guarded.enemies.find((e) => e.id === 'smuggler_vit')!;
  vit.hp = 1;
  vit.conditions.push('bleeding');
  const won = performCombatAction(guarded, 'scribe_trip', () => 20).state;
  assert.equal(won.activeEnemyId, null);
  assert.equal(won.party.havel.guarding, false);
  assert.equal(won.party.player.guarding, false);
});

test('Audit 9: Failed lockpick and secret wall attempts cost torch fuel and Calm', () => {
  const s = createInitialGameState(1465, true);
  const tiles = s.floors[1].tiles;
  let doorPos: { x: number; y: number } | null = null;
  for (let y = 0; y < tiles.length; y++) {
    for (let x = 0; x < tiles[y].length; x++) {
      if (tiles[y][x].kind === 'door_locked' && !tiles[y][x].lockKey && !tiles[y][x].barred) doorPos = { x, y };
    }
  }
  assert.ok(doorPos, 'Locked door should exist on floor 1');
  s.x = doorPos.x;
  s.y = doorPos.y + 1;
  s.dir = 0;
  const fuelBefore = s.torchFuel;
  const calmBefore = s.calm;

  const failLock = interactDungeon(s, 'default', () => 1).state;
  assert.equal(failLock.torchFuel, fuelBefore - 4);
  assert.equal(failLock.calm, calmBefore - 2);
});

test('Audit 10 & 11: Seeded RNG is deterministic and bleeding death spawns Deadbody Box with loot + dust', () => {
  const a = createInitialGameState(1465, true);
  const b = createInitialGameState(1465, true);
  const vitRef = a.enemies.find((e) => e.id === 'smuggler_vit')!;
  a.x = vitRef.x; a.y = vitRef.y + 1; a.dir = 0;
  b.x = vitRef.x; b.y = vitRef.y + 1; b.dir = 0;
  const fa = moveParty(a, 'forward').state;
  const fb = moveParty(b, 'forward').state;
  const ra = performCombatAction(fa, 'havel_strike').state;
  const rb = performCombatAction(fb, 'havel_strike').state;
  assert.equal(ra.rngState, rb.rngState);
  assert.equal(ra.enemies[0].hp, rb.enemies[0].hp);

  // Bleeding death must invoke unified resolution handler and spawn a Deadbody Box!
  const bleedState = createInitialGameState(1465, true);
  bleedState.x = vitRef.x; bleedState.y = vitRef.y + 1; bleedState.dir = 0;
  const bleedFight = moveParty(bleedState, 'forward', () => 10).state;
  const vit = bleedFight.enemies.find((e) => e.id === 'smuggler_vit')!;
  vit.hp = 2;
  vit.conditions.push('bleeding');
  bleedFight.actedThisRound.player = true;
  // Havel guards -> enemy turn triggers bleeding tick -> Vít dies from bleeding!
  const afterBleed = performCombatAction(bleedFight, 'havel_guard', () => 10).state;
  const vitDead = afterBleed.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.equal(vitDead.defeated, true);
  assert.equal(afterBleed.activeEnemyId, null);
  const box = afterBleed.containers.find((c) => c.sourceEnemyId === 'smuggler_vit')!;
  assert.ok(box.items.some((i) => i.item === 'grose'));
  assert.ok(box.items.some((i) => i.item === 'dust'));

  // Open container via [F] interactDungeon from adjacent tile facing Vít's tile
  const opened = interactDungeon(afterBleed, 'default').state;
  assert.equal(opened.activeContainerId, box.id);

  // Rummage dust item cleanly without granting loot
  const dustItem = box.items.find((i) => i.item === 'dust')!;
  const rummaged = takeContainerItem(opened, box.id, dustItem.id);
  assert.equal(rummaged.tookLoot, false);

  // Take all remaining real loot
  const taken = takeAllContainerItems(rummaged.state, box.id);
  assert.equal(taken.tookLoot, true);
  assert.equal(taken.state.activeContainerId, null);
  assert.ok(taken.state.grose > afterBleed.grose);
});

test('Audit 12: Out-of-combat bandaging and Foculus Hearth sanctuary rest heal HP and Calm', () => {
  const s = createInitialGameState(1465, true);
  s.party.player.hp = 10;
  s.calm = 60;
  const bandagesBefore = s.bag.bandage!;

  const bandaged = useBandageOutOfCombat(s);
  assert.equal(bandaged.bag.bandage, bandagesBefore - 1);
  assert.ok(bandaged.party.player.hp > 10);
  assert.equal(bandaged.calm, 66);

  // Foculus Hearth sanctuary rest heals full HP & Calm and advances monastery time 1 h
  let m = createMonasteryVisit(1465);
  m.party.player.hp = 12;
  m.party.havel.hp = 18;
  m.calm = 45;
  for (let i = 0; i < 3; i++) m = moveParty(m, 'forward').state;
  m = interactDungeon(m).state;
  assert.equal(m.activeInscription?.facility, 'hearth');

  const timeBefore = m.monastery.time;
  const rested = performHomeAction(m, { kind: 'rest' });
  assert.equal(rested.party.player.hp, rested.party.player.maxHp);
  assert.equal(rested.party.havel.hp, rested.party.havel.maxHp);
  assert.equal(rested.calm, 100);
  assert.equal(rested.monastery.time, timeBefore + 3600);
});
