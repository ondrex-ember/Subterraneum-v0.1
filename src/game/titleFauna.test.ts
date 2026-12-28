import assert from 'node:assert/strict';
import test from 'node:test';
import { getPresetAtmosphere } from './titleAtmosphere';
import {
  batVaultPoint,
  corridorFloorBounds,
  corridorPerspectiveScale,
  faunaProfileForAtmosphere,
  sceneLightAt,
  TitleFaunaSystem,
} from './titleFauna';

test('nocturnal atmosphere activates bats, moths, roaches & mice without daytime flies or cat', () => {
  const night = faunaProfileForAtmosphere(getPresetAtmosphere('moonlit_night'));
  assert.ok(night.bats >= 1);
  assert.ok(night.moths >= 1);
  assert.ok(night.roaches >= 1);
  assert.ok(night.mice >= 1);
  assert.equal(night.flies, 0);
  assert.equal(night.catActive, false);
});

test('daytime atmosphere activates flies, mice & monastery cat without nocturnal bats, moths or roaches', () => {
  const day = faunaProfileForAtmosphere(getPresetAtmosphere('sunny_day'));
  assert.equal(day.bats, 0);
  assert.equal(day.moths, 0);
  assert.equal(day.roaches, 0);
  assert.ok(day.mice >= 1);
  assert.ok(day.flies >= 3);
  assert.equal(day.catActive, true);
});

test('freezing snowy weather suppresses flies and moths cleanly', () => {
  const snowyDay = faunaProfileForAtmosphere(getPresetAtmosphere('snowy_day'));
  assert.equal(snowyDay.flies, 0);
  assert.equal(snowyDay.catActive, true);

  const snowyNight = faunaProfileForAtmosphere(getPresetAtmosphere('snowy_night'));
  assert.equal(snowyNight.moths, 0);
  assert.ok(snowyNight.mice >= 1);
});

test('bat vault curve descends along the gothic corridor arches and shrinks with perspective', () => {
  const near = batVaultPoint(0);
  const mid = batVaultPoint(0.5);
  const far = batVaultPoint(1);

  assert.ok(near.gx < mid.gx && mid.gx < far.gx);
  assert.ok(near.gy < mid.gy && mid.gy < far.gy);
  assert.ok(near.scale > mid.scale && mid.scale > far.scale);
});

test('corridor floor perspective shrinks strongly deep in the hall and widens in foreground', () => {
  const deep = corridorFloorBounds(170);
  const front = corridorFloorBounds(220);

  assert.ok(front.maxX - front.minX > deep.maxX - deep.minX);
  assert.ok(corridorPerspectiveScale(166) < 0.36);
  assert.ok(corridorPerspectiveScale(224) > 0.95);
  assert.ok(corridorPerspectiveScale(220) > corridorPerspectiveScale(170) * 2.2);
});

test('sceneLightAt keeps deep corridor shadows dark while torchlight and window pools illuminate creatures', () => {
  const rainyNight = getPresetAtmosphere('storm_night');
  const heroTorch = sceneLightAt(273, 66, rainyNight, 0.7);
  const warmFloor = sceneLightAt(296, 214, rainyNight, 0.7);
  const rightWallShadow = sceneLightAt(390, 196, rainyNight, 0.7);

  assert.ok(heroTorch.warm > 0.75, 'Hero torch core should be brightly warm-lit');
  assert.ok(warmFloor.warm > 0.45, 'Foreground torch floor bounce should be warm-lit');
  assert.ok(rightWallShadow.total < 0.12, 'Right foreground wall shadow must remain deeply shadowed');
  assert.ok(rightWallShadow.warm < 0.08, 'Moths/mice in right wall shadow should not glow warmly');
});

test('bats flap rapidly, roost in the dark rear vault, blink their eyes, and fly back out', () => {
  const nightAtmo = getPresetAtmosphere('moonlit_night');
  const fauna = new TitleFaunaSystem(nightAtmo);

  let sawFastFlap = false;
  let sawRoostOpen = false;
  let sawRoostBlinkClosed = false;
  let sawReturnFlight = false;

  let elapsed = 0;
  for (let i = 0; i < 2400; i++) {
    elapsed += 0.05;
    fauna.update(0.05, elapsed, nightAtmo);
    const snap = fauna.getDebugState();
    for (const b of snap.bats) {
      if (!b.active) continue;
      if (b.flapHz >= 18) sawFastFlap = true;
      if (b.state === 'roost' && b.eyesOpen) sawRoostOpen = true;
      if (b.state === 'roost' && !b.eyesOpen) sawRoostBlinkClosed = true;
      if (b.state === 'fly_out' && sawRoostOpen) sawReturnFlight = true;
    }
    if (sawFastFlap && sawRoostOpen && sawRoostBlinkClosed && sawReturnFlight) break;
  }

  assert.ok(sawFastFlap, 'Bats should beat wings rapidly (>= 18 Hz)');
  assert.ok(sawRoostOpen, 'A bat should settle to roost in the rear arch with gleaming open eyes');
  assert.ok(sawRoostBlinkClosed, 'Roosting bat should close its eyes briefly during roost');
  assert.ok(sawReturnFlight, 'Roosting bat should eventually launch back out along the vault');
  fauna.dispose();
});

