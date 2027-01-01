import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialGameState,
  expireRealtimeEnemyCondition,
  moveParty,
  resolveRealtimeEnemyFled,
  resolveRealtimeEnemyStrike,
  resolveRealtimeMeleeStrike,
  resolveRealtimeScribeAction,
  tickRealtimeEnemyBleed,
} from './engine';
import {
  buildRealtimeHudSnapshot,
  createRealtimeCombatRuntime,
  findMeleeTargets,
  PERFECT_PARRY_WINDOW_SEC,
  releaseChargeAttack,
  setShieldBlock,
  startChargeAttack,
  stepRealtimeCombat,
  STRIKE_SPECS,
  triggerDodgeStep,
} from './realtimeCombat';
import { DIR_TO_RAD } from './raycasterMath';

const openArena = (tx: number, ty: number) => tx >= 0 && tx <= 12 && ty >= 0 && ty <= 12;

test('moveParty with realtimeMode=true advances tile cleanly without locking turn-based activeEnemyId', () => {
  const state = createInitialGameState(1465, true);
  // Place a floor-1 enemy right next to the tile we are stepping into
  const foe = state.enemies.find((e) => e.floor === 1 && !e.defeated);
  assert.ok(foe, 'expected an enemy on floor 1');
  foe.x = 3;
  foe.y = 6;

  // Step North from (3,8) to (3,7), directly adjacent to (3,6)
  const rtRes = moveParty(state, 'forward', () => 10, undefined, true);
  assert.equal(rtRes.moved, true);
  assert.equal(rtRes.state.y, 7);
  assert.equal(rtRes.state.activeEnemyId, null);

  // Contrast: classic turn-based mode engages immediately when stepping adjacent
  const tbRes = moveParty(state, 'forward', () => 10, undefined, false);
  assert.equal(tbRes.state.activeEnemyId, foe.id);
});

test('Ultima Underworld II charge, directional reach cones, cleave, and wall LOS blocking', () => {
  const state = createInitialGameState(1465, true);
  assert.ok(state.enemies.length >= 2, 'expected at least 2 enemies in dungeon');

  const e1 = state.enemies[0];
  const e2 = state.enemies[1];
  e1.floor = 1;
  e1.defeated = false;
  e1.x = 5;
  e1.y = 4; // center (5.5, 4.5)
  e2.floor = 1;
  e2.defeated = false;
  e2.x = 6;
  e2.y = 4; // center (6.5, 4.5)

  const rt = createRealtimeCombatRuntime(state);
  const playerX = 5.5;
  const playerY = 5.6;
  const yawNorth = DIR_TO_RAD[0]; // -PI/2 (facing North toward y=4.5)

  // Full-charge Slash (wide 56 deg cone) cleaves both e1 and e2
  const slashTargets = findMeleeTargets(state, rt, playerX, playerY, yawNorth, 'slash', 0.9, openArena);
  assert.equal(slashTargets.length, 2);
  assert.equal(slashTargets[0].enemyId, e1.id);

  // Quick uncharged Slash hits only 1 target
  const quickTargets = findMeleeTargets(state, rt, playerX, playerY, yawNorth, 'slash', 0.2, openArena);
  assert.equal(quickTargets.length, 1);

  // Thrust reaches further (1.82 tiles) than Bash (1.42 tiles)
  rt.enemies.get(e1.id)!.wz = 3.95; // dist = 1.65 tiles
  const bashFar = findMeleeTargets(state, rt, playerX, playerY, yawNorth, 'bash', 1.0, openArena);
  const thrustFar = findMeleeTargets(state, rt, playerX, playerY, yawNorth, 'thrust', 1.0, openArena);
  assert.equal(bashFar.length, 0);
  assert.equal(thrustFar.length, 1);

  // Wall at tile (5, 5) blocks LOS completely
  const wallBlocks = (tx: number, ty: number) => !(tx === 5 && ty === 5) && openArena(tx, ty);
  const blockedTargets = findMeleeTargets(state, rt, playerX, 6.2, yawNorth, 'thrust', 1.0, wallBlocks);
  assert.equal(blockedTargets.length, 0);
});

