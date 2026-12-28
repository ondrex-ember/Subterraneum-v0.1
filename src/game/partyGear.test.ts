import test from 'node:test';
import assert from 'node:assert/strict';
import {
  combatActionBlocker,
  createInitialGameState,
  finishExpeditionVictory,
  getContextualInteractLabel,
  getTileAt,
  grantXp,
  interactDungeon,
  moveParty,
  performCombatAction,
  relightTorch,
  takeAllContainerItems,
} from './engine';
import { formatIntentDetail } from './dndRules';
import { derivePresentationEvent } from './presentationEvents';
import { BAG_PLACES, bagCount, bagPlacesUsed } from './inventory';
import { ITEM_CATALOG, ITEM_IDS, itemDef } from './itemCatalog';
import { dropItem, equipItem, setQuickSlot, unequipItem, useItem } from './partyActions';
import { loadExpeditionState, saveExpeditionState } from './saveState';
import type { GameState } from './types';

const fresh = () => createInitialGameState(1465, true);
const enemy = (s: GameState, id = 'smuggler_vit') => s.enemies.find((e) => e.id === id)!;
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};
function facing(id: string, x: number, y: number, dir: 0 | 1 | 2 | 3, roll: () => number = () => 10): GameState {
  const s = fresh();
  s.floor = enemy(s, id).floor;
  Object.assign(s, { x, y, dir });
  return moveParty(s, 'forward', roll).state;
}
const fightVit = (roll?: () => number) => facing('smuggler_vit', 3, 4, 0, roll);

test('catalog: every item has both languages and gear says who wears it', () => {
  for (const id of ITEM_IDS) {
    const d = itemDef(id);
    assert.ok(d.name.en && d.name.cs && d.desc.en && d.desc.cs, id);
    if (['weapon', 'offhand', 'armor', 'relic'].includes(d.category)) assert.ok(d.wearers?.length, id);
    if (d.damage) assert.ok(!d.wearers?.includes('player'), `${id}: the Scribe sheds no blood`);
  }
  for (const id of ['dagger', 'iron_flail', 'torch_resin', 'antimony', 'bread', 'kutna'] as const) {
    assert.ok('scriptorium' in ITEM_CATALOG[id], id);
  }
});

test('starting gear gives the original AC 12 and 14', () => {
  const { player, havel } = fresh().party;
  assert.equal(player.ac, 12);
  assert.equal(havel.ac, 14);
});

test('found gear: bodies lie on free, reachable floor and wearing it changes the numbers', () => {
  let s = fresh();
  for (const body of s.containers) assert.equal(getTileAt(s, body.floor, body.x, body.y)?.kind, 'floor', body.id);
  s.floor = 2;
  Object.assign(s, { x: 2, y: 5, dir: 1 });
  assert.match(getContextualInteractLabel(s)!, /pavézník/);
  s = interactDungeon(s).state;
  s = takeAllContainerItems(s, s.activeContainerId!).state;
  assert.equal(bagCount(s, 'pavise'), 1);
  assert.equal(derivePresentationEvent(s, equipItem(s, 'havel', 'pavise')), null, 'putting gear on is no loot');
  s = equipItem(equipItem(s, 'havel', 'pavise'), 'havel', 'mail_shirt');
  assert.equal(s.party.havel.ac, 17);
  assert.equal(bagCount(s, 'wooden_shield'), 1);
  assert.equal(bagCount(s, 'gambeson'), 1);
  s = equipItem(s, 'player', 'gambeson');
  assert.equal(s.party.player.ac, 14);
  assert.equal(equipItem(s, 'player', 'mail_shirt'), s);
  // Gear and levels do not mix
  grantXp(s, 100);
  assert.equal(s.party.havel.ac, 18);
  s = unequipItem(s, 'havel', 'armor');
  assert.equal(s.party.havel.ac, 14);
  // The folio underfoot comes next, then the searched body only says so
  s = interactDungeon(s).state;
  assert.equal(bagCount(s, 'forbidden_folio'), 1);
  s = interactDungeon(s).state;
  assert.equal(s.activeContainerId, null);
  assert.match(s.logs[0].text, /jen prach/);
});

test('scapular raises will, no shield means no shield wall', () => {
  let s = fresh();
  s.bag.scapular = 1;
  s = equipItem(s, 'player', 'scapular');
  assert.equal(s.party.player.stats.vul, 3);
  s = unequipItem(s, 'havel', 'offhand');
  Object.assign(s, { x: 3, y: 4, dir: 0 });
  s = moveParty(s, 'forward', () => 10).state;
  assert.match(combatActionBlocker(s, 'havel_guard')!, /nemá štít/);
  assert.equal(performCombatAction(s, 'havel_guard', () => 10).state, s);
  assert.equal(equipItem(s, 'havel', 'wooden_shield'), s, 'no changing in a fight');
});

