import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialGameState,
  grantXp,
  createMonasteryVisit,
  finishExpeditionReturn,
  finishExpeditionVictory,
  interactDungeon,
  performCombatAction,
} from './engine';
import { ANTIMONY_LIMIT, buildExpeditionResult } from './expeditionResult';
import { applyLinkedLaunch } from './expeditionResult';
import { mercText } from './mercenary';
import { equipItem } from './partyActions';
import { listExpeditionResults, loadExpeditionState, saveExpeditionState } from './saveState';
import { parseLinkedExpedition } from './scriptoriumLink';

test('leaving alive ends the expedition only in the Foculus and outside a fight', () => {
  const s = createInitialGameState(7, true);
  assert.equal(finishExpeditionReturn(s), s, 'not from the cellar');
  const up = interactDungeon(s).state;
  assert.equal(up.floor, -1);
  assert.equal(finishExpeditionReturn({ ...up, activeEnemyId: 'x' }).mode, 'playing');
  const r = finishExpeditionReturn(up);
  assert.deepEqual([r.mode, r.outcome, r.injuryDays], ['gameover', 'retreat', 0]);
  assert.equal(finishExpeditionReturn(r), r, 'only once');
});

test('the gate asks for a beaten guardian, not for one certain name', () => {
  const s = createInitialGameState(7, true);
  const boss = s.enemies.find((e) => e.guardian)!;
  const withEnemies = (enemies: typeof s.enemies) => finishExpeditionVictory({ ...s, floor:-1, x:1,y:3,objectiveReached:true,enemies }).outcome;
  assert.equal(withEnemies([{ ...boss, id: 'gen_17' }]), null, 'alive under another ID');
  assert.equal(withEnemies([{ ...boss, id: 'gen_17', defeated: true }]), 'victory');
  assert.equal(withEnemies(s.enemies.filter((e) => !e.guardian&&!e.guardsObjective)), null, 'a map without a guardian gives no free win');
});

test('the result holds only differences, worn gear included, antimony at most 2', () => {
  let s = createMonasteryVisit(7);s.expeditionStarted=true;
  assert.deepEqual(buildExpeditionResult(finishExpeditionReturn(s))!.items, {}, 'nothing done, nothing reported');
  s.bag = { ...s.bag, torch_resin: 1, mail_shirt: 1, antimony: 9 };
  s.grose += 18;
  s = equipItem(s, 'havel', 'mail_shirt');
  const r = buildExpeditionResult(finishExpeditionReturn(s))!;
  assert.deepEqual(r.items, { torch_resin: -2, mail_shirt: 1, antimony: ANTIMONY_LIMIT });
  assert.deepEqual([r.outcome, r.grose, r.injuryDays, r.expeditionId], ['retreat', 18, 0, s.expeditionId]);
});

test('a defeat loses everything found, what was used up stays used up', () => {
  const s = createInitialGameState(7, true);
  s.bag = { ...s.bag, torch_resin: 1, pavise: 1, antimony: 2 };
  s.grose += 30;
  const r = buildExpeditionResult({ ...s, mode: 'gameover', outcome: 'defeat', injuryDays: 1 })!;
  assert.deepEqual(r.items, { torch_resin: -2 });
  assert.equal(r.grose, 0);
});

test('an expedition holds 0, 1 or 2 antimony, never two in one place, and the seed repeats it', () => {
  const seen = [0, 0, 0];
  for (let seed = 1; seed <= 900; seed++) {
    const s = createInitialGameState(seed, true);
    const loot = [
      ...Object.values(s.floors).flatMap((f) => f.tiles.flat().map((t) => t.loot?.items ?? [])),
      ...s.enemies.map((e) => e.loot),
      ...s.containers.map((c) => c.items),
    ];
    const pieces = loot.flat().filter((i) => i.item === 'antimony');
    assert.ok(pieces.every((i) => i.amount === 1));
    assert.ok(loot.every((items) => items.filter((i) => i.item === 'antimony').length <= 1));
    seen[pieces.length]++;
    const again = createInitialGameState(seed, true);
    assert.deepEqual([again.floors, again.enemies], [s.floors, s.enemies]);
  }
  assert.ok(seen.every((n) => n > 250), `about a third each: ${seen}`);
});