test('resolveRealtimeMeleeStrike applies D&D 5e Bash interrupt, Thrust 2x ambush, and kill loot container', () => {
  const state = createInitialGameState(1465, true);
  const foe = state.enemies.find((e) => e.floor === 1 && !e.defeated)!;
  foe.hp = 45;
  foe.maxHp = 45;
  foe.ac = 10;
  const solidRoll = (sides: number) => (sides === 20 ? 15 : Math.min(sides, 4));

  // 1. Charged Bash into winding-up enemy interrupts & applies unbalanced
  const bashRes = resolveRealtimeMeleeStrike(
    state,
    'bash',
    0.9,
    [{ enemyId: foe.id, distance: 1.1, flanking: false, enemyWindingUp: true }],
    solidRoll
  );
  assert.equal(bashRes.hits.length, 1);
  assert.equal(bashRes.hits[0].hit, true);
  assert.equal(bashRes.hits[0].interrupted, true);
  assert.equal(bashRes.hits[0].staggered, true);
  const afterBashFoe = bashRes.state.enemies.find((e) => e.id === foe.id)!;
  assert.equal(afterBashFoe.defeated, false);
  assert.ok(afterBashFoe.hp < 45);
  assert.ok(afterBashFoe.conditions.includes('unbalanced'));

  // 2. Thrust into blinded foe deals 2x Zákeřné bodnutí and kills low-HP foe, spawning loot box
  afterBashFoe.hp = 6;
  afterBashFoe.conditions = ['blinded'];
  const thrustRes = resolveRealtimeMeleeStrike(
    bashRes.state,
    'thrust',
    0.85,
    [{ enemyId: foe.id, distance: 1.2, flanking: true, enemyWindingUp: false }],
    solidRoll
  );
  assert.equal(thrustRes.hits.length, 1);
  assert.equal(thrustRes.hits[0].killed, true);
  assert.ok(thrustRes.hits[0].comboLabel.includes('ZÁKEŘNÉ BODNUTÍ'));
  assert.equal(thrustRes.state.enemies.find((e) => e.id === foe.id)!.defeated, true);
  assert.ok(thrustRes.state.containers.some((c) => c.sourceEnemyId === foe.id));
});

test('resolveRealtimeEnemyStrike handles Spatial Dodge, Timed Perfect Parry, and Active Shield Block', () => {
  const state = createInitialGameState(1465, true);
  const foe = state.enemies.find((e) => e.floor === 1 && !e.defeated)!;
  const startHavelHp = state.party.havel.hp;

  // 1. Spatial Dodge -> 0 damage
  const dodgeRes = resolveRealtimeEnemyStrike(
    state,
    foe.id,
    { blocking: false, perfectParry: false, dodged: true },
    () => 18
  );
  assert.equal(dodgeRes.outcome, 'dodged');
  assert.equal(dodgeRes.damage, 0);
  assert.equal(dodgeRes.state.party.havel.hp, startHavelHp);

  // 2. Timed Perfect Parry -> 0 damage + enemy staggered (unbalanced)
  const parryRes = resolveRealtimeEnemyStrike(
    state,
    foe.id,
    { blocking: true, perfectParry: true, dodged: false },
    () => 18
  );
  assert.equal(parryRes.outcome, 'parried');
  assert.equal(parryRes.damage, 0);
  assert.equal(parryRes.state.party.havel.hp, startHavelHp);
  assert.ok(parryRes.state.enemies.find((e) => e.id === foe.id)!.conditions.includes('unbalanced'));

  // 3. Active Shield Block reduces damage by 50% compared to unblocked hit with same roll
  const unblocked = resolveRealtimeEnemyStrike(
    state,
    foe.id,
    { blocking: false, perfectParry: false, dodged: false },
    () => 19
  );
  const blocked = resolveRealtimeEnemyStrike(
    state,
    foe.id,
    { blocking: true, perfectParry: false, dodged: false },
    () => 19
  );
  assert.equal(unblocked.outcome, 'hit');
  assert.equal(blocked.outcome, 'blocked');
  assert.ok(blocked.damage < unblocked.damage, `expected blocked (${blocked.damage}) < unblocked (${unblocked.damage})`);
});

