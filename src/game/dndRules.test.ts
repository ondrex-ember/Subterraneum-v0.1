import test from 'node:test';
import assert from 'node:assert/strict';
import {
  abilityMod,
  chooseEnemyTarget,
  chooseNextEnemyIntentIndex,
  computeDamageAgainstEnemy,
  evaluateEnemyMorale,
  getEnemyAttackRollMode,
  getIntelligenceProfile,
  getTacticalActionMeta,
  resolveRollMode,
  rollD20Mode,
} from './dndRules';
import {
  createInitialGameState,
  getEnemyCurrentIntent,
  moveParty,
  performCombatAction,
  takeAllContainerItems,
} from './engine';
import { deriveAudioCues } from './audio/events';
import { derivePresentationEvent } from './presentationEvents';

function makeSequenceRoll(seq: number[]) {
  let i = 0;
  return (_sides: number) => seq[i++ % seq.length];
}

test('D&D ability modifiers, roll modes, and intelligence tiers behave per 5e rules', () => {
  assert.equal(abilityMod(10), 0);
  assert.equal(abilityMod(14), 2);
  assert.equal(abilityMod(9), -1);
  assert.equal(abilityMod(2), -4);

  assert.equal(resolveRollMode(true, false), 'advantage');
  assert.equal(resolveRollMode(false, true), 'disadvantage');
  assert.equal(resolveRollMode(true, true), 'normal');

  assert.equal(rollD20Mode(makeSequenceRoll([4, 17]), 'advantage').value, 17);
  assert.equal(rollD20Mode(makeSequenceRoll([4, 17]), 'disadvantage').value, 4);

  assert.equal(getIntelligenceProfile(0).canFlee, false);
  assert.equal(getIntelligenceProfile(2).tier, 'instinct');
  assert.equal(getIntelligenceProfile(2).canFlee, true);
  assert.equal(getIntelligenceProfile(10).canParley, true);
  assert.equal(getIntelligenceProfile(13).tier, 'mastermind');
});

test('INT 0 enemies never break morale, while INT 2 Wolf breaks morale and flees on low HP', () => {
  const s = createInitialGameState(1465, true);
  const wolf = s.enemies.find((e) => e.id === 'wolf_morava')!;
  wolf.hp = 5; // 5 / 22 = 22.7% <= 35% flee threshold

  const mindless = structuredClone(wolf);
  mindless.dnd.abilities.int = 0;
  const mindlessCheck = evaluateEnemyMorale(mindless, 'low_hp', () => 1);
  assert.equal(mindlessCheck.broken, false);
  assert.equal(mindlessCheck.skippedMindless, true);

  const wolfCheck = evaluateEnemyMorale(wolf, 'low_hp', () => 3);
  assert.equal(wolfCheck.broken, true);
  assert.equal(wolfCheck.nextState, 'fleeing');

  // Engage Wolf on Floor 0 and verify it flees on its turn once morale is fleeing
  s.floor = -2;
  s.x = 40;
  s.y = 13;
  s.dir = 0;
  const engaged = moveParty(s, 'forward', () => 10).state;
  engaged.party.player.hp -= 1;
  assert.equal(engaged.activeEnemyId, 'wolf_morava');
  const engagedWolf = engaged.enemies.find((e) => e.id === 'wolf_morava')!;
  engagedWolf.hp = 6;
  engagedWolf.moraleState = 'fleeing';

  const afterHavel = performCombatAction(engaged, 'havel_guard', () => 10).state;
  const afterPlayer = performCombatAction(afterHavel, 'player_bandage', () => 10);
  const wolfAfter = afterPlayer.state.enemies.find((e) => e.id === 'wolf_morava')!;

  assert.equal(wolfAfter.defeated, true);
  assert.equal(wolfAfter.fled, true);
  assert.equal(afterPlayer.state.activeEnemyId, null);
  assert.ok(afterPlayer.state.party.player.xp > engaged.party.player.xp);
  const event = derivePresentationEvent(afterHavel, afterPlayer.state);
  assert.match(event?.title ?? '', /uprchl/);
});

test('Moravian Wolf reacts to torchlight ecology and can be driven off via [6] Zahnat ohněm', () => {
  const s = createInitialGameState(1465, true);
  s.floor = -2;
  const wolf = s.enemies.find((e) => e.id === 'wolf_morava')!;

  // Bright firelight -> Disadvantage for Wolf; dark outdoors -> Advantage for Wolf
  s.torchFuel = 80;
  assert.equal(getEnemyAttackRollMode(wolf, s), 'disadvantage');
  s.torchFuel = 15;
  assert.equal(getEnemyAttackRollMode(wolf, s), 'advantage');

  // Fire intimidation tactic drives Wolf off when player rolls high and Wolf fails morale save
  s.torchFuel = 80;
  s.activeEnemyId = 'wolf_morava';
  assert.equal(getTacticalActionMeta(wolf, s).kind, 'intimidate_fire');

  // Sequence: d20 adv (16, 18) for intimidation, d3=2 for fire damage, d20=2 for Wolf's morale save -> flees!
  const res = performCombatAction(s, 'player_tactic', makeSequenceRoll([16, 18, 2, 2]));
  const wolfAfter = res.state.enemies.find((e) => e.id === 'wolf_morava')!;
  assert.equal(wolfAfter.defeated, true);
  assert.equal(wolfAfter.fled, true);
  assert.equal(res.state.activeEnemyId, null);
});

