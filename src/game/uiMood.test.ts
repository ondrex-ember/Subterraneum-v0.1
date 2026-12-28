import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialGameState } from './engine';
import { isSanctuarySkin, SANCTUARY_VARIANT_SKINS, sanctuaryMaterialOf } from './freeLook';
import { DIR_TO_RAD } from './raycasterMath';
import {
  computeCatSensoryReadout,
  computeUiMood,
  dirToHeadingDeg,
  ENTITY_UI_PROFILES,
  headingToRoseLabel,
  unwrapHeadingDeg,
  yawToHeadingDeg,
} from './uiMood';

test('yawToHeadingDeg and dirToHeadingDeg align North=0, East=90, South=180, West=270', () => {
  assert.equal(Math.round(yawToHeadingDeg(DIR_TO_RAD[0])), 0);
  assert.equal(Math.round(yawToHeadingDeg(DIR_TO_RAD[1])), 90);
  assert.equal(Math.round(yawToHeadingDeg(DIR_TO_RAD[2])), 180);
  assert.equal(Math.round(yawToHeadingDeg(DIR_TO_RAD[3])), 270);

  assert.equal(dirToHeadingDeg(0), 0);
  assert.equal(dirToHeadingDeg(1), 90);
  assert.equal(dirToHeadingDeg(2), 180);
  assert.equal(dirToHeadingDeg(3), 270);

  assert.equal(headingToRoseLabel(0), 'S');
  assert.equal(headingToRoseLabel(45), 'SV');
  assert.equal(headingToRoseLabel(90), 'V');
  assert.equal(headingToRoseLabel(180), 'J');
  assert.equal(headingToRoseLabel(270), 'Z');
  assert.equal(headingToRoseLabel(315), 'SZ');
});

test('computeUiMood derives active spell auras and badges from real GameState', () => {
  const s = createInitialGameState(1465, true);
  s.lux = 28;
  s.ice = { floor: s.floor, cells: ['1,1'], left: 14 };
  s.water = { raw: 0, boiled: 1, holy: 2 };
  s.calm = 82;

  const mood = computeUiMood(s);
  assert.equal(mood.embodiment, 'party');
  assert.equal(mood.primarySpell, 'lux');
  assert.equal(mood.calm.spellGlow, 'lux');
  assert.equal(mood.compassGem, 'spell');
  assert.deepEqual(
    mood.badges.map((b) => b.id),
    ['lux', 'glacies', 'aqua']
  );
});

test('computeUiMood switches compass gemstone and flask cracks on dread, gas, and low HP', () => {
  const s = createInitialGameState(1465, true);
  s.calm = 18;
  s.party.player.hp = 5;
  const dreadMood = computeUiMood(s);
  assert.equal(dreadMood.calm.cracked, true);
  assert.equal(dreadMood.calm.tier, 'panic');
  assert.equal(dreadMood.health.critical, true);
  assert.equal(dreadMood.compassGem, 'danger');
  assert.equal(dreadMood.hazard, 'dread');

  // Standing in gas overrides everything with toxic cyan-green gas mood
  const floor = s.floors[s.floor];
  floor.tiles[s.y][s.x].kind = 'gas';
  const gasMood = computeUiMood(s);
  assert.equal(gasMood.inGas, true);
  assert.equal(gasMood.hazard, 'gas');
  assert.equal(gasMood.compassGem, 'gas');
  assert.equal(gasMood.torchFlame, 'gas');
});

test('computeUiMood switches embodiment profile cleanly when soulLeft is active', () => {
  const s = createInitialGameState(1465, true);
  const catMood = computeUiMood(s, { soulLeft: 12.4 });
  assert.equal(catMood.embodiment, 'cat');
  assert.equal(ENTITY_UI_PROFILES[catMood.embodiment].hidesHumanChrome, true);

  const senses = computeCatSensoryReadout(s);
  assert.equal(typeof senses.gasNear, 'boolean');
  assert.equal(typeof senses.threatsNearby, 'number');
});

test('Relikviář material variants map cleanly to paper, stone, wood, metal, and mixed', () => {
  assert.deepEqual(
    SANCTUARY_VARIANT_SKINS.map((s) => sanctuaryMaterialOf(s)),
    ['mixed', 'paper', 'stone', 'wood', 'metal']
  );
  for (const skin of SANCTUARY_VARIANT_SKINS) {
    assert.equal(isSanctuarySkin(skin), true);
  }
  assert.equal(isSanctuarySkin('classic'), false);
  assert.equal(isSanctuarySkin('iron'), false);
  assert.equal(isSanctuarySkin('paper'), false);
});


test('the compass needle turns the short way across north', () => {
  assert.equal(unwrapHeadingDeg(270, 0), 360);
  assert.equal(unwrapHeadingDeg(360, 270), 270);
  assert.equal(unwrapHeadingDeg(0, 270), -90);
  assert.equal(unwrapHeadingDeg(NaN, 90), 90);
});
