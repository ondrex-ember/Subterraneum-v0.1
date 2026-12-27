import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialGameState,
  interactDungeon,
  moveParty,
  performCombatAction,
  relightTorch,
  toggleChalkMark,
  turnParty,
} from './engine';
import { createInitialFloors } from './dungeonData';
import { castWallRay, DIR_TO_RAD, SmoothCamera, stepCameraTowards } from './raycasterMath';
import { buildPixelAtlas, sampleMip, TEX_SIZE } from './pixelTextures';
import { getPaletteLut, MONASTIC_PALETTE, PALETTE_U32, shadeHueShiftedPixel, snapRGBToPalette } from './pixelPalette';
import {
  buildNativeSmugglerSprite,
  buildNativeWolfSprite,
  buildNativeWraithSprite,
} from './nativePixelSprites';
import {
  CELL_SIZE,
  computeNormalAndRoughnessBytes,
  createGothicDiagonalRibGeometry,
  createGothicGroinVaultGeometry,
  VAULT_RISE,
  WALL_HEIGHT,
} from './gothicVaultGeo';

test('spawns facing clear multi-tile vaulted corridor and steps forward cleanly', () => {
  const s0 = createInitialGameState(1465, true);
  assert.equal(s0.floor, 1);
  assert.equal(s0.x, 3);
  assert.equal(s0.y, 8);
  assert.equal(s0.dir, 0);

  const step1 = moveParty(s0, 'forward');
  assert.equal(step1.moved, true);
  assert.equal(step1.state.y, 7);
  assert.equal(step1.state.steps, 1);
  assert.ok(Math.abs(step1.state.torchFuel-(88-100/150))<1e-8);

  const step2 = moveParty(step1.state, 'forward');
  assert.equal(step2.moved, true);
  assert.equal(step2.state.y, 6);
});

test('secret brick discovery opens hidden passage and grants XP + secret counter', () => {
  let s = createInitialGameState(1465, true);
  s = moveParty(s, 'forward').state; // (3, 7)
  s = turnParty(s, 1); // Face East toward secret_wall at (4, 7)
  assert.equal(s.floors[1].tiles[7][4].kind, 'secret_wall');

  // Guaranteed d20 = 15 + DUV 3 = 18 >= DC 12
  const res = interactDungeon(s, 'default', () => 15);
  assert.equal(res.sound, 'secret');
  assert.equal(res.state.floors[1].tiles[7][4].kind, 'secret_open');
  assert.equal(res.state.secretsFound, 1);
  assert.ok(res.state.party.player.xp > s.party.player.xp);
});

test('vertical transitions work both UP to Chronicon surface (the abbey grounds) and DOWN to Crypt (Floor 2)', () => {
  const s = createInitialGameState(1465, true);
  // Stand on hatch_up (1, 1) on Floor 1 -> climb to the surface
  s.x = 1;
  s.y = 1;
  const up = interactDungeon(s);
  assert.equal(up.sound, 'stairs');
  assert.equal(up.state.floor, -2);
  assert.equal(up.state.floors[-2].isOutdoors, true);

  // Climb back DOWN to Floor 1
  const backDown = interactDungeon(up.state);
  assert.equal(backDown.state.floor, 1);

  // Stand on stairs_down (7, 1) -> descend to Floor 2
  backDown.state.x = 7;
  backDown.state.y = 1;
  const deep = interactDungeon(backDown.state);
  assert.equal(deep.state.floor, 2);
});

test('in-corridor combat supports the Scribe trip -> Havel strike combo and enemy defeat', () => {
  const s = createInitialGameState(1465, true);
  // Move close to Smuggler Vít at (3, 3) from (3, 4)
  s.x = 3;
  s.y = 4;
  s.dir = 0;
  const engage = moveParty(s, 'forward', () => 10);
  assert.equal(engage.state.activeEnemyId, 'smuggler_vit');

  // The Scribe trips -> applies 'unbalanced', but draws no blood
  const afterTrip = performCombatAction(engage.state, 'scribe_trip', () => 15);
  const vit1 = afterTrip.state.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.ok(vit1.conditions.includes('unbalanced'));
  assert.equal(vit1.hp, vit1.maxHp);

  // Havel finishes -> triggers Armor-Piercing Combo + Bleeding
  const afterStrike = performCombatAction(afterTrip.state, 'havel_strike', () => 12);
  assert.equal(afterStrike.sound, 'combo');
  const vit2 = afterStrike.state.enemies.find((e) => e.id === 'smuggler_vit')!;
  assert.ok(vit2.hp < vit1.hp);
});