test('silver ignores the wraith resistance, steel does not', () => {
  const hit = (weapon: 'iron_flail' | 'silvered_sword') => {
    const s = facing('wraith_censer', 5, 5, 2);
    s.party.havel.gear.weapon = weapon;
    const before = enemy(s, 'wraith_censer').hp;
    return before - enemy(performCombatAction(s, 'havel_strike', seq(15, 4)).state, 'wraith_censer').hp;
  };
  assert.equal(hit('iron_flail'), 4); // (4+3+2) halved
  assert.equal(hit('silvered_sword'), 8); // 4+3+1
});

test('bag: limited places, refusal keeps the loot, dropped pack holds it and disappears when emptied', () => {
  let s = fresh();
  s.bag = { torch_resin: 5 * (BAG_PLACES - 1), bread: 5 };
  assert.equal(bagPlacesUsed(s), BAG_PLACES);
  s.floor = 2;
  Object.assign(s, { x: 2, y: 5, dir: 1 });
  s = interactDungeon(s).state;
  const refused = takeAllContainerItems(s, s.activeContainerId!);
  assert.equal(refused.tookLoot, false);
  assert.equal(refused.state.containers.find((c) => c.id === 'body_pavisier')!.items.length, 3);
  assert.match(refused.state.logs[0].text, /plný/);

  s = fresh();
  Object.assign(s, { x: 3, y: 7, dir: 0 });
  const before = s.containers.length;
  s = dropItem(dropItem(s, 'bread'), 'bread');
  assert.equal(bagCount(s, 'bread'), 0);
  assert.equal(s.containers.length, before + 1);
  assert.match(getContextualInteractLabel(s)!, /Odložený vak/);
  s = interactDungeon(s).state;
  s = takeAllContainerItems(s, s.activeContainerId!).state;
  assert.equal(bagCount(s, 'bread'), 2);
  assert.equal(s.containers.length, before);
  // Own pack never blocks a door or a secret
  s = dropItem(s, 'bread');
  s.dir = 1;
  assert.match(getContextualInteractLabel(s)!, /cihlu/);
  // Not on the ladder
  Object.assign(s, { x: 3, y: 8 });
  assert.equal(bagCount(dropItem(s, 'bread'), 'bread'), 1);
});

test('consumables: bread heals, torch is not wasted, belt decides what is at hand', () => {
  let s = fresh();
  assert.equal(useItem(s, 'bread'), s);
  s.party.havel.hp = 10;
  s = useItem(s, 'bread');
  assert.equal(s.party.havel.hp, 15);
  s.torchFuel = 100;
  assert.equal(relightTorch(s), s);
  s = setQuickSlot(s, 0, 'torch_resin');
  assert.deepEqual(s.quick, ['torch_resin', 'bandage']);
  s = setQuickSlot(s, 0, 'bandage');
  assert.deepEqual(s.quick, ['bandage', 'torch_resin']);
  Object.assign(s, { x: 3, y: 4, dir: 0, torchFuel: 20 });
  s = moveParty(s, 'forward', () => 10).state;
  assert.match(combatActionBlocker(s, 'player_smoke')!, /opasku/);
  assert.equal(relightTorch(s), s, 'no free torch in a fight');
  const lit = performCombatAction(s, 'player_torch', () => 10).state;
  assert.equal(lit.torchFuel, 100);
  assert.equal(lit.actedThisRound.player, true);
});

test('the Scribe never kills: trip deals no damage and fire leaves 1 HP', () => {
  let s = fightVit();
  s = performCombatAction(s, 'scribe_trip', () => 20).state;
  assert.equal(enemy(s).hp, enemy(s).maxHp);
  s = facing('wolf_morava', 4, 4, 0);
  enemy(s, 'wolf_morava').hp = 1;
  s = performCombatAction(s, 'player_tactic', seq(20, 20, 3, 20)).state;
  assert.equal(enemy(s, 'wolf_morava').hp, 1);
});

test('natural 1 misses even a prepared target', () => {
  const s = fightVit();
  enemy(s).conditions.push('unbalanced');
  assert.equal(performCombatAction(s, 'havel_strike', () => 1).sound, 'miss');
});

test('initiative: a faster enemy strikes before the party', () => {
  // party d20 = 1, enemy d20 = 20, then the attack roll 20
  const s = fightVit(seq(1, 20, 20, 50));
  assert.deepEqual(s.initiative!.order, ['enemy', 'party']);
  assert.ok(s.party.havel.hp < s.party.havel.maxHp || s.party.player.hp < s.party.player.maxHp);
  assert.equal(s.initiative!.round, 1);
  assert.deepEqual(s.actedThisRound, { player: false, havel: false });
});

test('smoke does not survive a retreat, so it cannot be used for free hits', () => {
  let s = fightVit();
  s = performCombatAction(s, 'player_smoke', () => 10).state;
  s = performCombatAction(s, 'retreat', () => 10).state;
  assert.equal(s.activeEnemyId, null);
  assert.deepEqual(enemy(s).conditions, []);
});

