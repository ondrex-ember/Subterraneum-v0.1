/**
 * Pixel-Art 3D DDA Raycaster Engine ("Sanctus Carbunculus" Renderer)
 * Implements all 5 pillars of cohesive 3D pixel-art craft:
 *  1. Unified integer-scaled pixel framebuffer (~270px tall, exact k×k nearest-neighbor blit, zero AA/blur)
 *  2. Curated 36-color Lospec-style Monastic Palette with O(1) RGB LUT snap
 *  3. True 3D directional right-hand torch + dynamic world wall-sconce point lights,
 *     hue-shifted cold indigo shadows vs warm golden-orange firelight, 4x4 Bayer dithering & strong corner/floor AO
 *  4. Shimmer-free 3-level mipmaps (128 -> 64 -> 32) & clear Ceiling < Wall < Floor < Actor value separation
 *  5. Deterministic 4 wall variants, 3 floor variants, animated sconces, rubble/bones & unified-density animated enemies!
 *
 * Zero React dependencies — ready for direct vanilla JS porting into Scriptorium.
 */

import {
  BAYER_4X4,
  clampByte,
  getSurfaceLut,
  MistKind,
  PALETTE_U32,
  shadeHueShiftedPixel,
  snapRGBToPalette,
} from './pixelPalette';
import {
  buildNativeSmugglerSprite,
  buildNativeWolfSprite,
  buildNativeWraithSprite,buildNativeFireGuardianSprite,
  buildNativeWingedSprite,buildNativeGiantFlySprite,buildNativeSpiderSprite,buildNativeGiantRatSprite,buildNativeGiantSnakeSprite,buildNativeGiantToadSprite,
} from './nativePixelSprites';
import {
  buildPixelAtlas,
  MipTexture,
  PixelAtlas,
  PixelSprite,
  sampleMip,
} from './pixelTextures';
import {
  castWallRay,
  DIR_TO_RAD,
  SmoothCamera,
  stepCameraTowards,
} from './raycasterMath';
import { DungeonEnemy, FloorMap, GameState } from './types';

export interface ViewportAnimState {
  stepPulse: number;
  turnPulse: number;
  shake: number;
  hitFlash: number;
  weaponSwing: { kind: 'flail' | 'dagger' | 'staff' | 'guard'; life: number } | null;
  floatingText: { text: string; tone: 'hit' | 'crit' | 'combo' | 'miss' | 'heal' | 'fear'; life: number } | null;
}

interface WorldLight {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  kind: 'warm' | 'crimson';
}

interface RenderBillboard {
  x: number;
  y: number;
  distSq: number;
  sprite: PixelSprite;
  worldHeight: number;
  isEnemy: boolean;
  enemy?: DungeonEnemy;
  emissive?: boolean;
  castShadow: boolean;
  shadowRadiusRatio: number;
  hoverOffset?: number;
  /** Optional vertical lift ratio (e.g. wall sconce mounted mid-wall) */
  mountOffset?: number;
}

function P(idx: number): number {
  return PALETTE_U32[idx];
}

/** Smooth cubic Hermite step 0..1 */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Organic drifting 3D world-space mist wave (zero screen-space grids or hard rectangles!) */
function sampleWorldMistCloud(wx: number, wy: number, timeSec: number): number {
  const w1 = Math.sin(wx * 1.15 + wy * 0.75 + timeSec * 0.45);
  const w2 = Math.cos(wx * 0.65 - wy * 1.35 - timeSec * 0.32);
  const w3 = Math.sin((wx - wy) * 1.85 + timeSec * 0.62) * 0.5;
  return Math.max(0.28, Math.min(1.0, 0.62 + (w1 + w2 + w3) * 0.19));
}

function isSolidTile(floor: FloorMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= floor.width || y >= floor.height) return true;
  const k = floor.tiles[y][x].kind;
  return k === 'wall' || k === 'bush_wall' || k === 'secret_wall' || k === 'sealed_deep';
}

/** Pick deterministic wall/floor variant index so majority (~55%) are clean, rest break repetition */
function pickWallVariantIndex(tx: number, ty: number, count: number): number {
  const h = ((Math.imul(tx, 73) ^ Math.imul(ty, 137) ^ Math.imul(tx + ty, 31)) >>> 0) % 10;
  if (h < 5) return 0; // 50% clean weathered Gothic masonry
  if (count === 4) {
    if (h < 7) return 1; // 20% mossy damp plinth
    if (h < 9) return 2; // 20% cracked stone + corner cobweb
    return 3;            // 10% carved Gothic pilaster + hanging iron chain
  }
  return 1 + (h % Math.max(1, count - 1));
}

function pickFloorVariantIndex(tx: number, ty: number, count: number): number {
  const h = ((Math.imul(tx, 53) ^ Math.imul(ty, 97)) >>> 0) % 10;
  if (h < 6) return 0; // 60% clean flagstones
  return 1 + (h % Math.max(1, count - 1));
}

/** Deterministic world point lights & wall sconces per floor so warm pools lead the eye down dark corridors */
function collectFloorLightsAndSconces(
  floor: FloorMap,
  timeSec: number
): { lights: WorldLight[]; sconces: { x: number; y: number }[]; rubbles: { x: number; y: number }[] } {
  const lights: WorldLight[] = [];
  const sconces: { x: number; y: number }[] = [];
  const rubbles: { x: number; y: number }[] = [];
  const flicker = 0.92 + Math.sin(timeSec * 11.5) * 0.05 + Math.cos(timeSec * 19.3) * 0.03;

  for (let y = 1; y < floor.height - 1; y++) {
    for (let x = 1; x < floor.width - 1; x++) {
      const tile = floor.tiles[y][x];
      if (tile.kind === 'shrine') {
        lights.push({ x: x + 0.5, y: y + 0.5, radius: 3.4, intensity: 1.05 * flicker, kind: 'warm' });
      } else if (tile.kind === 'sealed_deep') {
        const pulse = 0.8 + Math.sin(timeSec * 3.2) * 0.22;
        lights.push({ x: x + 0.5, y: y + 0.5, radius: 3.0, intensity: 0.95 * pulse, kind: 'crimson' });
      } else if (tile.kind === 'inscription') {
        lights.push({ x: x + 0.5, y: y + 0.5, radius: 2.0, intensity: 0.55 * flicker, kind: 'warm' });
      } else if (!floor.isOutdoors && tile.kind === 'floor') {
        // Place atmospheric burning wall sconces on select corridor bays bordering a solid wall
        const hash = ((Math.imul(x, 41) + Math.imul(y, 89)) >>> 0) % 9;
        if (hash === 0 || (floor.id === 1 && x === 3 && (y === 5 || y === 2)) || (floor.id === 2 && x === 3 && y === 3)) {
          // Mount sconce hugging an adjacent solid wall (left or right of corridor)
          if (isSolidTile(floor, x - 1, y)) {
            const sx = x + 0.14;
            const sy = y + 0.5;
            sconces.push({ x: sx, y: sy });
            lights.push({ x: sx + 0.12, y: sy, radius: 3.1, intensity: 0.88 * flicker, kind: 'warm' });
          } else if (isSolidTile(floor, x + 1, y)) {
            const sx = x + 0.86;
            const sy = y + 0.5;
            sconces.push({ x: sx, y: sy });
            lights.push({ x: sx - 0.12, y: sy, radius: 3.1, intensity: 0.88 * flicker, kind: 'warm' });
          }
        } else if (hash === 4 && (x !== 3 || y !== 8)) {
          // Subtle corner rubble & skull cluster hugging wall base
          if (isSolidTile(floor, x - 1, y)) {
            rubbles.push({ x: x + 0.22, y: y + 0.58 });
          } else if (isSolidTile(floor, x + 1, y)) {
            rubbles.push({ x: x + 0.78, y: y + 0.42 });
          }
        }
      }
    }
  }
  return { lights, sconces, rubbles };
}

export class Dungeon25DRenderer {
  private atlas: PixelAtlas;
  private lut: Uint32Array;
  private enemySprites: Partial<Record<import('./types').EnemySpriteId, PixelSprite>> = {};
  private cam: SmoothCamera | null = null;
  private moving = false;

  // Integer-snapped low-res offscreen framebuffer (~270px tall)
  private fbCanvas: HTMLCanvasElement | null = null;
  private fbCtx: CanvasRenderingContext2D | null = null;
  private fbImage: ImageData | null = null;
  private fbPixels: Uint32Array | null = null;
  private zBuffer: Float32Array = new Float32Array(0);
  private fbW = 0;
  private fbH = 0;
  private intScale = 3;