test('procedural side-wing in Floor 2 varies across seeds and always connects to (6, 3)', () => {
  const seeds = [101, 202, 303, 1465, 9999];
  const signatures = new Set<string>();

  for (const seed of seeds) {
    const floors = createInitialFloors(seed);
    const f2 = floors[2];
    assert.equal(f2.tiles[3][7].kind, 'floor', `Seed ${seed} must connect at (7,3)`);
    let wingSig = '';
    let hasAlcove = false;
    for (let y = 1; y <= 5; y++) {
      for (let x = 7; x <= 9; x++) {
        wingSig += f2.tiles[y][x].kind[0];
        if (f2.tiles[y][x].kind === 'alcove') hasAlcove = true;
      }
    }
    assert.equal(hasAlcove, true, `Seed ${seed} procedural wing must contain loot alcove`);
    signatures.add(wingSig);
  }
  assert.ok(signatures.size >= 2, 'Different seeds should generate distinct side-wing layouts');
});

test('torch relight and chalk mark update state cleanly', () => {
  let s = createInitialGameState(1465, true);
  s.torchFuel = 15;
  s = relightTorch(s);
  assert.equal(s.torchFuel, 100);
  assert.equal(s.bag.torch_resin, 2);

  s = toggleChalkMark(s);
  assert.equal(s.floors[1].tiles[s.y][s.x].chalkMark, true);
});

test('3D DDA raycaster computes exact wall distance and sees through locked iron grates', () => {
  const floors = createInitialFloors(1465);
  const f1 = floors[1];

  // From spawn (3.5, 8.5) looking straight North (0, -1): clear corridor until wall at y=0
  const northHit = castWallRay(f1, 3.5, 8.5, 0, -1, 16);
  assert.equal(northHit.hit, true);
  assert.equal(northHit.mapY, 0);
  assert.ok(Math.abs(northHit.perpWallDist - 7.5) < 0.01);

  // From (3.5, 3.5) looking East (+1, 0): passes through locked iron grate at (4, 3) to wall beyond!
  const eastHit = castWallRay(f1, 3.5, 3.5, 1, 0, 16);
  assert.equal(eastHit.hit, true);
  assert.ok(eastHit.transparentHits.length >= 1, 'Ray must record locked iron grate plane');
  assert.equal(eastHit.transparentHits[0].tile.kind, 'door_locked');
  assert.ok(eastHit.perpWallDist > eastHit.transparentHits[0].perpDist);
});

test('smooth 3D camera glides toward grid target and snaps cleanly on floor change', () => {
  const cam: SmoothCamera = {
    x: 3.5,
    y: 8.5,
    angle: DIR_TO_RAD[0],
    bobPhase: 0,
    bobAmp: 0,
    floorId: 1,
  };
  const moving = stepCameraTowards(cam, 3, 7, 1, 1, 0.05);
  assert.equal(moving, true);
  assert.ok(cam.y < 8.5 && cam.y > 7.5);
  assert.ok(cam.angle > DIR_TO_RAD[0]);

  // Floor transition snaps immediately without sliding across the map
  stepCameraTowards(cam, 1, 5, 0, 0, 0.016);
  assert.equal(cam.x, 1.5);
  assert.equal(cam.y, 5.5);
  assert.equal(cam.floorId, 0);

  // Pixel atlas generates valid unified textures + 3-level mipmaps + tile variants
  const atlas = buildPixelAtlas();
  assert.equal(atlas.stoneWall.length, TEX_SIZE * TEX_SIZE);
  assert.equal(atlas.ironGrate.length, TEX_SIZE * TEX_SIZE);
  assert.equal(atlas.stoneWallVariants.length, 4);
  assert.equal(atlas.stoneFloorVariants.length, 3);
  assert.equal(atlas.stoneWallVariants[0].mip1.length, (TEX_SIZE >> 1) * (TEX_SIZE >> 1));
  assert.equal(atlas.stoneWallVariants[0].mip2.length, (TEX_SIZE >> 2) * (TEX_SIZE >> 2));
  assert.ok((sampleMip(atlas.stoneWallVariants[0], 0.5, 0.5, 6.0) >>> 24) === 255);
});

