import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialGameState, setPartyDirection } from './engine';
import {
  clampPitch,
  collidesAt,
  deltaToMoveKind,
  FREE_LOOK_MAX_PITCH,
  FREE_LOOK_MIN_PITCH,
  FREE_PLAYER_RADIUS,
  getTileEyeOffsetY,
  isFreeTileWalkable,
  stepFree3DPosition,
  yawToCardinal,
} from './freeLook';
import { DIR_TO_RAD } from './raycasterMath';

test('yawToCardinal maps DIR_TO_RAD and arbitrary yaw angles accurately', () => {
  assert.equal(yawToCardinal(DIR_TO_RAD[0]), 0); // North
  assert.equal(yawToCardinal(DIR_TO_RAD[1]), 1); // East
  assert.equal(yawToCardinal(DIR_TO_RAD[2]), 2); // South
  assert.equal(yawToCardinal(DIR_TO_RAD[3]), 3); // West
  assert.equal(yawToCardinal(-Math.PI), 3); // West wrap
  assert.equal(yawToCardinal(-Math.PI * 0.5 + 0.2), 0);
  assert.equal(yawToCardinal(0.3), 1);
  assert.equal(yawToCardinal(Math.PI * 0.5 - 0.1), 2);
});

test('deltaToMoveKind maps orthogonal deltas relative to current facing', () => {
  assert.equal(deltaToMoveKind(0, 0, -1), 'forward');
  assert.equal(deltaToMoveKind(0, 1, 0), 'strafe_right');
  assert.equal(deltaToMoveKind(0, 0, 1), 'backward');
  assert.equal(deltaToMoveKind(0, -1, 0), 'strafe_left');

  assert.equal(deltaToMoveKind(1, 1, 0), 'forward');
  assert.equal(deltaToMoveKind(1, 0, -1), 'strafe_left');
  assert.equal(deltaToMoveKind(2, 0, 1), 'forward');
  assert.equal(deltaToMoveKind(3, -1, 0), 'forward');
  assert.equal(deltaToMoveKind(0, 1, 1), null);
});

test('clampPitch restricts vertical pitch within safe vertical look bounds', () => {
  assert.equal(clampPitch(3.0), FREE_LOOK_MAX_PITCH);
  assert.equal(clampPitch(-3.0), FREE_LOOK_MIN_PITCH);
  assert.equal(clampPitch(0.45), 0.45);
});

test('stepFree3DPosition slides cleanly along corridor walls without penetrating solid tiles', () => {
  // Vertical 1-tile corridor at x = 3, y = 4..8
  const isWalkable = (tx: number, ty: number) => tx === 3 && ty >= 4 && ty <= 8;

  // Walk diagonally North-East toward the East wall (x=4 is solid)
  let x = 3.5;
  let y = 7.5;
  const diagYaw = -Math.PI * 0.25; // North-East
  for (let i = 0; i < 30; i++) {
    const res = stepFree3DPosition(
      x,
      y,
      diagYaw,
      { forward: 1, strafe: 0, sprint: false },
      0.05,
      isWalkable
    );
    x = res.x;
    y = res.y;
    assert.equal(collidesAt(x, y, FREE_PLAYER_RADIUS, isWalkable), false);
  }

  // Should have advanced North along the corridor while staying cleanly clear of x=4 wall
  assert.ok(y < 6.2, `expected sliding North along corridor, got y=${y}`);
  assert.ok(x <= 4 - FREE_PLAYER_RADIUS + 1e-6, `clipped into East wall: x=${x}`);
  assert.ok(x >= 3 + FREE_PLAYER_RADIUS - 1e-6, `clipped into West wall: x=${x}`);
});

test('isFreeTileWalkable respects solid walls and locked doors on real dungeon state', () => {
  const state = createInitialGameState(1465, true);
  // Start tile (3, 8) and North corridor (3, 7) are walkable
  assert.equal(isFreeTileWalkable(state, 3, 8), true);
  assert.equal(isFreeTileWalkable(state, 3, 7), true);
  // Flanking cellar walls (2, 8) and (4, 8) are blocked
  assert.equal(isFreeTileWalkable(state, 2, 8), false);
  assert.equal(isFreeTileWalkable(state, 4, 8), false);
});

test('getTileEyeOffsetY dips inside sunken water and gas basins on indoor floors', () => {
  const state = createInitialGameState(1465, true);
  state.floor = 2;
  const crypt = state.floors[2];
  let waterCoords: [number, number] | null = null;
  for (let y = 0; y < crypt.height; y++) {
    for (let x = 0; x < crypt.width; x++) {
      if (crypt.tiles[y][x].kind === 'water') {
        waterCoords = [x, y];
        break;
      }
    }
    if (waterCoords) break;
  }
  assert.ok(waterCoords, 'expected at least one water basin tile in Crypt');
  assert.ok(getTileEyeOffsetY(state, waterCoords[0], waterCoords[1]) < -0.15);
  assert.equal(getTileEyeOffsetY(state, 3, 8), 0);
});

test('setPartyDirection updates direction cleanly without clearing steps or active playing state', () => {
  const state = createInitialGameState(1465, true);
  assert.equal(state.dir, 0);
  const east = setPartyDirection(state, 1);
  assert.equal(east.dir, 1);
  assert.equal(east.steps, state.steps);
  assert.equal(setPartyDirection(east, 1), east); // no-op returns same ref
});