  private centerHotspot: { x: number; y: number; w: number; h: number } | null = null;

  constructor() {
    this.lut = getSurfaceLut();
    this.atlas = buildPixelAtlas();
    // 100% native hand-crafted pixel-art sprites in our 36-color palette (instant, zero blurry .jpgs!)
    this.enemySprites = {
      smuggler: buildNativeSmugglerSprite(),
      wraith: buildNativeWraithSprite(),
      fire_guardian: buildNativeFireGuardianSprite(),
      wolf: buildNativeWolfSprite(),
      spider_mother:buildNativeSpiderSprite(true),spiderling:buildNativeSpiderSprite(false),
      giant_rat: buildNativeGiantRatSprite(),
      giant_fly: buildNativeGiantFlySprite(),
      bat:buildNativeWingedSprite(true),giant_bat:buildNativeWingedSprite(true),jackdaw:buildNativeWingedSprite(false),giant_jackdaw:buildNativeWingedSprite(false),
      giant_snake: buildNativeGiantSnakeSprite(),
      giant_toad: buildNativeGiantToadSprite(),
    };
  }

  public get isCameraMoving(): boolean {
    return this.moving;
  }

  public isPointInHotspot(x: number, y: number): boolean {
    if (!this.centerHotspot) return false;
    const h = this.centerHotspot;
    return x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
  }