test('every run has its own ID', () => {
  const ids = new Set(Array.from({ length: 500 }, () => createInitialGameState(1465, true).expeditionId));
  assert.equal(ids.size, 500);
});

test('the fallen Scribe also puts Havel in the Infirmarium', () => {
  let scribeFell = 0;
  for (let seed = 1; seed <= 60; seed++) {
    let s = createInitialGameState(seed, true);
    const vit = s.enemies[0];
    Object.assign(s, { x: vit.x, y: vit.y + 1, activeEnemyId: vit.id });
    s.party.player.hp = 1;
    for (let i = 0; i < 40 && s.mode === 'playing' && s.activeEnemyId; i++) s = performCombatAction(s, i % 2 ? 'scribe_trip' : 'havel_strike').state;
    if (s.party.player.hp > 0) continue;
    scribeFell++;
    assert.equal(s.outcome, 'defeat');
    assert.ok(s.injuryDays >= 1 && s.injuryDays <= 2);
  }
  assert.ok(scribeFell > 0);
});

test('the result waits for its own confirmation; a failed write keeps the expedition', () => {
  const store = new Map<string, string>();
  let full = false;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('quota');
        store.set(k, v);
      },
      removeItem: (k: string) => void store.delete(k),
    },
  };
  try {
    const s = createMonasteryVisit(7);s.expeditionStarted=true;
    saveExpeditionState(s);
    assert.equal(listExpeditionResults().length,0);
    full = true;
    saveExpeditionState(finishExpeditionReturn(s));
    assert.ok(loadExpeditionState(), 'still there to be finished again');
    full = false;
    saveExpeditionState(finishExpeditionReturn(s));
    assert.equal(loadExpeditionState()?.mode,'gameover');
    assert.equal(listExpeditionResults()[0]?.expeditionId,s.expeditionId);
    saveExpeditionState(finishExpeditionReturn(s));
    assert.equal(listExpeditionResults().length,1);
  } finally {
    delete (globalThis as { window?: unknown }).window;
  }
});

test('a linked expedition keeps the ticket, map, man and tools sent by Scriptorium', () => {
  const x = parseLinkedExpedition('?expedition=exp-000001&seed=77&mercenary=marik&tools=iron_pickaxe,antimony&metallurgia=1')!;
  const s = applyLinkedLaunch(createInitialGameState(x.seed, true, x.mercenary), x.launch);
  assert.deepEqual([s.expeditionId, s.seed, s.party.havel.name, s.launch?.metallurgiaRara], ['exp-000001', 77, 'Mařík', true]);
  assert.match(s.logs[0].text, /s Maříkem/);
  assert.deepEqual([s.bag.iron_pickaxe, s.bag.antimony], [1, undefined]);
  assert.deepEqual(buildExpeditionResult({ ...s, mode: 'gameover', outcome: 'retreat' })!.items, {}, 'a borrowed tool is no find');
  for (const bad of ['', '?expedition=x&seed=7&mercenary=hanus', '?expedition=exp-000001&seed=0&mercenary=hanus', '?expedition=exp-000001&seed=7&mercenary=toString'])
    assert.equal(parseLinkedExpedition(bad), null, bad);
  assert.equal(mercText('Havel nese Havla k Havlovi s Havlem.', 'Hanuš'), 'Hanuš nese Hanuše k Hanušovi s Hanušem.');
});