test('roaches sense the approaching cat early and mice flee & stay hidden while the cat is present', () => {
  const nightAtmo = getPresetAtmosphere('moonlit_night');
  const duskAtmo = getPresetAtmosphere('dusk_glow');
  const fauna = new TitleFaunaSystem(nightAtmo);

  // Let night roaches & mice emerge freely while cat is offscreen
  let elapsed = 0;
  let sawActiveRoach = false;
  let sawActiveMouse = false;
  for (let i = 0; i < 400; i++) {
    elapsed += 0.05;
    fauna.update(0.05, elapsed, nightAtmo);
    const snap = fauna.getDebugState();
    if (snap.activeRoaches > 0) sawActiveRoach = true;
    if (snap.activeMice > 0) sawActiveMouse = true;
    if (sawActiveRoach && sawActiveMouse) break;
  }
  assert.ok(sawActiveRoach, 'Roaches should emerge at night when no cat is coming');
  assert.ok(sawActiveMouse, 'Mice should emerge at night when no cat is present');

  // Switch to dusk so the cat starts approaching from offscreen (cooldown <= 5.2s)
  fauna.update(0.05, (elapsed += 0.05), duskAtmo);
  assert.ok(fauna.isCatSensedByRoaches(true), 'Roaches should sense the cat approaching even before she enters');

  // Advance until the cat steps into the corridor and stays on-screen for several seconds
  let catEntered = false;
  let miceZeroAfterCat = false;
  let roachesZeroBeforeOrAtCat = false;
  for (let i = 0; i < 400; i++) {
    elapsed += 0.05;
    fauna.update(0.05, elapsed, duskAtmo);
    const snap = fauna.getDebugState();
    if (!catEntered && snap.activeRoaches === 0) roachesZeroBeforeOrAtCat = true;
    if (fauna.isCatPresent()) {
      catEntered = true;
      if (snap.activeMice === 0) {
        miceZeroAfterCat = true;
        break;
      }
    }
  }

  assert.ok(catEntered, 'Cat should arrive in the corridor during dusk');
  assert.ok(roachesZeroBeforeOrAtCat, 'Roaches should retreat and disappear early via danger sense');
  assert.ok(miceZeroAfterCat, 'Mice should flee and disappear once the cat arrives');
  fauna.dispose();
});

test('daytime flies migrate across wandering pockets instead of looping rigidly on one anchor', () => {
  const dayAtmo = getPresetAtmosphere('sunny_day');
  const fauna = new TitleFaunaSystem(dayAtmo);

  const initialAnchors = fauna.getDebugState().flies.map((f) => `${f.anchorX.toFixed(1)},${f.anchorY.toFixed(1)}`);
  let elapsed = 0;
  for (let i = 0; i < 300; i++) {
    elapsed += 0.05;
    fauna.update(0.05, elapsed, dayAtmo);
  }
  const laterAnchors = fauna.getDebugState().flies.map((f) => `${f.anchorX.toFixed(1)},${f.anchorY.toFixed(1)}`);
  const movedCount = initialAnchors.filter((a, i) => a !== laterAnchors[i]).length;

  assert.ok(movedCount >= 3, 'Flies & gnats should migrate to new random anchors over time');
  fauna.dispose();
});

test('TitleFaunaSystem simulates night and day transitions smoothly without errors', () => {
  const nightAtmo = getPresetAtmosphere('moonlit_night');
  const dayAtmo = getPresetAtmosphere('sunny_day');
  const fauna = new TitleFaunaSystem(nightAtmo);

  let elapsed = 0;
  for (let i = 0; i < 600; i++) {
    elapsed += 0.05;
    fauna.update(0.05, elapsed, i < 300 ? nightAtmo : dayAtmo);
  }
  fauna.dispose();
});