test('an enemy reacts from the side as well', () => {
  const s = fresh();
  s.floor = -2;
  Object.assign(s, { x: 46, y: 12, dir: 0 });
  const r = moveParty(s, 'strafe_right', () => 10).state;
  assert.equal(r.activeEnemyId, 'wolf_morava');
  assert.equal(r.dir, 1);
});

test('fallen Havel cannot act, rolls death saves and a bandage gets him up', () => {
  const s = fightVit();
  s.party.havel.hp = 0;
  s.deathSaves = { successes: 0, failures: 0 };
  assert.match(combatActionBlocker(s, 'havel_strike')!, /leží/);
  assert.equal(performCombatAction(s, 'havel_strike', () => 20).state, s);
  // The Scribe alone ends the round; low rolls = a missed attack and a failed save
  const r = performCombatAction(s, 'scribe_trip', () => 5).state;
  assert.equal(r.deathSaves!.failures, 1);
  assert.equal(r.actedThisRound.player, false);
  const up = performCombatAction(r, 'player_bandage', () => 5).state;
  assert.equal(up.deathSaves, null);
  assert.ok(up.party.havel.hp > 0);
  grantXp(s, 100);
  assert.equal(s.party.havel.hp, 0, 'a level does not raise him');
});

test('three failed saves send Havel to the Infirmarium for 1-2 days, he does not die', () => {
  const s = fightVit();
  s.party.havel.hp = 0;
  s.deathSaves = { successes: 0, failures: 2 };
  const r = performCombatAction(s, 'scribe_trip', () => 2).state;
  assert.equal(r.mode, 'gameover');
  assert.equal(r.outcome, 'defeat');
  assert.ok(r.injuryDays >= 1 && r.injuryDays <= 2);
});

test('retreat with the fallen Havel gets him out with 1 HP', () => {
  const s = fightVit();
  s.party.havel.hp = 0;
  s.deathSaves = { successes: 1, failures: 0 };
  const r = performCombatAction(s, 'retreat', () => 12).state;
  assert.equal(r.activeEnemyId, null);
  assert.equal(r.party.havel.hp, 1);
  assert.equal(r.deathSaves, null);
});

test('short rest at the shrine costs a torch and bread', () => {
  const s = fresh();
  s.floor = -2;
  Object.assign(s, { x: 48, y: 11, dir: 0 });
  enemy(s, 'wolf_morava').defeated = true;
  s.floors[-2].tiles = s.floors[-2].tiles.map((r) => [...r]);
  s.floors[-2].tiles[11][48] = { ...s.floors[-2].tiles[11][48], loot: undefined };
  s.party.havel.hp = 1;
  const r = interactDungeon(s).state;
  assert.equal(r.party.havel.hp, 17);
  assert.equal(bagCount(r, 'torch_resin'), 2);
  assert.equal(bagCount(r, 'bread'), 1);
  s.bag = {};
  assert.equal(interactDungeon(s).state.party.havel.hp, 1);
});

test('loot labels tell the truth: both purses hold groats', () => {
  const s = fresh();
  for (const map of Object.values(s.floors))
    for (const tile of map.tiles.flat())
      if (tile.loot && /měšec/.test(tile.loot.label)) assert.ok(tile.loot.items.some((i) => i.item === 'grose'));
});

test('intent names the man who is really in danger', () => {
  const s = facing('wraith_censer', 5, 5, 2);
  const w = enemy(s, 'wraith_censer');
  const drain = w.intents.find((i) => i.kind === 'drain_light')!;
  s.party.havel.hp = 5;
  assert.match(formatIntentDetail(drain, w, s), /na Hanuše/);
  s.party.havel.hp = 32;
  assert.match(formatIntentDetail(drain, w, s), /na Písaře/);
});

test('bumping the wall does not flood the chronicle; victory needs the guardian gone', () => {
  let s = fresh();
  s.dir = 1;
  const before = s.logs.length;
  for (let i = 0; i < 10; i++) s = moveParty(s, 'forward').state;
  assert.equal(s.logs.length, before + 1);
  assert.equal(finishExpeditionVictory(s), s);
});

test('saved expedition loads back exactly as it was', () => {
  const store = new Map<string, string>();
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };
  try {
    assert.equal(loadExpeditionState(), null);
    const s = equipItem({ ...fresh(), bag: { dagger: 1 } }, 'havel', 'dagger');
    saveExpeditionState(s);
    assert.deepEqual(loadExpeditionState(), JSON.parse(JSON.stringify(s)));
    saveExpeditionState({ ...s, mode: 'gameover',outcome:'defeat' });
    assert.equal(loadExpeditionState()?.mode, 'gameover');
  } finally {
    delete (globalThis as { window?: unknown }).window;
  }
});
