import assert from 'node:assert/strict';
import test from 'node:test';
import { getPresetAtmosphere } from './titleAtmosphere';
import {
  batVaultPoint,
  corridorFloorBounds,
  corridorPerspectiveScale,
  faunaProfileForAtmosphere,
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

test('corridor floor perspective and bounds narrow realistically deeper into the hall', () => {
  const deep = corridorFloorBounds(170);
  const front = corridorFloorBounds(220);

  assert.ok(front.maxX - front.minX > deep.maxX - deep.minX);
  assert.ok(corridorPerspectiveScale(220) > corridorPerspectiveScale(170));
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