test('INT 10 Smuggler Vít targets unshielded Scribe, surrenders when broken, and accepts peaceful parley', () => {
  const s = createInitialGameState(1465, true);
  s.x = 3;
  s.y = 4;
  s.dir = 0;
  const engaged = moveParty(s, 'forward', () => 10).state;
  const vit = engaged.enemies.find((e) => e.id === 'smuggler_vit')!;

  // Clever targeting: quick dagger targets unshielded Scribe; Havel Shield Wall intercepts!
  const quickIntent = vit.intents.find((i) => i.kind === 'quick')!;
  assert.equal(chooseEnemyTarget(vit, engaged, quickIntent).id, 'player');
  engaged.party.havel.guarding = true;
  assert.equal(chooseEnemyTarget(vit, engaged, quickIntent).id, 'havel');
  engaged.party.havel.guarding = false;

  // Smart intent: with bright torch (88%), Vít selects drain_light next!
  const nextIntentIdx = chooseNextEnemyIntentIndex(vit, engaged);
  assert.equal(vit.intents[nextIntentIdx].kind, 'drain_light');

  // Break Vít's morale with a low roll after wounding him below 40% HP
  vit.hp = 12;
  // Attack roll 15 (hits AC 12), d6 dmg = 2 (+3+2 = 7 dmg -> HP 5/26), morale roll = 2 (fails DC 12)
  const wounded = performCombatAction(engaged, 'havel_strike', makeSequenceRoll([15, 2, 2])).state;
  const vitWounded = wounded.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.equal(vitWounded.moraleState, 'surrendering');
  assert.equal(getEnemyCurrentIntent(vitWounded).kind, 'surrender');
  assert.equal(getTacticalActionMeta(vitWounded, wounded).label, 'Přijmout kapitulaci');

  // Accept surrender via [6] player_tactic -> peaceful resolution with loot, XP, +Calm, and no fall sound!
  const beforeCalm = wounded.calm;
  const parley = performCombatAction(wounded, 'player_tactic', () => 1);
  const vitSpared = parley.state.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.equal(vitSpared.defeated, true);
  assert.equal(vitSpared.spared, true);
  assert.equal(parley.state.activeEnemyId, null);
  assert.ok(parley.state.calm >= beforeCalm);
  const droppedPack = parley.state.containers.find((c) => c.sourceEnemyId === 'smuggler_vit');
  assert.ok(droppedPack && droppedPack.kind === 'dropped_pack');
  const afterLoot = takeAllContainerItems(parley.state, droppedPack.id).state;
  assert.ok(afterLoot.grose > wounded.grose);

  const cues = deriveAudioCues(wounded, parley.state, {
    kind: 'combat',
    action: 'player_tactic',
    result: parley.sound,
  });
  assert.ok(!cues.some((c) => c.id === 'fall' || c.id === 'flailSwing'));
  const event = derivePresentationEvent(wounded, parley.state);
  assert.match(event?.title ?? '', /se vzdal/);
});

test('INT 13 Censer Wraith resists plain steel until exorcised by [6] Modlitba and forces VUL save on curse', () => {
  const s = createInitialGameState(1465, true);
  s.floor = 2;
  s.activeEnemyId = 'wraith_censer';
  const wraith = s.enemies.find((e) => e.id === 'wraith_censer')!;

  // Plain steel is halved while not exorcised/unbalanced/blinded
  const resisted = computeDamageAgainstEnemy(10, wraith, 'steel');
  assert.equal(resisted.resisted, true);
  assert.equal(resisted.damage, 5);

  // Sacred prayer [6] breaks physical resistance, deals 1.5x sacred damage, and restores Calm
  s.calm = 70;
  const afterPrayer = performCombatAction(s, 'player_tactic', makeSequenceRoll([16, 16, 4]));
  const wraithAfter = afterPrayer.state.enemies.find((e) => e.id === 'wraith_censer')!;
  assert.ok(wraithAfter.conditions.includes('exorcised'));
  assert.ok(wraithAfter.hp < wraith.hp);
  assert.equal(afterPrayer.state.calm, 80);

  // Now plain steel deals FULL damage!
  const unresisted = computeDamageAgainstEnemy(10, wraithAfter, 'steel');
  assert.equal(unresisted.resisted, false);
  assert.equal(unresisted.damage, 10);

  // Wraith curse triggers VUL Saving Throw: high save roll halves Calm loss!
  const curseState = createInitialGameState(1465, true);
  curseState.floor = 2;
  curseState.activeEnemyId = 'wraith_censer';
  curseState.calm = 80;
  curseState.actedThisRound.player = true;
  // Havel guards -> resolves Wraith's curse turn!
  // Attack d20=18 (hits), dmg d100=50, VUL save d20=15 (+2 = 17 >= DC 13 -> saves, only -6 Calm!)
  const afterCurse = performCombatAction(
    curseState,
    'havel_guard',
    makeSequenceRoll([18, 50, 15])
  ).state;
  assert.equal(afterCurse.calm, 74);
  assert.match(afterCurse.logs[0].text, /Záchrana VUL OK/);
});