test('36-color Lospec palette LUT shifts shadows cold-indigo and torch highlights warm-gold', () => {
  assert.equal(MONASTIC_PALETTE.length, 36);
  const lut = getPaletteLut();
  assert.equal(lut.length, 32768);

  const palSet = new Set(Array.from(PALETTE_U32));
  const neutralStone = snapRGBToPalette(110, 96, 86, lut);
  assert.ok(palSet.has(neutralStone));

  // Deep shadow pixel shifts COLD (blue channel > red channel!)
  const coldShadow = shadeHueShiftedPixel(neutralStone, 0.0, 0.14, 0.85, false, false, 1, 1, lut);
  assert.ok(palSet.has(coldShadow));
  const coldR = coldShadow & 0xff;
  const coldB = (coldShadow >>> 16) & 0xff;
  assert.ok(coldB > coldR, `Expected cold indigo shadow (B=${coldB} > R=${coldR})`);

  // Close warm torchlit pixel shifts WARM (red channel > blue channel!)
  const warmLit = shadeHueShiftedPixel(neutralStone, 1.15, 0.15, 1.0, false, false, 2, 2, lut);
  assert.ok(palSet.has(warmLit));
  const warmR = warmLit & 0xff;
  const warmB = (warmLit >>> 16) & 0xff;
  assert.ok(warmR > warmB + 20, `Expected warm amber highlight (R=${warmR} >> B=${warmB})`);
});

test('5-level mipmaps and 100% native pixel-art enemy sprites build synchronously in palette', () => {
  const atlas = buildPixelAtlas();
  const wall0 = atlas.stoneWallVariants[0];
  assert.equal(wall0.mip3?.length, (TEX_SIZE >> 3) * (TEX_SIZE >> 3));
  assert.equal(wall0.mip4?.length, (TEX_SIZE >> 4) * (TEX_SIZE >> 4));
  assert.ok((sampleMip(wall0, 0.25, 0.5, 11.5) >>> 24) === 255);

  const palSet = new Set(Array.from(PALETTE_U32));
  const sprites = [
    buildNativeSmugglerSprite(),
    buildNativeWolfSprite(),
    buildNativeWraithSprite(),
  ];

  for (const sp of sprites) {
    assert.ok(sp.frames && sp.frames.length === 4, 'Each native sprite must have 4 animation frames');
    assert.ok(sp.footBottomY > sp.h * 0.65 && sp.footBottomY < sp.h, 'footBottomY must ground sprite');
    let opaqueCount = 0;
    for (let i = 0; i < sp.pixels.length; i++) {
      const px = sp.pixels[i];
      if ((px >>> 24) >= 128) {
        opaqueCount++;
        assert.ok(palSet.has(px), 'Every opaque native sprite pixel must belong to MONASTIC_PALETTE');
      }
    }
    assert.ok(opaqueCount > 450, 'Native sprite silhouette must have substantial pixel coverage');
  }
});

test('3D Gothic groin vault geometry & Sobel normal/roughness maps generate valid buffers', () => {
  const vault = createGothicGroinVaultGeometry(CELL_SIZE, WALL_HEIGHT, VAULT_RISE, 8);
  const pos = vault.getAttribute('position');
  const norm = vault.getAttribute('normal');
  const uv = vault.getAttribute('uv');
  assert.ok(pos && pos.count === 81, '8x8 vault grid must have 81 vertices');
  assert.ok(norm && norm.count === 81, 'Vault must compute vertex normals');
  assert.ok(uv && uv.count === 81, 'Vault must include UVs');

  let minY = Infinity;
  let maxY = -Infinity;
  let avgNormalY = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    avgNormalY += norm.getY(i);
  }
  assert.ok(Math.abs(minY - WALL_HEIGHT) < 0.01, 'Vault spring corners must start at WALL_HEIGHT');
  assert.ok(maxY >= WALL_HEIGHT + VAULT_RISE * 0.95, 'Pointed vault apex must rise above WALL_HEIGHT');
  assert.ok(avgNormalY < 0, 'Interior vault normals must point downward into the dungeon');
  vault.dispose();

  const rib = createGothicDiagonalRibGeometry(CELL_SIZE, WALL_HEIGHT, VAULT_RISE);
  assert.ok(rib.getAttribute('position').count > 50, 'Diagonal Gothic rib must generate tube vertices');
  rib.dispose();

  const atlas = buildPixelAtlas();
  const { normalBytes, roughnessBytes } = computeNormalAndRoughnessBytes(
    atlas.stoneWallVariants[0].mip0,
    TEX_SIZE,
    TEX_SIZE,
    2.5
  );
  assert.equal(normalBytes.length, TEX_SIZE * TEX_SIZE * 4);
  assert.equal(roughnessBytes.length, TEX_SIZE * TEX_SIZE * 4);
  // Every tangent-space normal Z channel must point outward (> 128) and roughness stay within [115, 248]
  for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
    const nz = normalBytes[i * 4 + 2];
    const rough = roughnessBytes[i * 4];
    assert.ok(nz >= 128, `Normal Z channel must be outward-facing, got ${nz}`);
    assert.ok(rough >= 115 && rough <= 248, `Roughness byte out of valid range: ${rough}`);
  }
});
