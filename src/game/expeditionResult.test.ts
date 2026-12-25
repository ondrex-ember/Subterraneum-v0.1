import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialGameState,
  createMonasteryVisit,
  finishExpeditionReturn,
  finishExpeditionVictory,
  interactDungeon,
  performCombatAction,
} from './engine';
import { ANTIMONY_LIMIT, buildExpeditionResult } from './expeditionResult';
import { equipItem } from './partyActions';
import { listExpeditionResults, loadExpeditionState, saveExpeditionState } from './saveState';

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

test('the result holds only differences, worn gear included, antimony at most 4', () => {
  let s = createMonasteryVisit(7);s.expeditionStarted=true;
  assert.deepEqual(buildExpeditionResult(finishExpeditionReturn(s))!.items, {}, 'nothing done, nothing reported');
  s.bag = { ...s.bag, torch_resin: 1, mail_shirt: 1, antimony: 9 };
  s.grose += 18;
  s = equipItem(s, 'havel', 'mail_shirt');
  const r = buildExpeditionResult(finishExpeditionReturn(s))!;
  assert.deepEqual(r.items, { torch_resin: -2, mail_shirt: 1, antimony: ANTIMONY_LIMIT });
  assert.deepEqual([r.outcome, r.grose, r.injuryDays, r.expeditionId], ['retreat', 18, 0, s.expeditionId]);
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
