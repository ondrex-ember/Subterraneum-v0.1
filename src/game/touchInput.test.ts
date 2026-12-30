import test from 'node:test';
import assert from 'node:assert/strict';
import { joystickVector, movementAxes, TouchInput } from './touchInput.ts';

test('deadzone, axes, proportional speed and circular clamp', () => {
  assert.equal(joystickVector(4, 3, 50).forward, 0);
  assert.equal(joystickVector(50, 0, 50).strafe, 1);
  assert.equal(joystickVector(0, -50, 50).forward, 1);
  assert.equal(joystickVector(0, 50, 50).forward, -1);
  const half = joystickVector(0, -25, 50);
  assert.ok(half.forward > 0.39 && half.forward < 0.42);
  const diag = joystickVector(200, -200, 50);
  assert.ok(Math.abs(Math.hypot(diag.forward, diag.strafe) - 1) < 1e-10);
  assert.ok(Math.abs(Math.hypot(diag.knobX, diag.knobY) - 50) < 1e-10);
});

test('both fingers are independent; crossing centre never changes roles', () => {
  const t = new TouchInput();
  assert.equal(t.begin(11, 120, 100, 200), 'move');
  assert.equal(t.begin(22, 300, 120, 200), 'look');
  assert.equal(t.begin(33, 100, 10, 200), null);
  assert.equal(t.begin(44, 350, 10, 200), null);
  t.update(11, 250, 100);
  assert.equal(t.movement.strafe, 1);
  assert.deepEqual(t.update(22, 190, 130), { role: 'look', dx: -110, dy: 10 });
  assert.equal(t.movement.strafe, 1);
  assert.equal(t.update(33, 15, 20), null);
  t.end(22);
  assert.equal(t.movement.strafe, 1);
  t.end(11);
  assert.deepEqual(t.movement, { forward: 0, strafe: 0 });
});

test('cancel/reset releases ownership and stops movement; new input is clean', () => {
  const t = new TouchInput();
  t.begin(1, 10, 20, 100); t.begin(2, 150, 100, 100);
  t.update(1, 10, -70);
  assert.deepEqual(t.reset(), [1, 2]);
  assert.deepEqual(t.movement, { forward: 0, strafe: 0 });
  assert.equal(t.update(1, 10, -80), null);
  assert.equal(t.begin(3, 40, 50, 100), 'move');
  assert.equal(t.movement.forward, 0);
});

test('keyboard is unchanged and can override touch without additive speed', () => {
  const touch = { forward: .6, strafe: .3 };
  assert.deepEqual(movementAxes(new Set(), touch), touch);
  assert.deepEqual(movementAxes(new Set(['KeyW', 'KeyD']), touch), { forward: 1, strafe: 1 });
  assert.deepEqual(movementAxes(new Set(['KeyS']), touch), { forward: -1, strafe: 0 });
});