  /**
   * Computes exact integer pixel scaling around 270p vertical resolution:
   * Every logical pixel maps to an exact k×k screen pixel square (zero pixel distortion or AA blur!).
   */
  private ensureFramebuffer(viewW: number, viewH: number): boolean {
    if (typeof document === 'undefined') return false;
    const scale = Math.max(1, Math.round(viewH / 270));
    const targetW = Math.max(220, Math.floor(viewW / scale));
    const targetH = Math.max(180, Math.floor(viewH / scale));

    this.intScale = scale;

    if (targetW === this.fbW && targetH === this.fbH && this.fbPixels) return true;

    this.fbW = targetW;
    this.fbH = targetH;
    if (!this.fbCanvas) {
      this.fbCanvas = document.createElement('canvas');
    }
    this.fbCanvas.width = targetW;
    this.fbCanvas.height = targetH;
    this.fbCtx = this.fbCanvas.getContext('2d');
    if (!this.fbCtx) return false;
    this.fbImage = this.fbCtx.createImageData(targetW, targetH);
    this.fbPixels = new Uint32Array(this.fbImage.data.buffer);
    this.zBuffer = new Float32Array(targetW);
    return true;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    state: GameState,
    timeSec: number,
    dt: number,
    anim: ViewportAnimState
  ): void {
    if (!this.ensureFramebuffer(viewW, viewH) || !this.fbPixels || !this.fbCtx || !this.fbImage || !this.fbCanvas) {
      return;
    }

    if (state.floor === 3) return;
    const floor = state.floors[state.floor];
    const W = this.fbW;
    const H = this.fbH;
    const buf = this.fbPixels;
    const zBuf = this.zBuffer;
    const lut = this.lut;

    // 1. Update smooth 3D camera
    if (!this.cam) {
      this.cam = {
        x: state.x + 0.5,
        y: state.y + 0.5,
        angle: DIR_TO_RAD[state.dir],
        bobPhase: 0,
        bobAmp: 0,
        floorId: state.floor,
      };
    }
    this.moving = stepCameraTowards(this.cam, state.x, state.y, state.dir, state.floor, dt);

    // Compute camera basis vectors (FOV ~64°)
    const dirX = Math.cos(this.cam.angle);
    const dirY = Math.sin(this.cam.angle);
    const fovScale = 0.62 * (W / Math.max(1, H) / 1.48);
    const planeX = -dirY * fovScale;
    const planeY = dirX * fovScale;

    // Head bob & combat screen shake (snapped to integer logical pixels!)
    const bobPx = Math.round(Math.sin(this.cam.bobPhase) * this.cam.bobAmp * 3.0);
    const shakeY = anim.shake > 0.1 ? Math.round((Math.sin(timeSec * 52) * anim.shake) / 2.6) : 0;
    const shakeX = anim.shake > 0.1 ? Math.round((Math.cos(timeSec * 44) * anim.shake) / 2.6) : 0;
    const horizon = Math.floor(H * 0.5) + bobPx + shakeY;

    // Right-hand carried torch 3D world coordinates & lively flickering power!
    const flicker =
      0.93 +
      Math.sin(timeSec * 12.2) * 0.04 +
      Math.sin(timeSec * 23.7) * 0.03;
    const torchStrength = floor.isOutdoors
      ? 0.25
      : state.torchFuel <= 0
      ? 0.14
      : (0.45 + (state.torchFuel / 100) * 0.92) * flicker;

    // Torch held physically forward-right of camera -> casts strong directional firelight on right wall & nearby floor!
    const torchX = this.cam.x + dirX * 0.36 + planeX * 0.52;
    const torchY = this.cam.y + dirY * 0.36 + planeY * 0.52;

    const currentTile = floor.tiles[state.y]?.[state.x];
    const inGas = currentTile?.kind === 'gas';
    // Dramatic velvety cold-indigo underground shadows so torch & sconces sculpt the space!
    const ambientCool = floor.isOutdoors ? 0.44 : state.floor === 2 ? 0.12 : 0.11;

    // Gather burning wall sconces, shrine lanterns & rubble props for this floor
    const { lights, sconces, rubbles } = collectFloorLightsAndSconces(floor, timeSec);

    // ── 2. SKY / CEILING & PERSPECTIVE FLOOR CASTING ─────────────────────────
    if (floor.isOutdoors) {
      this.renderOutdoorsSky(buf, W, H, horizon, this.cam.angle, timeSec);
    }

    this.renderFloorAndCeiling(
      buf,
      W,
      H,
      horizon,
      dirX,
      dirY,
      planeX,
      planeY,
      floor,
      torchX,
      torchY,
      torchStrength,
      ambientCool,
      lights,
      inGas,
      timeSec,
      lut
    );

    // ── 3. TRUE 3D DDA WALLS + DIRECTIONAL TORCHLIGHT + CORNER AO + MIPMAPS ──
    const transparentCols: {
      col: number;
      hits: { perpDist: number; wallX: number; side: 0 | 1; kind: 'door_locked' | 'door_open'; mapX: number; mapY: number }[];
    }[] = [];

    const camX = this.cam.x;
    const camY = this.cam.y;

    for (let x = 0; x < W; x++) {
      const cameraX = (2 * x) / W - 1;
      const rayDirX = dirX + planeX * cameraX;
      const rayDirY = dirY + planeY * cameraX;

      const hit = castWallRay(floor, camX, camY, rayDirX, rayDirY, 15);
      const dist = Math.max(0.12, hit.perpWallDist);
      zBuf[x] = dist;

      if (hit.transparentHits.length > 0) {
        transparentCols.push({
          col: x,
          hits: hit.transparentHits.map((th) => ({
            perpDist: th.perpDist,
            wallX: th.wallX,
            side: th.side,
            kind: th.tile.kind === 'door_locked' ? 'door_locked' : 'door_open',
            mapX: th.mapX,
            mapY: th.mapY,
          })),
        });
      }

      if (!hit.hit || !hit.tile) continue;

      // Exact 3D world hit point & outward surface normal of this wall column
      const hitWorldX = camX + rayDirX * dist;
      const hitWorldY = camY + rayDirY * dist;
      const normX = hit.side === 0 ? (rayDirX > 0 ? -1 : 1) : 0;
      const normY = hit.side === 1 ? (rayDirY > 0 ? -1 : 1) : 0;

      // Directional right-hand torchlight (dramatic inverse-square falloff + Lambert normal angle!)
      let warmLight = 0;
      if (!floor.isOutdoors) {
        const ldx = torchX - hitWorldX;
        const ldy = torchY - hitWorldY;
        const d2 = ldx * ldx + ldy * ldy;
        const d = Math.sqrt(d2) + 0.001;
        const ndotl = Math.max(0.16, (ldx * normX + ldy * normY) / d);
        warmLight += (torchStrength * 1.38 * ndotl) / (0.34 + d2 * 0.56);
      }

      // Accumulate dynamic world point lights (wall sconces, shrine lantern, Carbunculus seal!)
      for (let li = 0; li < lights.length; li++) {
        const l = lights[li];
        const ldx = l.x - hitWorldX;
        const ldy = l.y - hitWorldY;
        const d2 = ldx * ldx + ldy * ldy;
        if (d2 >= l.radius * l.radius) continue;
        const d = Math.sqrt(d2) + 0.001;
        const ndotl = Math.max(0.2, (ldx * normX + ldy * normY) / d);
        const atten = Math.max(0, 1 - d / l.radius);
        warmLight += l.intensity * atten * atten * (0.45 + 0.75 * ndotl);
      }

      // Subtle directional side contrast + strong corner AO near tile seams (wallX near 0 or 1)
      const sideFactor = hit.side === 1 ? 0.86 : 1.0;
      const cornerDist = Math.min(hit.wallX, 1 - hit.wallX);
      const cornerAO = cornerDist < 0.09 ? 0.66 + (cornerDist / 0.09) * 0.34 : 1.0;
      const colAO = sideFactor * cornerAO;

      // Pick deterministic mipmapped wall variant (breaks repetition!)
      const tex = this.pickWallTexture(floor, hit.tile.kind, hit.mapX, hit.mapY);

      const lineH = Math.floor(H / dist);
      const drawStart = Math.max(0, Math.floor(horizon - lineH / 2));
      const drawEnd = Math.min(H - 1, Math.floor(horizon + lineH / 2));

      const wallTop = horizon - lineH / 2;
      const invLineH = 1 / Math.max(1, lineH);
      const u = hit.wallX;

      const mistKind: MistKind = inGas
        ? 'gas'
        : floor.isOutdoors
        ? 'outdoors'
        : state.floor === 2
        ? 'crypt'
        : 'cellar';
      const distFog = floor.isOutdoors
        ? smoothstep(2.6, 8.8, dist) * 0.48
        : smoothstep(1.8, 7.6, dist) * (state.floor === 2 ? 0.68 : 0.46);
      const mistWave = sampleWorldMistCloud(hitWorldX, hitWorldY, timeSec);
      const lowMistBase = floor.isOutdoors
        ? smoothstep(2.1, 6.2, dist) * 0.24 * mistWave
        : smoothstep(1.35, 5.2, dist) * (state.floor === 2 ? 0.56 : 0.34) * mistWave;

      for (let y = drawStart; y <= drawEnd; y++) {
        const v = (y - wallTop) * invLineH;
        const src = sampleMip(tex, u, v, dist);

        // Strong baked wall-ceiling & wall-floor junction AO (eliminates flat 3D look!)
        const topAO = v < 0.11 ? 0.62 + (v / 0.11) * 0.38 : 1.0;
        const botAO = v > 0.87 ? 0.56 + ((1 - v) / 0.13) * 0.44 : 1.0;
        const pixelAO = colAO * topAO * botAO;

        // Ground-hugging volumetric vapor curls up the lower third of distant walls!
        const groundHeightFade = smoothstep(0.42, 0.96, v);
        const wallMist = Math.min(0.84, distFog + lowMistBase * groundHeightFade);

        buf[y * W + x] = shadeHueShiftedPixel(
          src,
          warmLight,
          ambientCool,
          pixelAO,
          inGas,
          floor.isOutdoors,
          x,
          y,
          lut,
          wallMist,
          mistKind
        );
      }
    }

    // ── 4. TRANSPARENT MID-TILE GOTHIC IRON GRATES & OPEN ARCHWAYS ───────────
    for (const tc of transparentCols) {
      const x = tc.col;
      for (let hi = tc.hits.length - 1; hi >= 0; hi--) {
        const th = tc.hits[hi];
        const dist = Math.max(0.16, th.perpDist);
        if (dist >= zBuf[x]) continue;

        const tex = th.kind === 'door_locked' ? this.atlas.ironGrateMip : this.atlas.doorOpenFrameMip;
        const lineH = Math.floor(H / dist);
        const drawStart = Math.max(0, Math.floor(horizon - lineH / 2));
        const drawEnd = Math.min(H - 1, Math.floor(horizon + lineH / 2));
        const wallTop = horizon - lineH / 2;
        const invLineH = 1 / Math.max(1, lineH);

        const hitX = th.mapX + 0.5;
        const hitY = th.mapY + 0.5;
        const ldx = torchX - hitX;
        const ldy = torchY - hitY;
        const warmLight = floor.isOutdoors
          ? 0.2
          : (torchStrength * 1.25) / (0.35 + (ldx * ldx + ldy * ldy) * 0.45);
        const sideAO = th.side === 1 ? 0.88 : 1.0;

        for (let y = drawStart; y <= drawEnd; y++) {
          const v = (y - wallTop) * invLineH;
          const src = sampleMip(tex, th.wallX, v, dist);
          if ((src >>> 24) < 128) continue;

          const topAO = v < 0.1 ? 0.72 + (v / 0.1) * 0.28 : 1.0;
          const botAO = v > 0.88 ? 0.65 + ((1 - v) / 0.12) * 0.35 : 1.0;
          buf[y * W + x] = shadeHueShiftedPixel(
            src,
            warmLight,
            ambientCool,
            sideAO * topAO * botAO,
            inGas,
            floor.isOutdoors,
            x,
            y,
            lut
          );
        }
      }
    }

    // ── 5. Z-BUFFERED BILLBOARDS (UNIFIED-DENSITY ENEMIES, SCONCES, PROPS) ───
    const billboards = this.collectBillboards(state, floor, sconces, rubbles, timeSec, anim);
    billboards.sort((a, b) => b.distSq - a.distSq);

    this.renderBillboards(
      buf,
      zBuf,
      W,
      H,
      horizon,
      dirX,
      dirY,
      planeX,
      planeY,
      billboards,
      torchX,
      torchY,
      torchStrength,
      ambientCool,
      lights,
      floor.isOutdoors,
      inGas,
      timeSec,
      anim,
      lut
    );

    // ── 6. FLOATING TORCH DUST MOTES & EMBER SPARKS (PALETTE-SNAPPED 1×1 PX) ─
    this.renderDustAndEmbers(buf, W, H, floor.isOutdoors, inGas, state.torchFuel, timeSec);

    // ── 7. SUBTLE COLD DREAD BORDER WHEN CALM IS LOW ─────────────────────────
    if (state.calm < 45) {
      this.renderDreadVignette(buf, W, H, (45 - state.calm) / 45);
    }

    // ── 8. FOREGROUND PARTY WEAPON SWING / SHIELD GUARD OVERLAY ──────────────
    if (anim.weaponSwing && anim.weaponSwing.life > 0) {
      this.drawPartyWeaponOverlay(buf, W, H, anim.weaponSwing.kind, anim.weaponSwing.life, bobPx);
    }

    // ── 9. HEROIC PALETTE-UNIFIED MEDIEVAL IRON-CAGED TORCH ──────────────────
    if (!floor.isOutdoors) {
      this.drawHeroicIronTorch(buf, W, H, state.torchFuel, inGas, timeSec, bobPx, lut);
    }

    // ── 9. CRISP EXACT INTEGER NEAREST-NEIGHBOR BLIT (ZERO BLUR / ZERO AA!) ──
    this.fbCtx.putImageData(this.fbImage, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0a0a16';
    ctx.fillRect(0, 0, viewW, viewH);

    const blitW = W * this.intScale;
    const blitH = H * this.intScale;
    const ox = Math.floor((viewW - blitW) / 2) + shakeX * this.intScale;
    const oy = Math.floor((viewH - blitH) / 2);
    ctx.drawImage(this.fbCanvas, 0, 0, W, H, ox, oy, blitW, blitH);

    // Update interactive center hotspot
    this.centerHotspot = {
      x: viewW * 0.28,
      y: viewH * 0.18,
      w: viewW * 0.44,
      h: viewH * 0.64,
    };

    // Floating combat damage / status popup
    if (anim.floatingText && anim.floatingText.life > 0) {
      const f = anim.floatingText;
      const alpha = Math.min(1, f.life * 1.4);
      const lift = (1 - f.life) * 34;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 18px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0a0a16';
      ctx.fillText(f.text, viewW / 2 + 2, viewH * 0.44 - lift + 2);
      ctx.fillStyle =
        f.tone === 'crit' || f.tone === 'fear'
          ? '#ee8228'
          : f.tone === 'heal'
          ? '#9ad192'
          : f.tone === 'miss'
          ? '#9db8cc'
          : '#fce098';
      ctx.fillText(f.text, viewW / 2, viewH * 0.44 - lift);
      ctx.restore();
    }
  }

  private pickWallTexture(floor: FloorMap, kind: string, mapX: number, mapY: number): MipTexture {
    if (kind === 'bush_wall') {
      return this.atlas.bushWallVariants[(mapX + mapY) & 1];
    }
    if (kind === 'secret_wall') return this.atlas.secretWall;
    if (kind === 'sealed_deep') return this.atlas.sealedDeep;
    if (floor.id === 2) {
      const idx = pickWallVariantIndex(mapX, mapY, this.atlas.cryptWallVariants.length);
      return this.atlas.cryptWallVariants[idx];
    }
    const idx = pickWallVariantIndex(mapX, mapY, this.atlas.stoneWallVariants.length);
    return this.atlas.stoneWallVariants[idx];
  }

  private renderOutdoorsSky(
    buf: Uint32Array,
    W: number,
    H: number,
    horizon: number,
    camAngle: number,
    timeSec: number
  ): void {
    const skyEnd = Math.min(H, Math.max(0, horizon + 1));
    // Palette-banded twilight gradient with 4x4 Bayer dithering (deep indigo -> horizon blue)
    const skyRamp = [P(0), P(25), P(26), P(27)];
    for (let y = 0; y < skyEnd; y++) {
      const t = (y / Math.max(1, skyEnd)) * (skyRamp.length - 1);
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const bayer = (BAYER_4X4[((y & 3) << 2) | (x & 3)] + 0.5) / 16 - 0.5;
        const idx = Math.max(0, Math.min(skyRamp.length - 1, Math.floor(t + bayer * 0.85 + 0.5)));
        buf[rowOff + x] = skyRamp[idx];
      }
    }

    // Crisp pixel crescent moon & subtle Bayer lunar halo drifting with camera yaw
    const moonYaw = -Math.PI / 2 - 0.18;
    let deltaAngle = moonYaw - camAngle;
    while (deltaAngle > Math.PI) deltaAngle -= Math.PI * 2;
    while (deltaAngle < -Math.PI) deltaAngle += Math.PI * 2;

    const moonX = Math.floor(W * 0.5 + deltaAngle * W * 0.65);
    const moonY = Math.floor(horizon * 0.34);
    const moonR = Math.max(9, Math.floor(H * 0.048));

    if (moonX > -40 && moonX < W + 40) {
      for (let dy = -moonR * 2; dy <= moonR * 2; dy++) {
        const py = moonY + dy;
        if (py < 0 || py >= skyEnd) continue;
        for (let dx = -moonR * 2; dx <= moonR * 2; dx++) {
          const px = moonX + dx;
          if (px < 0 || px >= W) continue;
          const d = Math.hypot(dx, dy);
          if (d <= moonR) {
            const cutD = Math.hypot(dx - moonR * 0.44, dy + moonR * 0.14);
            if (cutD > moonR * 0.84) {
              buf[py * W + px] = d < moonR * 0.7 ? P(18) : P(29);
            }
          } else if (d < moonR * 1.9) {
            const bayer = BAYER_4X4[((py & 3) << 2) | (px & 3)] / 16;
            const halo = 1 - (d - moonR) / (moonR * 0.9);
            if (halo * 0.55 > bayer) {
              buf[py * W + px] = P(27);
            }
          }
        }
      }
    }

    // Crisp 1x1 twinkling stars
    for (let i = 0; i < 34; i++) {
      const worldAz = ((i * 1.6180339) % 1) * Math.PI * 2 - Math.PI;
      let da = worldAz - camAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const sx = Math.floor(W * 0.5 + da * W * 0.65);
      const sy = Math.floor((((i * 29 + 11) % 68) / 100) * skyEnd);
      if (sx >= 1 && sx < W - 1 && sy >= 1 && sy < skyEnd - 14) {
        const tw = Math.sin(timeSec * 2.2 + i * 2.7);
        buf[sy * W + sx] = tw > 0.35 ? P(18) : P(29);
      }
    }

    // Distant 1465 Moravian rolling hills & Olomouc Cathedral twin spires silhouette on horizon!
    const hillBaseY = skyEnd;
    for (let x = 0; x < W; x++) {
      const az = camAngle + ((x / Math.max(1, W)) - 0.5) * 1.15;
      const hillH =
        Math.floor(
          8 +
            Math.sin(az * 3.1 + 0.7) * 5 +
            Math.sin(az * 7.4 - 1.2) * 2.5 +
            Math.cos(az * 1.9) * 3
        );
      for (let y = Math.max(0, hillBaseY - hillH); y < hillBaseY; y++) {
        buf[y * W + x] = y < hillBaseY - hillH + 2 ? P(26) : P(25);
      }
    }

    // Twin Gothic spires of Olomouc (Dóm sv. Václava) peeking above northern-east horizon
    const spireYaw = -Math.PI / 2 + 0.24;
    let spireDelta = spireYaw - camAngle;
    while (spireDelta > Math.PI) spireDelta -= Math.PI * 2;
    while (spireDelta < -Math.PI) spireDelta += Math.PI * 2;
    const catX = Math.floor(W * 0.5 + spireDelta * W * 0.65);
    if (catX > -30 && catX < W + 30 && hillBaseY > 28) {
      const drawPix = (px: number, py: number, col: number) => {
        if (px >= 0 && px < W && py >= 0 && py < hillBaseY) buf[py * W + px] = col;
      };
      // Cathedral nave roof silhouette
      for (let dx = -12; dx <= 12; dx++) {
        for (let dy = 0; dy < 11; dy++) {
          drawPix(catX + dx, hillBaseY - 6 - dy, P(1));
        }
      }
      // Left & right twin gothic spires + warm tiny chancel lantern glint
      for (const sxOff of [-8, 8]) {
        for (let h = 0; h < 22; h++) {
          const hw = Math.max(0, Math.floor((1 - h / 22) * 3.2));
          for (let dx = -hw; dx <= hw; dx++) {
            drawPix(catX + sxOff + dx, hillBaseY - 14 - h, h > 16 ? P(25) : P(1));
          }
        }
      }
      // Central tall lantern spire
      for (let h = 0; h < 27; h++) {
        const hw = h < 12 ? 2 : h < 21 ? 1 : 0;
        for (let dx = -hw; dx <= hw; dx++) {
          drawPix(catX + dx, hillBaseY - 14 - h, P(1));
        }
      }
      // Tiny warm candle window in abbey tower
      drawPix(catX, hillBaseY - 12, P(16));
      drawPix(catX - 4, hillBaseY - 11, P(15));
      drawPix(catX + 4, hillBaseY - 11, P(15));
    }

    // Soft twilight horizon mist veil (Bayer dithered)
    const mistRows = Math.min(10, Math.floor(skyEnd * 0.14));
    for (let dy = 0; dy < mistRows; dy++) {
      const py = skyEnd - 1 - dy;
      if (py < 0) continue;
      const alpha = (1 - dy / Math.max(1, mistRows)) * 0.42;
      for (let x = 0; x < W; x++) {
        const bayer = BAYER_4X4[((py & 3) << 2) | (x & 3)] / 16;
        if (alpha > bayer) {
          buf[py * W + x] = P(27);
        }
      }
    }
  }

