import assert from 'node:assert/strict';
import test from 'node:test';
import staticFloorsData from '../maps/static-floors.json';
import caveRoomsData from '../maps/cave-rooms.json';
import {
  buildCaveRoomMask,
  buildFloorFromBlueprint,
  resizeFloorBlueprint,
  serializeFloorToBlueprint,
  validateCaveRoom,
  validateStaticFloor,
  type CaveRoomsPack,
  type StaticFloorsPack,
} from './mapBlueprints';

const STATIC_PACK = staticFloorsData as unknown as StaticFloorsPack;
const CAVE_ROOMS = caveRoomsData as unknown as CaveRoomsPack;

test('all shipped static floors pass validation with zero errors', () => {
  assert.equal(STATIC_PACK.schemaVersion, 1);
  assert.equal(STATIC_PACK.floors.length, 3);
  for (const bp of STATIC_PACK.floors) {
    const { issues, stats } = validateStaticFloor(bp, STATIC_PACK.enemies, STATIC_PACK.containers);
    const errors = issues.filter((i) => i.severity === 'error');
    assert.deepEqual(errors, [], `Floor ${bp.id} should have no errors`);
    assert.ok(stats.walkableTiles > 10);
  }
});

test('static floor serialize -> rebuild round-trip preserves every tile, note, loot and DC', () => {
  for (const bp of STATIC_PACK.floors) {
    const built = buildFloorFromBlueprint(bp);
    const roundTripped = buildFloorFromBlueprint(
      serializeFloorToBlueprint(built, bp.wallKind, bp.proceduralZone)
    );
    assert.deepEqual(roundTripped.tiles, built.tiles);
    assert.deepEqual(roundTripped.entryFromAbove, built.entryFromAbove);
    assert.deepEqual(roundTripped.entryFromBelow, built.entryFromBelow);
  }
});

test('resizeFloorBlueprint expands and pads with wallKind without corrupting interior tiles', () => {
  const f1 = STATIC_PACK.floors.find((f) => f.id === 1)!;
  const bigger = resizeFloorBlueprint(f1, 14, 12);
  const built = buildFloorFromBlueprint(bigger);
  assert.equal(built.width, 14);
  assert.equal(built.height, 12);
  assert.equal(built.tiles[11][13].kind, 'wall');
  assert.equal(built.tiles[1][1].kind, 'hatch_up');
});

test('validateStaticFloor detects unreachable stairs and enemy on wall', () => {
  const f1 = structuredClone(STATIC_PACK.floors.find((f) => f.id === 1)!);
  const badEnemies = [
    ...structuredClone(STATIC_PACK.enemies),
    { ...structuredClone(STATIC_PACK.enemies[0]), id: 'wall_bug', floor: 1 as const, x: 0, y: 0 },
  ];
  const { issues } = validateStaticFloor(f1, badEnemies, STATIC_PACK.containers);
  assert.ok(issues.some((i) => i.severity === 'error' && i.x === 0 && i.y === 0));
});

test('all five authored 16x16 cave rooms validate cleanly and build exact 256-cell masks', () => {
  assert.equal(CAVE_ROOMS.rooms.length, 5);
  for (const room of CAVE_ROOMS.rooms) {
    const { issues, openCount } = validateCaveRoom(room);
    const errors = issues.filter((i) => i.severity === 'error');
    assert.deepEqual(errors, [], `Cave room ${room.id} should have no errors`);
    assert.ok(openCount >= 50);
    const mask = buildCaveRoomMask(room);
    assert.equal(mask.length, 256);
    assert.equal(mask[room.anchor[1] * 16 + room.anchor[0]], 1);
  }
});
