import test from 'node:test';
import assert from 'node:assert/strict';
import { detectTouchDevice, joystickVector, movementAxes, TouchInput } from './touchInput.ts';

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

test('one-handed stick uses lower zone, turns rather than strafes, and rejects another finger', () => {
  const t = new TouchInput();
  const opts = { layout: 'onehand' as const, lowerY: 210, startedAt: 100 };
  // Either hand can place the stick on either side in the lower region.
  assert.equal(t.begin(11, 330, 300, 200, 50, opts), 'move');
  assert.equal(t.begin(22, 200, 100, 200, 50, opts), null);
  t.update(11, 365, 265);
  assert.ok(t.movement.forward > .69);
  assert.ok(t.turnYaw > .69);
  assert.equal(t.movement.strafe, 0);
  // Drag over the top/bottom boundary: the assigned role never changes.
  t.update(11, 330, 150);
  assert.equal(t.movement.forward, 1);
  assert.equal(t.isLookTap(11, 180), false);
  assert.deepEqual(t.reset(), [11]);
  assert.deepEqual(t.movement, { forward: 0, strafe: 0 });
  assert.equal(t.turnYaw, 0);
  assert.equal(t.begin(22, 40, 100, 200, 50, opts), 'look');
  assert.equal(t.begin(33, 330, 300, 200, 50, opts), null);
  assert.deepEqual(t.update(22, 45, 98), { role: 'look', dx: 5, dy: -2 });
  assert.equal(t.isLookTap(22, 180), true);
  assert.equal(t.isLookTap(22, 351), false);
  // Moving away and back still counts as a drag, not a tap.
  t.update(22, 80, 100);
  t.update(22, 40, 100);
  assert.equal(t.isLookTap(22, 200), false);
  t.end(22);
  assert.equal(t.isLookTap(22, 205), false);
});

test('release displacement is checked even when the browser coalesces all movement', () => {
  const t = new TouchInput();
  t.begin(1, 200, 50, 180, 52, {layout:'onehand', lowerY: 200, startedAt: 100});
  assert.equal(t.isLookTap(1, 200, 205, 55), true);
  assert.equal(t.isLookTap(1, 200, 215, 50), false);
});

test('dual mode after one hand keeps normal strafe and no turning rate', () => {
  const t = new TouchInput();
  t.begin(1, 10, 200, 180, 50, {layout:'onehand', lowerY:100});
  t.update(1, 60, 200);
  assert.equal(t.turnYaw, 1);
  t.reset();
  t.begin(2, 10, 90, 180, 50);
  t.update(2, 60, 90);
  assert.equal(t.movement.strafe, 1);
  assert.equal(t.turnYaw, 0);
});

test('foldable touchscreen detection works even when primary pointer is fine', () => {
  assert.equal(detectTouchDevice(5, false, false, true), true);
  assert.equal(detectTouchDevice(5, false, true, false), true);
  assert.equal(detectTouchDevice(0, true, false, false), true);
  assert.equal(detectTouchDevice(0, false, true, true), false);
  assert.equal(detectTouchDevice(0, false, false, false), false);
});
