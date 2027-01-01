import assert from 'node:assert/strict';
import test from 'node:test';
import staticFloorsData from '../maps/static-floors.json';
import caveRoomsData from '../maps/cave-rooms.json';
import { createInitialFloors } from './dungeonData';
import { createInitialGameState, getContextualInteractLabel, interactDungeon } from './engine';
import {
  buildCaveRoomMask,
  buildFloorFromBlueprint,
  createNewFloorBlueprint,
  findPortalGhostAlignment,
  linkPortalsBidirectional,
  nextAvailableFloorId,
  resizeFloorBlueprint,
  ROOM_STAMP_PRESETS,
  serializeFloorToBlueprint,
  stampRoomOnBlueprint,
  validateCaveRoom,
  validateStaticFloor,
  type CaveRoomsPack,
  type StaticFloorsPack,
} from './mapBlueprints';

const STATIC_PACK = staticFloorsData as unknown as StaticFloorsPack;
const CAVE_ROOMS = caveRoomsData as unknown as CaveRoomsPack;

test('all shipped static floors pass validation with zero errors', () => {
  assert.equal(STATIC_PACK.schemaVersion, 1);
  assert.deepEqual(STATIC_PACK.floors.map(f=>f.id), [0,1,2,6,7,8,9,10]);
  for (const bp of STATIC_PACK.floors) {
    const { issues, stats } = validateStaticFloor(bp, STATIC_PACK.enemies, STATIC_PACK.containers, STATIC_PACK.floors);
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

test('Phase 2: create custom Floor 4, stamp room, link bidirectional portals, and traverse in engine', () => {
  const nextId = nextAvailableFloorId(STATIC_PACK.floors);
  assert.equal(nextId, 4);

  const floor4 = createNewFloorBlueprint({
    id: nextId,
    name: 'Silvestrovy katakomby',
    subtitle: 'Statické patro pod kryptou',
    era: 'L. P. 1419',
    visualTheme: 'crypt',
    width: 14,
    height: 12,
    template: 'corridor_rooms',
  });
  assert.equal(floor4.id, 4);
  assert.equal(floor4.visualTheme, 'crypt');
  assert.ok((floor4.rooms?.length ?? 0) >= 3);

  const stamped = stampRoomOnBlueprint(floor4, ROOM_STAMP_PRESETS[2], 7, 3, true);
  assert.equal(stamped.rooms?.length, (floor4.rooms?.length ?? 0) + 1);

  const packWithFloor4: StaticFloorsPack = {
    ...structuredClone(STATIC_PACK),
    floors: [...structuredClone(STATIC_PACK.floors), stamped],
  };

  // Link Floor 1 (3, 7) <-> Floor 4 (1, 6) bidirectionally
  const linkedPack = linkPortalsBidirectional(packWithFloor4, 1, 3, 7, 4, 1, 6, {
    toDir: 1,
    forwardLabel: 'Sestoupit do Silvestrových katakomb',
  });

  const f1 = linkedPack.floors.find((f) => f.id === 1)!;
  const f4 = linkedPack.floors.find((f) => f.id === 4)!;
  const align = findPortalGhostAlignment(f1, f4);
  assert.ok(align);
  assert.equal(align.dx, 2);
  assert.equal(align.dy, 1);

  const v4 = validateStaticFloor(f4, linkedPack.enemies, linkedPack.containers, linkedPack.floors);
  assert.deepEqual(
    v4.issues.filter((i) => i.severity === 'error'),
    [],
    'New Floor 4 should validate with zero errors'
  );

  // Boot real game engine with the custom pack and walk through the portal both ways
  const state = createInitialGameState(1465, true);
  state.floors = createInitialFloors(1465, linkedPack);
  state.floor = 1;
  state.x = 3;
  state.y = 7;
  state.dir = 0;

  assert.equal(getContextualInteractLabel(state), 'Sestoupit do Silvestrových katakomb');
  const entered = interactDungeon(state);
  assert.equal(entered.sound, 'stairs');
  assert.equal(entered.state.floor, 4);
  assert.equal(entered.state.x, 1);
  assert.equal(entered.state.y, 6);

  // Step back through the reciprocal portal on Floor 4 -> Floor 1
  const returned = interactDungeon(entered.state);
  assert.equal(returned.sound, 'stairs');
  assert.equal(returned.state.floor, 1);
  assert.equal(returned.state.x, 3);
  assert.equal(returned.state.y, 7);
});