  private renderFloorAndCeiling(
    buf: Uint32Array,
    W: number,
    H: number,
    horizon: number,
    dirX: number,
    dirY: number,
    planeX: number,
    planeY: number,
    floor: FloorMap,
    torchX: number,
    torchY: number,
    torchStrength: number,
    ambientCool: number,
    lights: WorldLight[],
    inGas: boolean,
    timeSec: number,
    lut: Uint32Array
  ): void {
    const rayDirX0 = dirX - planeX;
    const rayDirY0 = dirY - planeY;
    const rayDirX1 = dirX + planeX;
    const rayDirY1 = dirY + planeY;
    const posZ = 0.5 * H;
    const camX = this.cam!.x;
    const camY = this.cam!.y;

    const ceilTex = floor.id === 2 ? this.atlas.cryptCeil : this.atlas.stoneCeil;
    const waterShift = (timeSec * 0.18) % 1;

    // ── Floor rows (below horizon) — slightly higher ambient value for crisp Floor > Wall > Ceiling readability! ──
    for (let y = Math.max(0, horizon + 1); y < H; y++) {
      const p = y - horizon;
      const rowDist = posZ / p;
      if (rowDist > 14) {
        const fog = floor.isOutdoors ? P(25) : P(0);
        buf.fill(fog, y * W, (y + 1) * W);
        continue;
      }

      const floorStepX = (rowDist * (rayDirX1 - rayDirX0)) / W;
      const floorStepY = (rowDist * (rayDirY1 - rayDirY0)) / W;
      let fx = camX + rowDist * rayDirX0;
      let fy = camY + rowDist * rayDirY0;

      const rowOff = y * W;
      const floorAmbient = ambientCool * 1.12;

      for (let x = 0; x < W; x++) {
        const tx = Math.floor(fx);
        const ty = Math.floor(fy);
        const tile =
          ty >= 0 && ty < floor.height && tx >= 0 && tx < floor.width ? floor.tiles[ty][tx] : null;

        let u = fx - tx;
        let v = fy - ty;
        let floorTex: MipTexture;

        if (floor.isOutdoors) {
          floorTex =
            tile?.kind === 'hatch_down'
              ? this.atlas.hatchDownFloor
              : this.atlas.forestFloorVariants[pickFloorVariantIndex(tx, ty, this.atlas.forestFloorVariants.length)];
        } else if (tile?.kind === 'water') {
          floorTex = this.atlas.waterFloor;
          u = (u + waterShift) % 1;
        } else if (tile?.kind === 'gas') {
          floorTex = this.atlas.gasFloor;
        } else if (floor.id === 2) {
          floorTex = this.atlas.cryptFloorVariants[pickFloorVariantIndex(tx, ty, this.atlas.cryptFloorVariants.length)];
        } else {
          floorTex = this.atlas.stoneFloorVariants[pickFloorVariantIndex(tx, ty, this.atlas.stoneFloorVariants.length)];
        }

        let src = sampleMip(floorTex, u, v, rowDist);

        // Crisp player chalk mark X on floor
        if (tile?.chalkMark) {
          const du = Math.abs(u - 0.5);
          const dv = Math.abs(v - 0.5);
          if (du < 0.25 && dv < 0.25 && Math.abs(du - dv) < 0.055) {
            src = P(18);
          }
        }

        // Baked geometric Wall-Floor Junction AO on floor edges bordering solid walls!
        let edgeAO = 1.0;
        if (u < 0.14 && isSolidTile(floor, tx - 1, ty)) edgeAO *= 0.64 + (u / 0.14) * 0.36;
        if (u > 0.86 && isSolidTile(floor, tx + 1, ty)) edgeAO *= 0.64 + ((1 - u) / 0.14) * 0.36;
        if (v < 0.14 && isSolidTile(floor, tx, ty - 1)) edgeAO *= 0.64 + (v / 0.14) * 0.36;
        if (v > 0.86 && isSolidTile(floor, tx, ty + 1)) edgeAO *= 0.64 + ((1 - v) / 0.14) * 0.36;

        // Real 3D right-hand torch pool + dynamic world sconce pools on floor flagstones!
        let warmLight = 0;
        if (!floor.isOutdoors) {
          const tdx = fx - torchX;
          const tdy = fy - torchY;
          warmLight += (torchStrength * 1.12) / (0.32 + (tdx * tdx + tdy * tdy) * 0.54);
        }
        for (let li = 0; li < lights.length; li++) {
          const l = lights[li];
          const ldx = fx - l.x;
          const ldy = fy - l.y;
          const d2 = ldx * ldx + ldy * ldy;
          if (d2 >= l.radius * l.radius) continue;
          const atten = Math.max(0, 1 - Math.sqrt(d2) / l.radius);
          warmLight += l.intensity * atten * atten * 0.94;
        }

        // Smooth volumetric ground-hugging 3D mist rolling organically across flagstones!
        const tileInGas = inGas || tile?.kind === 'gas';
        const floorMistKind: MistKind = tileInGas
          ? 'gas'
          : floor.isOutdoors
          ? 'outdoors'
          : floor.id === 2
          ? 'crypt'
          : 'cellar';
        const cloud = sampleWorldMistCloud(fx, fy, timeSec);
        const baseMist = tile?.kind === 'gas'
          ? smoothstep(0.45, 3.6, rowDist) * 0.72 * cloud
          : floor.isOutdoors
          ? smoothstep(2.2, 7.2, rowDist) * 0.36 * cloud
          : smoothstep(1.35, 6.0, rowDist) * (floor.id === 2 ? 0.64 : 0.42) * cloud;
        // Torch heat burns back nearby mist slightly so your lantern carves a warm clear pocket!
        const floorMist = Math.max(0, baseMist * (1 - Math.min(0.65, warmLight * 0.42)));

        // Flickering wet stone / water specular torch reflections on damp tiles!
        let shaded = shadeHueShiftedPixel(
          src,
          warmLight,
          floorAmbient,
          edgeAO,
          tileInGas,
          floor.isOutdoors,
          x,
          y,
          lut,
          floorMist,
          floorMistKind
        );
        if (!floor.isOutdoors && warmLight > 0.36 && rowDist < 5.2) {
          const isWater = tile?.kind === 'water';
          const dampTile = isWater || ((Math.imul(tx, 37) ^ Math.imul(ty, 71)) & 7) === 0;
          if (dampTile) {
            const ripple = Math.sin(fx * 11.5 + timeSec * 5.2) * Math.cos(fy * 9.5 - timeSec * 3.8);
            const glintThreshold = isWater ? 0.62 : 0.84;
            if (ripple > glintThreshold) {
              shaded = isWater ? P(17) : P(12);
            }
          }
        }
        buf[rowOff + x] = shaded;

        fx += floorStepX;
        fy += floorStepY;
      }
    }

    // ── Vaulted Ceiling rows (indoors only — DARKEST value plane so walls & floor pop!) ──
    if (!floor.isOutdoors) {
      for (let y = 0; y <= Math.min(H - 1, horizon); y++) {
        const p = Math.max(1, horizon - y);
        const rowDist = posZ / p;
        if (rowDist > 13.5) {
          buf.fill(P(0), y * W, (y + 1) * W);
          continue;
        }

        const stepX = (rowDist * (rayDirX1 - rayDirX0)) / W;
        const stepY = (rowDist * (rayDirY1 - rayDirY0)) / W;
        let cx = camX + rowDist * rayDirX0;
        let cy = camY + rowDist * rayDirY0;

        const rowOff = y * W;
        const ceilAmbient = ambientCool * 0.68;

        for (let x = 0; x < W; x++) {
          const tx = Math.floor(cx);
          const ty = Math.floor(cy);
          const u = cx - tx;
          const v = cy - ty;
          const src = sampleMip(ceilTex, u, v, rowDist);

          let warmLight = 0;
          const tdx = cx - torchX;
          const tdy = cy - torchY;
          warmLight += (torchStrength * 0.85) / (0.42 + (tdx * tdx + tdy * tdy) * 0.52);

          for (let li = 0; li < lights.length; li++) {
            const l = lights[li];
            const ldx = cx - l.x;
            const ldy = cy - l.y;
            const d2 = ldx * ldx + ldy * ldy;
            if (d2 >= l.radius * l.radius) continue;
            const atten = Math.max(0, 1 - Math.sqrt(d2) / l.radius);
            warmLight += l.intensity * atten * atten * 0.72;
          }

          buf[rowOff + x] = shadeHueShiftedPixel(
            src,
            warmLight,
            ceilAmbient,
            0.85,
            inGas,
            false,
            x,
            y,
            lut
          );

          cx += stepX;
          cy += stepY;
        }
      }
    }
  }