test('stepRealtimeCombat drives full enemy chase -> windup -> strike and player charge/parry/dodge loop', () => {
  const state = createInitialGameState(1465, true);
  // Keep just one enemy close by in an open arena
  const foe = state.enemies.find((e) => e.floor === 1 && !e.defeated)!;
  for (const e of state.enemies) {
    if (e.id !== foe.id) e.defeated = true;
  }
  foe.x = 5;
  foe.y = 4;

  const rt = createRealtimeCombatRuntime(state);
  const playerX = 5.5;
  const playerY = 6.2; // 1.7 tiles south of foe
  const yawNorth = DIR_TO_RAD[0];

  let playerSwingCount = 0;
  let enemyStrikeCount = 0;
  let lastParry = false;

  const callbacks = {
    onPlayerSwingImpact: () => {
      playerSwingCount++;
    },
    onEnemyStrikeImpact: (_id: string, def: { blocking: boolean; perfectParry: boolean; dodged: boolean }) => {
      enemyStrikeCount++;
      lastParry = def.perfectParry;
    },
    onEnemyBleed: () => {},
    onConditionExpire: () => {},
    onEnemyFled: () => {},
    onEnemyTileMoved: () => {},
    onDeathSaveTick: () => {},
  };

  // Start charging a Slash and let it charge past sweet spot, then release
  assert.equal(startChargeAttack(rt, state), true);
  for (let i = 0; i < 16; i++) {
    stepRealtimeCombat(rt, state, playerX, playerY, yawNorth, 0.05, openArena, callbacks);
  }
  assert.ok(rt.player.chargeRatio >= 0.8, `expected charge >= 0.8, got ${rt.player.chargeRatio}`);
  assert.equal(releaseChargeAttack(rt, state), true);

  // Step through swing impact frame
  for (let i = 0; i < 8; i++) {
    stepRealtimeCombat(rt, state, playerX, playerY, yawNorth, 0.04, openArena, callbacks);
  }
  assert.equal(playerSwingCount, 1);

  // Enemy should now have aggroed and be chasing/orbiting/winding up; advance until it winds up and strikes
  const actor = rt.enemies.get(foe.id)!;
  assert.notEqual(actor.aiState, 'idle');

  // Step until enemy is nearly finishing windup, then raise shield right inside PERFECT_PARRY_WINDOW_SEC
  for (let i = 0; i < 80 && enemyStrikeCount === 0; i++) {
    if (actor.aiState === 'windup' && actor.stateTimer <= PERFECT_PARRY_WINDOW_SEC * 0.6 && !rt.player.blocking) {
      setShieldBlock(rt, state, true);
    }
    stepRealtimeCombat(rt, state, playerX, playerY, yawNorth, 0.05, openArena, callbacks);
  }
  assert.equal(enemyStrikeCount, 1);
  assert.equal(lastParry, true);
  assert.equal(actor.aiState, 'staggered');

  // Verify quick-step dodge displaces player smoothly
  assert.equal(triggerDodgeStep(rt, yawNorth, 0, 1), true);
  const dodgeStep = stepRealtimeCombat(rt, state, playerX, playerY, yawNorth, 0.05, openArena, callbacks);
  assert.ok(Math.hypot(dodgeStep.dodgeDx, dodgeStep.dodgeDy) > 0.15);

  // Verify HUD snapshot reflects focused enemy & style
  const hud = buildRealtimeHudSnapshot(rt, state, playerX, playerY);
  assert.equal(hud.focusedEnemy?.id, foe.id);
  assert.equal(hud.style, 'slash_right'); // default donor guard is right-hand slash
  assert.equal(STRIKE_SPECS[hud.style].id, 'slash_right');
});

test('Písař real-time skills, bleed ticks, condition expiry, and fleeing resolution work without activeEnemyId', () => {
  const state = createInitialGameState(1465, true);
  const foe = state.enemies.find((e) => e.floor === 1 && !e.defeated)!;
  foe.hp = 20;
  foe.maxHp = 20;
  foe.ac = 10;

  // 1. Scribe trip applies unbalanced
  const trip = resolveRealtimeScribeAction(state, 'scribe_trip', foe.id, () => 18);
  assert.equal(trip.ok, true);
  assert.equal(trip.interrupted, true);
  assert.ok(trip.state.enemies.find((e) => e.id === foe.id)!.conditions.includes('unbalanced'));

  // 2. Smoke blinds enemy & consumes 1 smoke_pellet
  const smoke = resolveRealtimeScribeAction(trip.state, 'player_smoke', foe.id, () => 12);
  assert.equal(smoke.ok, true);
  assert.ok(smoke.state.enemies.find((e) => e.id === foe.id)!.conditions.includes('blinded'));

  // 3. Expire blinded condition cleanly
  const expired = expireRealtimeEnemyCondition(smoke.state, foe.id, 'blinded');
  assert.equal(expired.enemies.find((e) => e.id === foe.id)!.conditions.includes('blinded'), false);

  // 4. Bleed tick deals 3 HP
  expired.enemies.find((e) => e.id === foe.id)!.conditions.push('bleeding');
  const bled = tickRealtimeEnemyBleed(expired, foe.id);
  assert.equal(bled.enemies.find((e) => e.id === foe.id)!.hp, 17);

  // 5. Bandage heals wounded Havel in real-time
  bled.party.havel.hp = 10;
  const healed = resolveRealtimeScribeAction(bled, 'player_bandage', foe.id, () => 10);
  assert.equal(healed.ok, true);
  assert.ok(healed.state.party.havel.hp > 10);

  // 6. Fleeing resolution marks enemy defeated & fled
  const fled = resolveRealtimeEnemyFled(healed.state, foe.id);
  const fledEnemy = fled.enemies.find((e) => e.id === foe.id)!;
  assert.equal(fledEnemy.defeated, true);
  assert.equal(fledEnemy.fled, true);
});