test('supplies come from Scriptorium and a unique piece lies below only once', () => {
  const link = (more: string) => {
    const x = parseLinkedExpedition('?expedition=exp-000002&seed=77&mercenary=hanus' + more)!;
    return applyLinkedLaunch(createInitialGameState(x.seed, true, x.mercenary), x.launch);
  };
  const below = (s: ReturnType<typeof link>) => s.containers.flatMap((c) => c.items.map((i) => i.item as string));
  const pickaxe = (s: ReturnType<typeof link>) => s.floors[2].tiles.flat().find((t) => t.loot?.items.some((i) => i.item === 'worn_iron_pickaxe'))!.loot!;

  const free = link('');
  assert.deepEqual([free.bag.torch_resin, free.bag.bread, pickaxe(free).collected], [3, 2, false]);
  const poor = link('&torches=1&bread=0&found=');
  assert.deepEqual([poor.bag.torch_resin, poor.bag.bread, poor.bag.bandage], [1, undefined, 3]);
  assert.ok(['pavise', 'mail_shirt', 'silvered_sword', 'silver_ring', 'scapular'].every((id) => below(poor).includes(id)));
  assert.deepEqual([link('&torches=99&bread=x').bag.torch_resin, link('&torches=-4').bag.torch_resin], [3, undefined]);
  assert.deepEqual(buildExpeditionResult({ ...poor, mode: 'gameover', outcome: 'retreat' })!.items, {});

  const s = link('&torches=3&bread=2&found=pavise,silver_ring,worn_iron_pickaxe,nonsense');
  assert.ok(!below(s).includes('pavise') && !below(s).includes('silver_ring') && below(s).includes('mail_shirt'));
  assert.equal(pickaxe(s).collected, true);

  const store = new Map<string, string>();
  (globalThis as { window?: unknown }).window = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  };
  try {
    saveExpeditionState(s);
    const again = loadExpeditionState()!;
    assert.deepEqual([pickaxe(again).collected, below(again)], [true, below(s)], 'nothing comes back after a reload');
  } finally {
    delete (globalThis as { window?: unknown }).window;
  }
});

test('own gear is worn from the start and is neither a find nor a loss', () => {
  const x = parseLinkedExpedition('?expedition=exp-000003&seed=77&mercenary=hanus&found=pavise,mail_shirt,silvered_sword,silver_ring,scapular&gear=pavise,mail_shirt,silvered_sword,silver_ring,scapular,antimony')!;
  const plain = createInitialGameState(77, true, 'hanus');
  const s = applyLinkedLaunch(plain, x.launch);
  assert.deepEqual(s.party.havel.gear, { weapon: 'silvered_sword', offhand: 'pavise', armor: 'mail_shirt', relic: 'silver_ring' });
  assert.equal(s.party.player.gear.relic, 'scapular');
  assert.equal(s.party.havel.ac, plain.party.havel.ac + 4);
  assert.equal(s.party.player.stats.vul, plain.party.player.stats.vul + 1);
  assert.deepEqual([s.bag.antimony, s.bag.wooden_shield, s.bag.pavise], [undefined, undefined, undefined]);
  assert.deepEqual(buildExpeditionResult({ ...s, mode: 'gameover', outcome: 'retreat' })!.items, {});
  const one = applyLinkedLaunch(plain, { ...x.launch, gear: ['mail_shirt'] });
  assert.deepEqual([one.party.havel.gear.weapon, one.party.havel.gear.armor, one.party.havel.gear.relic], ['iron_flail', 'mail_shirt', null]);
});