  private collectBillboards(
    state: GameState,
    floor: FloorMap,
    sconces: { x: number; y: number }[],
    rubbles: { x: number; y: number }[],
    timeSec: number,
    anim: ViewportAnimState
  ): RenderBillboard[] {
    const list: RenderBillboard[] = [];
    const maxDistSq = 12 * 12;

    // Wall-mounted burning iron sconces (cast warm pools down the dark corridor!)
    for (const s of sconces) {
      const distSq = (s.x - this.cam!.x) ** 2 + (s.y - this.cam!.y) ** 2;
      if (distSq > maxDistSq || distSq < 0.08) continue;
      list.push({
        x: s.x,
        y: s.y,
        distSq,
        sprite: this.atlas.props.sconce,
        worldHeight: 0.44,
        isEnemy: false,
        emissive: true,
        castShadow: false,
        shadowRadiusRatio: 0,
        mountOffset: 0.28,
      });
    }

    // Subtle stone rubble & cellar skull clusters breaking corridor repetition
    for (const r of rubbles) {
      const distSq = (r.x - this.cam!.x) ** 2 + (r.y - this.cam!.y) ** 2;
      if (distSq > maxDistSq || distSq < 0.08) continue;
      list.push({
        x: r.x,
        y: r.y,
        distSq,
        sprite: this.atlas.props.rubble,
        worldHeight: 0.28,
        isEnemy: false,
        castShadow: true,
        shadowRadiusRatio: 0.44,
      });
    }

    // Interactive world props
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        const tile = floor.tiles[y][x];
        const wx = x + 0.5;
        const wy = y + 0.5;
        const distSq = (wx - this.cam!.x) ** 2 + (wy - this.cam!.y) ** 2;
        if (distSq > maxDistSq || distSq < 0.05) continue;

        if (tile.kind === 'alcove') {
          const hasLoot = !!tile.loot && !tile.loot.collected;
          list.push({
            x: wx,
            y: wy,
            distSq,
            sprite: hasLoot ? this.atlas.props.alcoveFull : this.atlas.props.alcoveEmpty,
            worldHeight: 0.64,
            isEnemy: false,
            emissive: hasLoot,
            castShadow: true,
            shadowRadiusRatio: 0.42,
          });
        } else if (tile.kind === 'inscription') {
          list.push({
            x: wx,
            y: wy,
            distSq,
            sprite: this.atlas.props.inscription,
            worldHeight: 0.68,
            isEnemy: false,
            emissive: true,
            castShadow: true,
            shadowRadiusRatio: 0.36,
          });
        } else if (tile.kind === 'hatch_up') {
          list.push({
            x: wx,
            y: wy,
            distSq,
            sprite: this.atlas.props.hatchUp,
            worldHeight: 0.98,
            isEnemy: false,
            emissive: true,
            castShadow: false,
            shadowRadiusRatio: 0,
          });
        } else if (tile.kind === 'stairs_down') {
          list.push({
            x: wx,
            y: wy,
            distSq,
            sprite: this.atlas.props.stairsDown,
            worldHeight: 0.88,
            isEnemy: false,
            castShadow: false,
            shadowRadiusRatio: 0,
          });
        } else if (tile.kind === 'stairs_up') {
          list.push({
            x: wx,
            y: wy,
            distSq,
            sprite: this.atlas.props.stairsUp,
            worldHeight: 0.88,
            isEnemy: false,
            castShadow: false,
            shadowRadiusRatio: 0,
          });
        } else if (tile.kind === 'shrine') {
          list.push({
            x: wx,
            y: wy,
            distSq,
            sprite: this.atlas.props.shrine,
            worldHeight: 0.88,
            isEnemy: false,
            emissive: true,
            castShadow: true,
            shadowRadiusRatio: 0.42,
          });
        }
      }
    }

    // Active enemies — unified texel density, realistic proportions & exact floor contact!
    for (const enemy of state.enemies) {
      if (enemy.defeated || enemy.floor !== state.floor) continue;
      const sp = this.enemySprites[enemy.sprite];
      if (!sp) continue;
      const wx = enemy.x + 0.5;
      const wy = enemy.y + 0.5;
      const distSq = (wx - this.cam!.x) ** 2 + (wy - this.cam!.y) ** 2;
      if (distSq > maxDistSq || distSq < 0.05) continue;

      const isEngaged = state.activeEnemyId === enemy.id;
      const pulse = isEngaged && anim.hitFlash <= 0.01 ? Math.sin(timeSec * 4.5) * 0.01 : 0;

      list.push({
        x: wx,
        y: wy,
        distSq,
        sprite: sp,
        worldHeight:
          (enemy.sprite === 'wolf' ? 0.44 : enemy.sprite === 'wraith' ? 0.72 : enemy.sprite==='giant_rat'?.43:enemy.sprite==='giant_snake'?.63:enemy.sprite==='giant_toad'?.49:0.68) + pulse,
        isEnemy: true,
        enemy,
        castShadow: true,
        shadowRadiusRatio: enemy.sprite === 'wolf' ? 0.46 : 0.34,
        hoverOffset: enemy.sprite === 'wraith' ? 0.05 + Math.sin(timeSec * 3.1) * 0.025 : 0,
      });
    }

    return list;
  }

  private renderBillboards(
    buf: Uint32Array,
    zBuf: Float32Array,
    W: number,
    H: number,
    horizon: number,
    dirX: number,
    dirY: number,
    planeX: number,
    planeY: number,
    billboards: RenderBillboard[],
    torchX: number,
    torchY: number,
    torchStrength: number,
    ambientCool: number,
    lights: WorldLight[],
    isOutdoors: boolean,
    inGas: boolean,
    timeSec: number,
    anim: ViewportAnimState,
    lut: Uint32Array
  ): void {
    const invDet = 1.0 / (planeX * dirY - dirX * planeY);

    for (const b of billboards) {
      const sx = b.x - this.cam!.x;
      const sy = b.y - this.cam!.y;

      const transformX = invDet * (dirY * sx - dirX * sy);
      const transformY = invDet * (-planeY * sx + planeX * sy);
      if (transformY <= 0.2) continue;

      const fullCellH = H / transformY;
      const floorY = horizon + fullCellH * 0.5;
      const liftPx = ((b.hoverOffset ?? 0) + (b.mountOffset ?? 0)) * fullCellH;

      const sp = b.sprite;
      const visibleFrac = Math.max(0.4, (sp.footBottomY + 1) / sp.h);
      const spriteH = Math.max(2, Math.round((fullCellH * b.worldHeight) / visibleFrac));
      const aspect = sp.w / Math.max(1, sp.h);
      const spriteW = Math.max(2, Math.round(spriteH * aspect));

      const isStruck = b.isEnemy && anim.hitFlash > 0.05 && transformY < 2.2;
      const recoilX = isStruck ? Math.round(Math.sin(anim.hitFlash * Math.PI) * 7) : 0;

      const screenX = Math.floor((W / 2) * (1 + transformX / transformY)) + recoilX;

      const footInSpritePx = Math.round(((sp.footBottomY + 1) / sp.h) * spriteH);
      const exactTopY = Math.round(floorY - liftPx - footInSpritePx);
      const exactBotY = exactTopY + spriteH;

      const drawStartY = Math.max(0, exactTopY);
      const drawEndY = Math.min(H - 1, exactBotY - 1);
      const drawStartX = Math.max(0, Math.floor(screenX - spriteW / 2));
      const drawEndX = Math.min(W - 1, Math.floor(screenX + spriteW / 2) - 1);

      // 1. Clean palette-unified Bayer-dithered cold-indigo floor contact shadow (ZERO striped hatching!)
      if (b.castShadow) {
        const shadowCy = Math.round(floorY);
        const shadowRx = Math.max(5, Math.round(spriteW * b.shadowRadiusRatio));
        const shadowRy = Math.max(2, Math.round(shadowRx * 0.22));
        const y0 = Math.max(0, shadowCy - shadowRy);
        const y1 = Math.min(H - 1, shadowCy + shadowRy);
        const x0 = Math.max(0, screenX - shadowRx);
        const x1 = Math.min(W - 1, screenX + shadowRx);

        for (let y = y0; y <= y1; y++) {
          const ndy = (y - shadowCy) / Math.max(1, shadowRy);
          const ndy2 = ndy * ndy;
          const rowOff = y * W;
          for (let x = x0; x <= x1; x++) {
            if (transformY >= zBuf[x] + 0.14) continue;
            const ndx = (x - screenX) / Math.max(1, shadowRx);
            const d2 = ndx * ndx + ndy2;
            if (d2 >= 1.0) continue;
            const falloff = 1 - d2;
            const bayer = BAYER_4X4[((y & 3) << 2) | (x & 3)] / 16;
            if (falloff > 0.58) {
              buf[rowOff + x] = P(0); // Solid deep indigo core directly under feet
            } else if (falloff * 1.35 > bayer) {
              buf[rowOff + x] = P(1); // Soft Bayer-feathered cold indigo rim
            }
          }
        }
      }

      // Compute directional torchlight + world sconce light at billboard position
      let warmLight = 0;
      if (!isOutdoors) {
        const tdx = b.x - torchX;
        const tdy = b.y - torchY;
        warmLight += (torchStrength * 1.55) / (0.28 + (tdx * tdx + tdy * tdy) * 0.42);
      }
      for (let li = 0; li < lights.length; li++) {
        const l = lights[li];
        const ldx = b.x - l.x;
        const ldy = b.y - l.y;
        const d2 = ldx * ldx + ldy * ldy;
        if (d2 >= l.radius * l.radius) continue;
        const atten = Math.max(0, 1 - Math.sqrt(d2) / l.radius);
        warmLight += l.intensity * atten * atten * 1.15;
      }

      // Higher contrast figure-ground boost for actors & interactive props!
      const actorWarmBoost = b.isEnemy ? 0.24 : b.emissive ? 0.42 : 0.12;
      const actorAmbient = ambientCool + (b.isEnemy ? 0.14 : 0.08);

      // Select active animation frame
      let framePixels = sp.pixels;
      if (sp.frames && sp.frames.length > 1) {
        const fps = b.isEnemy ? (b.enemy?.sprite === 'wolf' ? 5.5 : 4.2) : 6.0;
        const idx = ((Math.floor(timeSec * fps + b.x * 2) % sp.frames.length)+sp.frames.length)%sp.frames.length;
        framePixels = sp.frames[idx];
      }

      const spriteLeft = screenX - spriteW / 2;

      // True 3D depth mist on distant billboards (zero mist on foreground chests/enemies!)
      const bMistKind: MistKind = inGas
        ? 'gas'
        : isOutdoors
        ? 'outdoors'
        : ambientCool <= 0.12
        ? 'crypt'
        : 'cellar';
      const bCloud = sampleWorldMistCloud(b.x, b.y, timeSec);
      const bBaseMist = isOutdoors
        ? smoothstep(2.5, 7.5, transformY) * 0.34 * bCloud
        : smoothstep(1.65, 6.2, transformY) * 0.52 * bCloud;

      // 2. Render crisp pixel-art sprite columns with directional rim-lit warmth & 3D mist!
      for (let stripe = drawStartX; stripe <= drawEndX; stripe++) {
        if (transformY >= zBuf[stripe]) continue;
        const texX = Math.floor(((stripe - spriteLeft) * sp.w) / spriteW);
        if (texX < 0 || texX >= sp.w) continue;

        // Subtle warm right-side rim catch-light from player's right-hand torch!
        const rightSideBias = !isOutdoors && b.isEnemy ? (texX / sp.w) * 0.22 : 0;

        for (let y = drawStartY; y <= drawEndY; y++) {
          const texY = Math.floor(((y - exactTopY) * sp.h) / spriteH);
          if (texY < 0 || texY >= sp.h) continue;

          const src = framePixels[texY * sp.w + texX];
          const a = src >>> 24;
          if (a < 80) continue;

          // Emissive flame/lantern cores & glowing predator/wraith eyes pierce the darkness!
          const sr = src & 0xff;
          const sg = (src >>> 8) & 0xff;
          const isFlamePixel = b.emissive && sr > 205 && sg > 100;
          const isGlowingEnemyEye =
            b.isEnemy &&
            ((b.enemy?.sprite === 'wolf' && (src === P(18) || src === P(17))) ||
              (b.enemy?.sprite === 'wraith' && (src === P(24) || src === P(18))));

          if (isFlamePixel || isGlowingEnemyEye) {
            buf[y * W + stripe] = src;
          } else if (isStruck && anim.hitFlash > 0.42) {
            buf[y * W + stripe] = P(18); // Crisp retro white-gold impact flash!
          } else {
            const footMist = bBaseMist * (0.45 + 0.55 * (texY / Math.max(1, sp.h)));
            buf[y * W + stripe] = shadeHueShiftedPixel(
              src,
              warmLight + actorWarmBoost + rightSideBias,
              actorAmbient,
              1.0,
              inGas,
              isOutdoors,
              stripe,
              y,
              lut,
              footMist,
              bMistKind
            );
          }
        }
      }

      // 3. Crisp pixel-art melee slash arc VFX across struck enemy!
      if (isStruck && anim.hitFlash > 0.15) {
        const prog = 1 - anim.hitFlash;
        const slashLen = Math.floor(spriteW * 0.85);
        const startX = Math.floor(screenX - slashLen * 0.45);
        const startY = Math.floor(exactTopY + spriteH * 0.22);
        const steps = Math.max(12, slashLen);
        for (let i = 0; i < steps; i++) {
          const t = i / steps;
          if (Math.abs(t - prog * 1.15) > 0.42) continue;
          const px = Math.round(startX + t * slashLen);
          const py = Math.round(startY + t * spriteH * 0.44 - Math.sin(t * Math.PI) * 8);
          for (let dy = -1; dy <= 1; dy++) {
            const iy = py + dy;
            if (px >= 0 && px < W && iy >= 0 && iy < H && transformY < zBuf[px] + 0.2) {
              buf[iy * W + px] = dy === 0 ? P(18) : P(17);
            }
          }
        }
      }
    }
  }

  private renderDustAndEmbers(
    buf: Uint32Array,
    W: number,
    H: number,
    isOutdoors: boolean,
    inGas: boolean,
    torchFuel: number,
    timeSec: number
  ): void {
    const count = isOutdoors ? 16 : torchFuel > 0 ? 22 : 10;
    for (let i = 0; i < count; i++) {
      const seed = i * 47.3;
      const x = Math.floor((((seed * 19.1 + Math.sin(timeSec * 0.8 + i) * 14) % W) + W) % W);
      const y = Math.floor((((seed * 11.7 - timeSec * (isOutdoors ? 4 : 9)) % H) + H) % H);
      if (x < 0 || x >= W || y < 0 || y >= H) continue;
      buf[y * W + x] = isOutdoors ? P(29) : inGas ? P(24) : i % 3 === 0 ? P(17) : P(12);
    }
  }

  private renderDreadVignette(buf: Uint32Array, W: number, H: number, dread: number): void {
    const border = Math.floor(20 * dread);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const edgeDist = Math.min(x, y, W - 1 - x, H - 1 - y);
        if (edgeDist >= border) continue;
        const bayer = BAYER_4X4[((y & 3) << 2) | (x & 3)] / 16;
        const k = (1 - edgeDist / Math.max(1, border)) * dread * 0.72;
        if (k > bayer) buf[y * W + x] = P(13);
      }
    }
  }

  /**
   * First-person pixel-art combat weapon overlays (Havel's iron flail, Písař's silver dagger, or oak shield wall)
   * drawn on the exact same logical pixel grid as the world!
   */
  private drawPartyWeaponOverlay(
    buf: Uint32Array,
    W: number,
    H: number,
    kind: 'flail' | 'dagger' | 'staff' | 'guard',
    life: number,
    bobPx: number
  ): void {
    const put = (x: number, y: number, col: number) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix >= 0 && ix < W && iy >= 0 && iy < H) buf[iy * W + ix] = col;
    };
    const fillDisk = (cx: number, cy: number, r: number, col: number) => {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r) put(cx + dx, cy + dy, col);
        }
      }
    };
    const drawLine = (x0: number, y0: number, x1: number, y1: number, thick: number, col: number) => {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        for (let dy = -thick; dy <= thick; dy++) {
          for (let dx = -thick; dx <= thick; dx++) {
            put(px + dx, py + dy, col);
          }
        }
      }
    };

    const p = 1 - Math.max(0, Math.min(1, life)); // 0 -> 1 over swing

    if (kind === 'guard') {
      // Raised iron-bound medieval oak kite shield on left side of viewport!
      const rise = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * (1 - Math.max(0, p - 0.65) / 0.35);
      const shW = Math.floor(W * 0.24);
      const shH = Math.floor(H * 0.42);
      const baseX = Math.floor(W * 0.08);
      const baseY = Math.floor(H - shH * rise + 6 + bobPx);
      for (let dy = 0; dy < shH; dy++) {
        const taper = dy > shH * 0.65 ? ((dy - shH * 0.65) / (shH * 0.35)) * (shW * 0.35) : 0;
        const x0 = Math.floor(baseX + taper);
        const x1 = Math.floor(baseX + shW - taper);
        for (let x = x0; x <= x1; x++) {
          const isRim = dy < 3 || x <= x0 + 2 || x >= x1 - 2 || dy > shH - 3;
          const isCross = Math.abs(x - (baseX + shW * 0.5)) <= 3 || Math.abs(dy - shH * 0.34) <= 3;
          if (isRim) put(x, baseY + dy, x < baseX + shW * 0.5 ? P(34) : P(30));
          else if (isCross) put(x, baseY + dy, P(14)); // Crimson abbey cross
          else put(x, baseY + dy, ((x + dy) & 7) === 0 ? P(31) : P(32)); // Oak planks
        }
      }
      // Central iron shield boss
      fillDisk(baseX + shW * 0.5, baseY + shH * 0.34, 6, P(34));
      fillDisk(baseX + shW * 0.5 - 1, baseY + shH * 0.34 - 1, 3, P(18));
      return;
    }

    if (kind === 'flail') {
      // Havel's heavy spiked iron flail sweeping diagonally from lower-left across center!
      const arcX = W * (0.12 + p * 0.58);
      const arcY = H * (0.74 - Math.sin(p * Math.PI) * 0.42);
      const handX = W * 0.14;
      const handY = H * 0.96;
      const midX = handX + (arcX - handX) * 0.52;
      const midY = handY + (arcY - handY) * 0.52;

      // Oak haft
      drawLine(handX, handY, midX, midY, 3, P(30));
      drawLine(handX, handY, midX, midY, 1, P(33));
      // Forged iron chain links
      for (let i = 1; i <= 5; i++) {
        const t = i / 6;
        const lx = midX + (arcX - midX) * t;
        const ly = midY + (arcY - midY) * t;
        fillDisk(lx, ly, 2, i % 2 === 0 ? P(34) : P(29));
      }
      // Motion blur trail behind iron ball
      for (let k = 1; k <= 6; k++) {
        const tp = Math.max(0, p - k * 0.045);
        const tx = W * (0.12 + tp * 0.58);
        const ty = H * (0.74 - Math.sin(tp * Math.PI) * 0.42);
        put(tx, ty, k < 3 ? P(18) : P(17));
        put(tx + 1, ty - 1, P(16));
      }
      // Spiked iron morningstar head
      fillDisk(arcX, arcY, 8, P(0));
      fillDisk(arcX, arcY, 7, P(30));
      fillDisk(arcX - 2, arcY - 2, 4, P(34));
      fillDisk(arcX - 3, arcY - 3, 2, P(18));
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2 + p * 4;
        drawLine(arcX, arcY, arcX + Math.cos(ang) * 12, arcY + Math.sin(ang) * 12, 1, P(35));
      }
      return;
    }

    // Dagger thrust/slash from lower-left-center toward enemy chest!
    const thrust = Math.sin(p * Math.PI);
    const tipX = W * (0.28 + thrust * 0.28);
    const tipY = H * (0.86 - thrust * 0.40);
    const hiltX = tipX - 34;
    const hiltY = tipY + 28;
    // Gleaming steel blade
    drawLine(hiltX, hiltY, tipX, tipY, 3, P(0));
    drawLine(hiltX, hiltY, tipX, tipY, 2, P(29));
    drawLine(hiltX + 1, hiltY - 1, tipX, tipY, 0, P(18));
    // Brass crossguard & leather pommel
    drawLine(hiltX - 7, hiltY - 7, hiltX + 7, hiltY + 7, 1, P(12));
    drawLine(hiltX, hiltY, hiltX - 10, hiltY + 9, 2, P(31));
  }

  /**
   * HEROIC PALETTE-UNIFIED MEDIEVAL IRON-CAGED TORCH
   * Drawn directly in our 36-color Monastic Palette on the exact same pixel grid as the 3D world!
   */
  private drawHeroicIronTorch(
    buf: Uint32Array,
    W: number,
    H: number,
    torchFuel: number,
    inGas: boolean,
    timeSec: number,
    bobPx: number,
    lut: Uint32Array
  ): void {
    const cx = Math.floor(W * 0.855);
    const cupY = Math.floor(H * 0.755) + Math.floor(bobPx * 0.85);
    const scale = 0.65 + (Math.max(0, torchFuel) / 100) * 0.42;

    // 1. Ordered Bayer-dithered warm golden firelight halo onto nearby wall pixels (matches palette!)
    if (torchFuel > 0) {
      const glowR = Math.floor(68 * scale);
      const glowCy = cupY - Math.floor(20 * scale);
      const glowCx = cx - 3;
      const y0 = Math.max(0, glowCy - glowR);
      const y1 = Math.min(H - 1, glowCy + glowR);
      const x0 = Math.max(0, glowCx - glowR);
      const x1 = Math.min(W - 1, glowCx + glowR);

      for (let y = y0; y <= y1; y++) {
        const dy = y - glowCy;
        const rowOff = y * W;
        for (let x = x0; x <= x1; x++) {
          const dx = x - glowCx;
          const d2 = dx * dx + dy * dy;
          if (d2 >= glowR * glowR) continue;
          const f = 1 - Math.sqrt(d2) / glowR;
          const bayer = BAYER_4X4[((y & 3) << 2) | (x & 3)] / 16;
          if (f * f * 0.85 > bayer * 0.65) {
            const p = buf[rowOff + x];
            const boost = f * f * 64;
            const r = clampByte((p & 0xff) + (inGas ? boost * 0.2 : boost * 1.15));
            const g = clampByte(((p >>> 8) & 0xff) + (inGas ? boost * 0.95 : boost * 0.68));
            const b = clampByte(((p >>> 16) & 0xff) + (inGas ? boost * 0.72 : boost * 0.16));
            buf[rowOff + x] = snapRGBToPalette(r, g, b, lut);
          }
        }
      }
    }

    const put = (x: number, y: number, col: number) => {
      const ix = Math.round(x);
      const iy = Math.round(y);
      if (ix < 0 || ix >= W || iy < 0 || iy >= H) return;
      buf[iy * W + ix] = col;
    };

    // 2. Heavy diagonal oak haft with leather grip straps
    const haftH = H - cupY + 10;
    for (let dy = 6; dy < haftH; dy++) {
      const slant = dy * 0.24;
      const halfW = dy < 14 ? 7 : 6;
      for (let dx = -halfW; dx <= halfW; dx++) {
        const px = Math.round(cx + dx + slant);
        const py = cupY + dy;
        const isWrap = dy > 20 && Math.abs(((dy + dx * 1.4) % 12 + 12) % 12 - 6) < 2;
        if (dx === -halfW || dx === halfW) {
          put(px, py, P(0));
        } else if (isWrap) {
          put(px, py, dx < 0 ? P(31) : P(30));
        } else {
          put(px, py, dx < -2 ? P(33) : dx < 2 ? P(32) : P(31));
        }
      }
    }

    // 3. Glowing charcoal ember core inside iron brazier cage
    for (let dy = -12; dy <= 8; dy++) {
      const slant = dy * 0.24;
      const t = (dy + 12) / 20;
      const halfW = Math.round(9 + Math.sin(t * Math.PI) * 4);
      for (let dx = -halfW; dx <= halfW; dx++) {
        const px = Math.round(cx + dx + slant);
        const py = cupY + dy;
        if (torchFuel > 0 && dy < 2 && ((px * 5 + py * 7) % 3 === 0 || dy < -6)) {
          put(px, py, inGas ? P(24) : dy < -5 ? P(17) : P(16));
        } else {
          put(px, py, P(30));
        }
      }
    }

    // 4. Forged wrought-iron fire basket & riveted collars
    for (let dy = -9; dy <= 12; dy++) {
      const slant = dy * 0.24;
      const halfW = dy < 0 ? Math.round(12 + (-dy) * 0.22) : Math.round(12 - dy * 0.4);
      const isCollar = dy === -2 || dy === -1 || dy === 6 || dy === 7 || dy === 11;
      for (let dx = -halfW; dx <= halfW; dx++) {
        const px = Math.round(cx + dx + slant);
        const py = cupY + dy;
        const isProng =
          Math.abs(dx) >= halfW - 1 ||
          Math.abs(dx) <= 1 ||
          Math.abs(Math.abs(dx) - Math.floor(halfW * 0.52)) <= 1;
        if (isCollar || (dy < 7 && isProng)) {
          const isRivet = (dy === -1 || dy === 7) && Math.abs(dx) % 5 === 0;
          if (isRivet) put(px, py, P(11));
          else if (dx < -halfW + 3) put(px, py, P(34));
          else if (dx > halfW * 0.4) put(px, py, P(0));
          else put(px, py, P(30));
        }
      }
    }

    if (torchFuel <= 0) return;

    // 5. Crisp palette-snapped roaring multi-tongue medieval flame
    const flameH = Math.round(42 * scale);
    const baseW = 13 * scale;
    const baseY = cupY - 8;

    for (let fy = 0; fy < flameH; fy++) {
      const frac = fy / Math.max(1, flameH);
      const curl =
        Math.sin(timeSec * 12.0 - frac * 5.0) * (4.6 * frac) +
        Math.cos(timeSec * 22.0 - frac * 8.2) * (1.8 * frac);
      const envelope = Math.pow(Math.sin(frac * Math.PI), 0.72) * (1 - frac * 0.34);
      const halfW = Math.max(1, Math.round(baseW * envelope));
      const fCx = cx - 2 + curl;
      const py = baseY - fy;

      for (let dx = -halfW; dx <= halfW; dx++) {
        const nd = Math.abs(dx) / Math.max(1, halfW);
        const tongue = Math.sin(dx * 0.55 + timeSec * 14 - fy * 0.35);
        if (frac > 0.6 && nd + tongue * 0.25 > 0.84) continue;
        const heat = (1 - nd * 0.76) * (1 - frac * 0.55);

        let col: number;
        if (inGas) {
          col = heat > 0.68 ? P(18) : heat > 0.42 ? P(24) : P(23);
        } else {
          col = heat > 0.72 ? P(18) : heat > 0.48 ? P(17) : heat > 0.24 ? P(16) : P(15);
        }
        put(fCx + dx, py, col);
      }
    }
  }
}