test('levels kept by Scriptorium: XP only adds up below and goes home even after a defeat', () => {
  const link = (more: string) => {
    const x = parseLinkedExpedition('?expedition=exp-000004&seed=77&mercenary=marik' + more)!;
    return applyLinkedLaunch(createInitialGameState(x.seed, true, x.mercenary), x.launch);
  };
  const s = link('&player=34,14,2,380&man=40,13,2,120,3,3');
  const { player, havel } = s.party;
  assert.deepEqual([player.hp, player.maxHp, player.base.ac, player.ac, player.level, player.xp, player.nextLevelXp], [34, 34, 14, 14, 2, 0, 380]);
  assert.deepEqual([havel.hp, havel.base.ac, havel.ac, havel.stats.sil, havel.stats.obr, havel.nextLevelXp], [40, 13, 16, 3, 3, 120]);
  grantXp(s, 500);
  assert.deepEqual([player.level, player.xp, player.maxHp, havel.level, havel.xp, havel.maxHp], [2, 500, 34, 2, 500, 40]);
  assert.equal(buildExpeditionResult({ ...s, mode: 'gameover', outcome: 'retreat' })!.xp, 500);
  assert.equal(buildExpeditionResult({ ...s, mode: 'gameover', outcome: 'defeat' })!.xp, 500);

  for (const more of ['', '&player=34,14,2,380', '&player=x,14,2,380&man=40,13,2,120,3,3', '&player=34,14,2&man=40,13,2,120,3,3']) {
    const old = link(more);
    assert.deepEqual([old.party.player.maxHp, old.party.havel.maxHp], [24, 32], more);
    grantXp(old, 100);
    assert.equal(old.party.player.level, 2, 'without them the party grows below as before');
    assert.equal(buildExpeditionResult({ ...old, mode: 'gameover', outcome: 'retreat' })!.xp, null);
  }
  const wild = link('&player=9999,99,9,0&man=-5,0,-3,5,99,-99').party;
  assert.deepEqual([wild.player.maxHp, wild.player.base.ac, wild.player.level, wild.player.nextLevelXp], [90, 20, 3, 1]);
  assert.deepEqual([wild.havel.maxHp, wild.havel.base.ac, wild.havel.level, wild.havel.stats.sil, wild.havel.stats.obr], [10, 8, 1, 6, -1]);
});

test('gear chosen in Scriptorium: each piece on the one it was given to, never on one who cannot wear it', () => {
  const wear = (more: string) => {
    const x = parseLinkedExpedition('?expedition=exp-000005&seed=77&mercenary=hanus' + more)!;
    return applyLinkedLaunch(createInitialGameState(x.seed, true, x.mercenary), x.launch);
  };
  const s = wear('&gear=dagger,gambeson,silver_ring&scribe=gambeson,silver_ring');
  assert.deepEqual(s.party.player.gear, { weapon: 'pilgrim_staff', offhand: null, armor: 'gambeson', relic: 'silver_ring' });
  assert.deepEqual(s.party.havel.gear, { weapon: 'dagger', offhand: 'wooden_shield', armor: 'gambeson', relic: null });
  assert.equal(s.party.player.ac, s.party.player.base.ac + 3);
  assert.deepEqual(buildExpeditionResult({ ...s, mode: 'gameover', outcome: 'retreat' })!.items, {});
  const odd = wear('&gear=silvered_sword,scapular,bread&scribe=silvered_sword').party;
  assert.deepEqual([odd.player.gear.weapon, odd.player.gear.relic, odd.havel.gear.weapon], ['pilgrim_staff', 'scapular', 'iron_flail']);
});

test('life in the monastery raises the stats of the scribe by 1 at most, and only his', () => {
  const go = (more: string) => {
    const x = parseLinkedExpedition('?expedition=exp-000006&seed=77&mercenary=hanus' + more)!;
    return applyLinkedLaunch(createInitialGameState(x.seed, true, x.mercenary), x.launch).party;
  };
  const plain = go(''), raised = go('&life=duv,duv,vul,sil,hp&gear=scapular');
  assert.deepEqual(raised.player.base.stats, { ...plain.player.base.stats, duv: plain.player.base.stats.duv + 1, vul: plain.player.base.stats.vul + 1 });
  assert.equal(raised.player.stats.vul, plain.player.stats.vul + 2, 'the scapular still adds its own');
  assert.deepEqual(raised.havel.stats, plain.havel.stats);
});
