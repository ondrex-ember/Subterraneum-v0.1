import type { TitleAtmosphere } from './titleAtmosphere';

/** Native virtual pixel-art grid of title-key-art.jpg (1672x941 / 4 = 418x235). */
export const FAUNA_VIRT_W = 418;
export const FAUNA_VIRT_H = 235;

export interface FaunaProfile {
  /** Max simultaneously active vaulted-ceiling bats (night / dusk). */
  bats: number;
  /** Max simultaneously active moths fluttering in corridor / near torches (night / dusk). */
  moths: number;
  /** Max simultaneously active cockroaches scurrying along stones (night / shadows). */
  roaches: number;
  /** Max simultaneously active mice scurrying on flagstones (day & night). */
  mice: number;
  /** Daytime flies & tiny fruit-flies / gnats (day / mild dawn). */
  flies: number;
  /** Whether the monastery cat patrols/lounges in the corridor (day / dawn / early dusk). */
  catActive: boolean;
}

/**
 * Ecological schedule driven by live Olomouc time-of-day, weather, and temperature:
 * - Night: bats gliding under the gothic vaults, moths fluttering near torches & corridor,
 *   cockroaches & mice scurrying across the flagstones.
 * - Day / Dawn: flies & tiny gnats (octomilky) hovering in warm/lit pockets, cautious mice,
 *   and the black Scriptorium cat patrolling, grooming, stretching, and napping on the stones.
 * - Dusk: gentle twilight crossover (early bat & moths waking up, cat winding down).
 */
export function faunaProfileForAtmosphere(atmo: TitleAtmosphere): FaunaProfile {
  const { dayPhase, weather, temperatureC } = atmo;
  const freezing = weather === 'snow' || (temperatureC !== null && temperatureC <= 1);
  const stormy = weather === 'storm';

  if (dayPhase === 'night') {
    return {
      bats: stormy ? 1 : weather === 'snow' ? 1 : 2,
      moths: freezing ? 0 : stormy ? 1 : 3,
      roaches: freezing ? 1 : 3,
      mice: 2,
      flies: 0,
      catActive: false,
    };
  }

  if (dayPhase === 'dusk') {
    return {
      bats: stormy || weather === 'snow' ? 0 : 1,
      moths: freezing ? 0 : 2,
      roaches: freezing ? 0 : 2,
      mice: 2,
      flies: freezing || weather === 'rain' || stormy ? 0 : 1,
      catActive: true,
    };
  }

  if (dayPhase === 'dawn') {
    return {
      bats: 0,
      moths: 0,
      roaches: freezing ? 0 : 1,
      mice: 2,
      flies: freezing || stormy ? 0 : weather === 'rain' ? 1 : 3,
      catActive: true,
    };
  }

  // Daytime (08:00 - 17:00)
  return {
    bats: 0,
    moths: 0,
    roaches: 0,
    mice: 2,
    flies: freezing ? 0 : stormy ? 1 : weather === 'rain' ? 2 : 6,
    catActive: true,
  };
}

/** Perspective scale factor for floor creatures along the receding corridor (gy in 156..232). */
export function corridorPerspectiveScale(gy: number): number {
  const t = Math.max(0, Math.min(1, (gy - 158) / (226 - 158)));
  return 0.48 + t * 0.56;
}

/**
 * Valid walkable flagstone X bounds on the 418x235 virtual grid at a given virtual Y.
 * Respects the wooden chest footprint (x: 202..263, y < 209), left colonnade pillars,
 * and right corridor wall so ground fauna stay grounded on real stone slabs.
 */
export function corridorFloorBounds(gy: number): { minX: number; maxX: number } {
  if (gy >= 211) {
    // Open foreground flagstones (left rubble x=176 all the way across to right arch base x=412)
    return { minX: 176, maxX: 412 };
  }
  if (gy >= 200) {
    // Immediately beside chest & main pillar base
    return { minX: 264, maxX: 406 };
  }
  if (gy >= 184) {
    // Mid-corridor flagstones between pillars
    const t = (gy - 184) / (200 - 184);
    return { minX: Math.round(296 - t * 30), maxX: Math.round(399 + t * 6) };
  }
  // Deeper receding corridor toward altar steps
  const t = Math.max(0, Math.min(1, (gy - 164) / (184 - 164)));
  return { minX: Math.round(334 - t * 38), maxX: Math.round(394 + t * 5) };
}

/**
 * Cubic Bezier flight path along the gothic ceiling arches matching the corridor vault
 * (from top-center foreground arch sweeping down-right toward the distant sanctuary arch).
 */
export function batVaultPoint(u: number, laneOffset = 0): { gx: number; gy: number; scale: number } {
  const t = Math.max(0, Math.min(1, u));
  const inv = 1 - t;
  // Control points measured directly along the vaulted gothic arches of title-key-art.jpg (418x235)
  const p0x = 246 + laneOffset * 12;
  const p0y = -6 + laneOffset * 4;
  const p1x = 294 + laneOffset * 8;
  const p1y = 32 + laneOffset * 10;
  const p2x = 356 + laneOffset * 6;
  const p2y = 58 + laneOffset * 9;
  const p3x = 386 + laneOffset * 3;
  const p3y = 104 + laneOffset * 5;

  const gx =
    inv * inv * inv * p0x +
    3 * inv * inv * t * p1x +
    3 * inv * t * t * p2x +
    t * t * t * p3x;
  const gy =
    inv * inv * inv * p0y +
    3 * inv * inv * t * p1y +
    3 * inv * t * t * p2y +
    t * t * t * p3y;

  // Perspective shrink as the bat travels deeper down the vaulted corridor
  const scale = 1.08 - t * 0.62;
  return { gx, gy, scale };
}

// ── Crisp Pixel-Art Bitmaps (snapped 1:1 to virtual pixel grid) ────────────────────────────────

const BAT_FRAMES: readonly (readonly string[])[] = [
  // Wings swept high
  [
    '1.......1',
    '12.....21',
    '.121.121.',
    '..11111..',
    '....1....',
  ],
  // Wings spread / gliding
  [
    '.........',
    '12..1..21',
    '122111221',
    '.12.1.21.',
    '.........',
  ],
  // Wings swept down
  [
    '.........',
    '...111...',
    '.1211121.',
    '12..1..21',
    '1.......1',
  ],
];

const MOTH_FRAMES: readonly (readonly string[])[] = [
  // Wings open
  [
    '21.12',
    '.121.',
    '.2.2.',
  ],
  // Wings folded up
  [
    '..2..',
    '.212.',
    '..1..',
  ],
];

// Facing right by default (tail on left, nose on right)
const MOUSE_FRAMES: readonly (readonly string[])[] = [
  [
    '.....2..',
    '3..1221.',
    '.3111112',
    '...1..1.',
  ],
  [
    '.....2..',
    '.3.1221.',
    '3.111112',
    '..1..1..',
  ],
];

const ROACH_FRAMES: readonly (readonly string[])[] = [
  [
    '.1213',
    '1121.',
  ],
  [
    '.121.',
    '11213',
  ],
];

// ── Internal Entity Types ──────────────────────────────────────────────────────────────────────

interface BatEntity {
  active: boolean;
  cooldown: number;
  /** 0..1 progress along the gothic vault curve */
  u: number;
  /** +1 flying deep into corridor, -1 swooping out toward foreground arch */
  dir: 1 | -1;
  speed: number;
  lane: number;
  flapPhase: number;
  flapHz: number;
  glideTimer: number;
  swayAmp: number;
}

interface MothEntity {
  active: boolean;
  cooldown: number;
  mode: 'torch' | 'corridor';
  torchIndex: number;
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  phase: number;
  wingHz: number;
  orbitR: number;
  scale: number;
}

interface RoachEntity {
  active: boolean;
  cooldown: number;
  gx: number;
  gy: number;
  tx: number;
  ty: number;
  homeX: number;
  homeY: number;
  speed: number;
  state: 'dart' | 'pause' | 'retreat';
  timer: number;
  facingLeft: boolean;
  legPhase: number;
  burstsLeft: number;
}

interface MouseEntity {
  active: boolean;
  cooldown: number;
  gx: number;
  gy: number;
  tx: number;
  ty: number;
  homeX: number;
  homeY: number;
  speed: number;
  state: 'scurry' | 'sniff' | 'flee';
  timer: number;
  facingLeft: boolean;
  stepPhase: number;
  hopsLeft: number;
}

interface FlyEntity {
  active: boolean;
  kind: 'gnat' | 'fly';
  gx: number;
  gy: number;
  anchorX: number;
  anchorY: number;
  vx: number;
  vy: number;
  phase: number;
  dartTimer: number;
  restTimer: number;
  alpha: number;
}

export type CatAnimKey =
  | 'walk'
  | 'run'
  | 'idle'
  | 'sitting'
  | 'licking1'
  | 'licking2'
  | 'stretching'
  | 'laying'
  | 'sleeping';

export type CatSpriteUrls = Record<CatAnimKey, string>;

interface CatSheetSpec {
  url: string;
  frames: number;
  fps: number;
  img: HTMLImageElement | null;
  ready: boolean;
}

type CatBehavior =
  | 'offscreen'
  | 'walk'
  | 'run'
  | 'sitting'
  | 'idle'
  | 'grooming'
  | 'stretching'
  | 'laying'
  | 'sleeping'
  | 'leaving';

interface CatEntity {
  gx: number;
  gy: number;
  tx: number;
  ty: number;
  facingLeft: boolean;
  behavior: CatBehavior;
  timer: number;
  animTime: number;
  cooldown: number;
  spotIndex: number;
  groomPhase: 0 | 1;
}

// ── Landmark Coordinates (418x235 virtual grid) ────────────────────────────────────────────────

const TORCH_TARGETS = [
  { gx: 273, gy: 64 }, // Hero wall torch
  { gx: 332, gy: 103 }, // Mid-corridor torch
  { gx: 356, gy: 118 }, // Distant corridor torch
] as const;

/** Hiding cracks & cover spots for roaches and mice (aligned with chest, rubble, pillars & flagstones). */
const FLOOR_HIDES = [
  { gx: 185, gy: 217 }, // Left foreground rubble (yellow X #1)
  { gx: 224, gy: 209 }, // Under chest shadow left
  { gx: 256, gy: 209 }, // Under chest corner / near yellow X #2
  { gx: 278, gy: 201 }, // Main left pillar base
  { gx: 297, gy: 184 }, // Mid-corridor left pillar (yellow X #3)
  { gx: 393, gy: 177 }, // Mid-far right corridor wall (yellow X #4)
  { gx: 403, gy: 210 }, // Foreground right wall base (yellow X #5)
] as const;

/** Favorite corridor lounging & patrol spots for the Scriptorium cat. */
const CAT_SPOTS = [
  { gx: 276, gy: 214 }, // Warm torch-lit flagstones right beside chest & pillar
  { gx: 322, gy: 220 }, // Center foreground flagstones
  { gx: 344, gy: 196 }, // Mid-corridor stone slab catching window/torch light
  { gx: 380, gy: 215 }, // Right foreground flagstones
  { gx: 196, gy: 221 }, // Left foreground rubble beside wooden chest
] as const;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Light warmth (0..1) from wall torches at a virtual pixel coordinate. */
function torchWarmthAt(gx: number, gy: number): number {
  let w = 0;
  const d0 = Math.hypot(gx - 273, gy - 72);
  w = Math.max(w, clamp(1 - d0 / 120, 0, 1) * 0.95);
  // Warm floor bounce near chest & foreground flagstones
  const db = Math.hypot((gx - 295) * 0.7, gy - 208);
  w = Math.max(w, clamp(1 - db / 95, 0, 1) * 0.75);
  const d1 = Math.hypot(gx - 332, gy - 106);
  w = Math.max(w, clamp(1 - d1 / 52, 0, 1) * 0.7);
  return w;
}

function drawBitmap(
  ctx: CanvasRenderingContext2D,
  bitmap: readonly string[],
  palette: Record<string, string>,
  drawX: number,
  drawY: number,
  cellW: number,
  cellH: number,
  centerGx: number,
  centerGy: number,
  scale: number,
  flipX: boolean,
  alpha: number
): void {
  if (alpha <= 0.02) return;
  const rows = bitmap.length;
  const cols = bitmap[0].length;
  const pw = Math.max(1, Math.round(cellW * scale));
  const ph = Math.max(1, Math.round(cellH * scale));
  const ox = Math.round(drawX + centerGx * cellW - (cols * pw) * 0.5);
  const oy = Math.round(drawY + centerGy * cellH - (rows * ph) * 0.5);

  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let r = 0; r < rows; r++) {
    const line = bitmap[r];
    for (let c = 0; c < cols; c++) {
      const ch = line[flipX ? cols - 1 - c : c];
      if (ch === '.') continue;
      const fill = palette[ch];
      if (!fill) continue;
      ctx.fillStyle = fill;
      ctx.fillRect(ox + c * pw, oy + r * ph, pw, ph);
    }
  }
  ctx.restore();
}

export class TitleFaunaSystem {
  private bats: BatEntity[];
  private moths: MothEntity[];
  private roaches: RoachEntity[];
  private mice: MouseEntity[];
  private flies: FlyEntity[];
  private cat: CatEntity;
  private catSheets: Record<CatAnimKey, CatSheetSpec>;
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchCtx: CanvasRenderingContext2D | null = null;
  private lastDayPhase: TitleAtmosphere['dayPhase'] | null = null;
  private disposed = false;

  constructor(initialAtmo: TitleAtmosphere, catSprites?: Partial<CatSpriteUrls>) {
    const prof = faunaProfileForAtmosphere(initialAtmo);
    this.lastDayPhase = initialAtmo.dayPhase;

    // 1) Bats: first bat arrives quickly at night/dusk so the corridor immediately feels alive
    this.bats = Array.from({ length: 2 }, (_, idx) => ({
      active: false,
      cooldown: idx === 0 ? rand(1.4, 2.8) : rand(8.5, 14.5),
      u: 0,
      dir: 1,
      speed: 0.24,
      lane: 0,
      flapPhase: Math.random() * Math.PI * 2,
      flapHz: 11.5,
      glideTimer: 0,
      swayAmp: 2.2,
    }));

    // 2) Moths: pre-seed one fluttering near the hero torch when opening at night/dusk
    this.moths = Array.from({ length: 3 }, (_, idx) => {
      const prewarm = idx === 0 && prof.moths > 0;
      const m: MothEntity = {
        active: prewarm,
        cooldown: idx === 0 ? 1.2 : rand(2.5, 7.5),
        mode: idx === 0 ? 'torch' : 'corridor',
        torchIndex: 0,
        gx: 274 + rand(-10, 12),
        gy: 62 + rand(-8, 10),
        vx: rand(-6, 6),
        vy: rand(-4, 4),
        age: 0,
        maxAge: rand(8, 15),
        phase: Math.random() * Math.PI * 2,
        wingHz: rand(14, 19),
        orbitR: rand(7, 16),
        scale: 0.85,
      };
      return m;
    });

    // 3) Cockroaches
    this.roaches = Array.from({ length: 3 }, (_, idx) => ({
      active: false,
      cooldown: idx === 0 ? rand(0.8, 2.2) : rand(3.5, 8.5),
      gx: 256,
      gy: 209,
      tx: 270,
      ty: 212,
      homeX: 256,
      homeY: 209,
      speed: 28,
      state: 'dart',
      timer: 0,
      facingLeft: false,
      legPhase: 0,
      burstsLeft: 2,
    }));

    // 4) Mice
    this.mice = Array.from({ length: 2 }, (_, idx) => ({
      active: false,
      cooldown: idx === 0 ? rand(1.8, 3.6) : rand(7.5, 14.0),
      gx: 185,
      gy: 217,
      tx: 230,
      ty: 219,
      homeX: 185,
      homeY: 217,
      speed: 30,
      state: 'scurry',
      timer: 0,
      facingLeft: false,
      stepPhase: 0,
      hopsLeft: 2,
    }));

    // 5) Daytime flies & fruit-flies (octomilky)
    this.flies = Array.from({ length: 6 }, (_, idx) => {
      const isFly = idx < 2;
      const anchorX = isFly ? rand(280, 376) : rand(250, 345);
      const anchorY = isFly ? rand(166, 212) : rand(174, 214);
      return {
        active: idx < prof.flies,
        kind: isFly ? 'fly' : 'gnat',
        gx: anchorX + rand(-10, 10),
        gy: anchorY + rand(-8, 8),
        anchorX,
        anchorY,
        vx: rand(-5, 5),
        vy: rand(-4, 4),
        phase: Math.random() * Math.PI * 2,
        dartTimer: rand(0.4, 1.8),
        restTimer: 0,
        alpha: idx < prof.flies ? 1 : 0,
      };
    });

    // 6) Scriptorium monastery cat (active in day / dawn / early dusk)
    const startSpot = CAT_SPOTS[0];
    this.cat = {
      gx: prof.catActive ? startSpot.gx : 426,
      gy: prof.catActive ? startSpot.gy : 216,
      tx: startSpot.gx,
      ty: startSpot.gy,
      facingLeft: false,
      behavior: prof.catActive ? 'sitting' : 'offscreen',
      timer: prof.catActive ? rand(2.2, 4.5) : rand(1.5, 3.0),
      animTime: 0,
      cooldown: rand(0.9, 1.8),
      spotIndex: 0,
      groomPhase: 0,
    };

    // Load the 9 authentic 50x50 cat pixel-art sheets from Scriptorium
    this.catSheets = {
      walk: this.loadSheet(catSprites?.walk ?? '', 8, 10),
      run: this.loadSheet(catSprites?.run ?? '', 8, 14),
      idle: this.loadSheet(catSprites?.idle ?? '', 10, 8),
      sitting: this.loadSheet(catSprites?.sitting ?? '', 1, 1),
      licking1: this.loadSheet(catSprites?.licking1 ?? '', 5, 6),
      licking2: this.loadSheet(catSprites?.licking2 ?? '', 5, 6),
      stretching: this.loadSheet(catSprites?.stretching ?? '', 13, 8),
      laying: this.loadSheet(catSprites?.laying ?? '', 8, 6),
      sleeping: this.loadSheet(catSprites?.sleeping ?? '', 1, 1),
    };

    if (typeof document !== 'undefined') {
      this.scratchCanvas = document.createElement('canvas');
      this.scratchCanvas.width = 50;
      this.scratchCanvas.height = 50;
      this.scratchCtx = this.scratchCanvas.getContext('2d');
    }
  }

  private loadSheet(url: string, frames: number, fps: number): CatSheetSpec {
    const spec: CatSheetSpec = { url, frames, fps, img: null, ready: false };
    if (!url || typeof Image === 'undefined') return spec;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!this.disposed) spec.ready = true;
    };
    img.src = url;
    spec.img = img;
    if (img.complete && img.naturalWidth > 0) spec.ready = true;
    return spec;
  }

  public dispose(): void {
    this.disposed = true;
  }

  public update(dt: number, elapsed: number, atmo: TitleAtmosphere): void {
    if (dt <= 0) return;
    const prof = faunaProfileForAtmosphere(atmo);

    // When the player clicks the weather/time preview button and switches day <-> night,
    // gently wake the newly appropriate fauna soon so the change feels alive right away!
    if (this.lastDayPhase !== atmo.dayPhase) {
      this.lastDayPhase = atmo.dayPhase;
      if (prof.bats > 0 && !this.bats[0].active) {
        this.bats[0].cooldown = Math.min(this.bats[0].cooldown, rand(0.7, 1.6));
      }
      if (prof.moths > 0 && !this.moths[0].active) {
        this.moths[0].cooldown = Math.min(this.moths[0].cooldown, rand(0.4, 1.1));
      }
      if (prof.roaches > 0 && !this.roaches[0].active) {
        this.roaches[0].cooldown = Math.min(this.roaches[0].cooldown, rand(0.5, 1.4));
      }
      if (prof.catActive && this.cat.behavior === 'offscreen') {
        this.cat.cooldown = Math.min(this.cat.cooldown, rand(0.4, 1.0));
      }
    }

    this.updateBats(dt, prof.bats);
    this.updateMoths(dt, elapsed, prof.moths);
    this.updateRoaches(dt, prof.roaches);
    this.updateMice(dt, prof.mice);
    this.updateFlies(dt, elapsed, prof.flies);
    this.updateCat(dt, prof.catActive);
  }

  // ── BATS (Nocturnal Vault Flyers) ────────────────────────────────────────────────────────────

  private updateBats(dt: number, maxActive: number): void {
    for (let i = 0; i < this.bats.length; i++) {
      const b = this.bats[i];
      if (!b.active) {
        if (i >= maxActive) continue;
        b.cooldown -= dt;
        if (b.cooldown <= 0) {
          b.active = true;
          b.dir = Math.random() < 0.62 ? 1 : -1;
          b.u = b.dir === 1 ? 0 : 1;
          b.speed = rand(0.21, 0.31);
          b.lane = rand(-0.9, 0.9);
          b.flapHz = rand(10.5, 13.5);
          b.flapPhase = Math.random() * Math.PI * 2;
          b.glideTimer = rand(0.4, 1.1);
          b.swayAmp = rand(1.8, 3.2);
        }
        continue;
      }

      b.u += b.dir * b.speed * dt;
      b.glideTimer -= dt;
      if (b.glideTimer < -0.22) {
        b.glideTimer = rand(0.45, 1.15);
      }
      if (b.glideTimer > 0) {
        b.flapPhase += dt * b.flapHz * Math.PI * 2;
      }

      if ((b.dir === 1 && b.u >= 1.04) || (b.dir === -1 && b.u <= -0.04)) {
        b.active = false;
        b.cooldown = i === 0 ? rand(6.5, 13.5) : rand(11.0, 21.0);
      }
    }
  }

  // ── MOTHS (Noční můry: Corridor & Torch Flutterers) ──────────────────────────────────────────

  private updateMoths(dt: number, elapsed: number, maxActive: number): void {
    for (let i = 0; i < this.moths.length; i++) {
      const m = this.moths[i];
      if (!m.active) {
        if (i >= maxActive) continue;
        m.cooldown -= dt;
        if (m.cooldown <= 0) {
          m.active = true;
          m.age = 0;
          m.phase = Math.random() * Math.PI * 2;
          m.wingHz = rand(13.5, 19.5);

          // Mix of corridor drifters (passing down the arched hall) and torch orbiters
          if (i === 0 || Math.random() < 0.48) {
            m.mode = 'torch';
            m.torchIndex = Math.random() < 0.72 ? 0 : 1;
            const tgt = TORCH_TARGETS[m.torchIndex];
            m.orbitR = m.torchIndex === 0 ? rand(8, 17) : rand(5, 10);
            m.scale = m.torchIndex === 0 ? rand(0.75, 0.95) : rand(0.55, 0.72);
            const fromLeft = Math.random() < 0.5;
            m.gx = tgt.gx + (fromLeft ? -28 : 28);
            m.gy = tgt.gy + rand(-18, 18);
            m.vx = fromLeft ? 10 : -10;
            m.vy = rand(-4, 4);
            m.maxAge = rand(7.5, 15.0);
          } else {
            m.mode = 'corridor';
            m.torchIndex = 0;
            const fromDeep = Math.random() < 0.45;
            m.gx = fromDeep ? rand(355, 386) : rand(238, 266);
            m.gy = fromDeep ? rand(108, 144) : rand(82, 165);
            m.vx = fromDeep ? rand(-16, -9) : rand(11, 18);
            m.vy = rand(-5, 5);
            m.scale = fromDeep ? 0.62 : 0.88;
            m.maxAge = rand(6.5, 12.5);
          }
        }
        continue;
      }

      m.age += dt;
      // Gently accelerate exit when daylight arrives
      if (i >= maxActive && m.maxAge - m.age > 1.8) {
        m.maxAge = m.age + 1.8;
      }

      if (m.mode === 'torch') {
        const tgt = TORCH_TARGETS[m.torchIndex];
        const angle = elapsed * 2.2 + m.phase;
        const desiredX = tgt.gx + Math.cos(angle) * m.orbitR + Math.sin(elapsed * 5.1 + m.phase) * 3.5;
        const desiredY = tgt.gy + Math.sin(angle * 1.4) * (m.orbitR * 0.65) + Math.cos(elapsed * 4.3 + m.phase) * 2.5;
        // Drift away on final 1.8s of life
        if (m.maxAge - m.age < 1.8) {
          m.vx += (m.gx > tgt.gx ? 14 : -14) * dt;
          m.vy -= 9 * dt;
        } else {
          m.vx += (desiredX - m.gx) * 3.2 * dt;
          m.vy += (desiredY - m.gy) * 3.2 * dt;
        }
        m.vx *= Math.pow(0.28, dt);
        m.vy *= Math.pow(0.28, dt);
      } else {
        // Organic fluttering corridor flight
        m.vy += (Math.sin(elapsed * 4.6 + m.phase) * 18 - m.vy * 1.6) * dt;
        m.vx += Math.cos(elapsed * 2.9 + m.phase * 1.3) * 8 * dt;
        m.scale = clamp(0.96 - ((m.gx - 250) / 145) * 0.42, 0.48, 0.96);
      }

      m.gx += m.vx * dt;
      m.gy += m.vy * dt;

      if (m.age >= m.maxAge || m.gx < 180 || m.gx > 416 || m.gy < 12 || m.gy > 224) {
        m.active = false;
        m.cooldown = rand(4.5, 11.5);
      }
    }
  }

  // ── COCKROACHES (Švábi on Flagstones & Under Chest) ──────────────────────────────────────────

  private updateRoaches(dt: number, maxActive: number): void {
    for (let i = 0; i < this.roaches.length; i++) {
      const r = this.roaches[i];
      if (!r.active) {
        if (i >= maxActive) continue;
        r.cooldown -= dt;
        if (r.cooldown <= 0) {
          const home = pick(FLOOR_HIDES);
          r.active = true;
          r.homeX = home.gx;
          r.homeY = home.gy;
          r.gx = home.gx;
          r.gy = home.gy;
          r.burstsLeft = 2 + Math.floor(Math.random() * 3);
          this.pickRoachTarget(r);
        }
        continue;
      }

      if (i >= maxActive && r.state !== 'retreat') {
        r.state = 'retreat';
        r.tx = r.homeX;
        r.ty = r.homeY;
        r.speed = rand(36, 48);
      }

      if (r.state === 'pause') {
        r.timer -= dt;
        r.legPhase += dt * 4.5;
        if (r.timer <= 0) {
          if (r.burstsLeft > 0) {
            r.burstsLeft--;
            this.pickRoachTarget(r);
          } else {
            r.state = 'retreat';
            r.tx = r.homeX;
            r.ty = r.homeY;
            r.speed = rand(32, 46);
          }
        }
        continue;
      }

      const dx = r.tx - r.gx;
      const dy = r.ty - r.gy;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.4) r.facingLeft = dx < 0;

      if (dist <= 1.2) {
        r.gx = r.tx;
        r.gy = r.ty;
        if (r.state === 'retreat') {
          r.active = false;
          r.cooldown = rand(4.5, 12.0);
        } else {
          r.state = 'pause';
          r.timer = rand(0.45, 1.65);
        }
      } else {
        const step = Math.min(dist, r.speed * dt);
        r.gx += (dx / dist) * step;
        r.gy += (dy / dist) * step;
        r.legPhase += dt * 22;
      }
    }
  }

  private pickRoachTarget(r: RoachEntity): void {
    const ty = clamp(r.gy + rand(-14, 14), 174, 226);
    const bounds = corridorFloorBounds(ty);
    const tx = clamp(r.gx + rand(-42, 42), bounds.minX, bounds.maxX);
    r.tx = tx;
    r.ty = ty;
    r.speed = rand(24, 38) * corridorPerspectiveScale(ty);
    r.state = 'dart';
  }

  // ── MICE (Myši scurrying across stones day & night) ──────────────────────────────────────────

  private updateMice(dt: number, maxActive: number): void {
    const catNear = this.cat.behavior !== 'offscreen';
    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (!m.active) {
        if (i >= maxActive) continue;
        m.cooldown -= dt;
        if (m.cooldown <= 0) {
          const home = pick(FLOOR_HIDES);
          m.active = true;
          m.homeX = home.gx;
          m.homeY = home.gy;
          m.gx = home.gx;
          m.gy = home.gy;
          m.hopsLeft = 1 + Math.floor(Math.random() * 3);
          this.pickMouseTarget(m);
        }
        continue;
      }

      // Startle mouse if the monastery cat gets too close!
      if (catNear && m.state !== 'flee') {
        const dCat = Math.hypot(m.gx - this.cat.gx, m.gy - this.cat.gy);
        if (dCat < 42) {
          m.state = 'flee';
          m.tx = m.homeX;
          m.ty = m.homeY;
          m.speed = rand(46, 62) * corridorPerspectiveScale(m.gy);
        }
      }

      if (m.state === 'sniff') {
        m.timer -= dt;
        m.stepPhase += dt * 3;
        if (m.timer <= 0) {
          if (m.hopsLeft > 0) {
            m.hopsLeft--;
            this.pickMouseTarget(m);
          } else {
            m.state = 'flee';
            // Either dart back to starting cover or to another nearby hideout
            const dest = Math.random() < 0.55 ? { gx: m.homeX, gy: m.homeY } : pick(FLOOR_HIDES);
            m.tx = dest.gx;
            m.ty = dest.gy;
            m.speed = rand(34, 48) * corridorPerspectiveScale(dest.gy);
          }
        }
        continue;
      }

      const dx = m.tx - m.gx;
      const dy = m.ty - m.gy;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) m.facingLeft = dx < 0;

      if (dist <= 1.5) {
        m.gx = m.tx;
        m.gy = m.ty;
        if (m.state === 'flee') {
          m.active = false;
          m.cooldown = rand(6.0, 15.0);
        } else {
          m.state = 'sniff';
          m.timer = rand(0.45, 1.5);
        }
      } else {
        const step = Math.min(dist, m.speed * dt);
        m.gx += (dx / dist) * step;
        m.gy += (dy / dist) * step;
        m.stepPhase += dt * (m.state === 'flee' ? 24 : 15);
      }
    }
  }

  private pickMouseTarget(m: MouseEntity): void {
    const ty = clamp(m.gy + rand(-18, 18), 174, 224);
    const bounds = corridorFloorBounds(ty);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const tx = clamp(m.gx + dir * rand(26, 68), bounds.minX + 2, bounds.maxX - 2);
    m.tx = tx;
    m.ty = ty;
    m.speed = rand(26, 40) * corridorPerspectiveScale(ty);
    m.state = 'scurry';
  }

  // ── FLIES & FRUIT FLIES (Mouchy / Octomilky in Daytime) ──────────────────────────────────────

  private updateFlies(dt: number, elapsed: number, targetCount: number): void {
    for (let i = 0; i < this.flies.length; i++) {
      const f = this.flies[i];
      const shouldBeActive = i < targetCount;
      const targetAlpha = shouldBeActive ? 1 : 0;
      f.alpha += (targetAlpha - f.alpha) * Math.min(1, dt * 1.8);
      f.active = f.alpha > 0.03;
      if (!f.active) continue;

      if (f.restTimer > 0) {
        f.restTimer -= dt;
        continue;
      }

      f.dartTimer -= dt;
      if (f.dartTimer <= 0) {
        if (f.kind === 'fly') {
          // Occasional brief landing on floor/chest
          if (Math.random() < 0.22 && f.gy > 195) {
            f.restTimer = rand(0.6, 1.6);
            f.vx = 0;
            f.vy = 0;
            f.dartTimer = rand(0.8, 1.8);
            continue;
          }
          f.vx = rand(-34, 34);
          f.vy = rand(-22, 22);
          f.dartTimer = rand(0.22, 0.75);
        } else {
          // Tiny fruit-fly (octomilka) jittering gently in a loose pocket
          f.vx = rand(-14, 14);
          f.vy = rand(-11, 11);
          f.dartTimer = rand(0.18, 0.55);
        }
      }

      const pull = f.kind === 'fly' ? 1.1 : 1.9;
      f.vx += (f.anchorX - f.gx) * pull * dt;
      f.vy += (f.anchorY - f.gy) * pull * dt;
      f.vx += Math.sin(elapsed * 9.5 + f.phase) * (f.kind === 'fly' ? 10 : 6) * dt;
      f.vy += Math.cos(elapsed * 11.2 + f.phase) * (f.kind === 'fly' ? 8 : 5) * dt;
      f.vx *= Math.pow(0.22, dt);
      f.vy *= Math.pow(0.22, dt);

      f.gx = clamp(f.gx + f.vx * dt, 212, 404);
      f.gy = clamp(f.gy + f.vy * dt, 138, 224);
    }
  }

  // ── MONASTERY CAT (Scriptorium Pixel Sprites, Daytime Patrol & Lounging) ─────────────────────

  private updateCat(dt: number, catActive: boolean): void {
    const c = this.cat;
    c.animTime += dt;

    if (!catActive) {
      if (c.behavior === 'offscreen') return;
      if (c.behavior !== 'leaving') {
        c.behavior = 'leaving';
        c.tx = 434;
        c.ty = 216;
        c.animTime = 0;
      }
      this.stepCatToward(dt, 21);
      if (Math.hypot(c.tx - c.gx, c.ty - c.gy) < 2) {
        c.behavior = 'offscreen';
        c.cooldown = rand(1.5, 3.0);
      }
      return;
    }

    if (c.behavior === 'offscreen') {
      c.cooldown -= dt;
      if (c.cooldown <= 0) {
        // Stroll in from the right arch foreground onto the flagstones
        c.gx = 424;
        c.gy = 216;
        c.spotIndex = Math.floor(Math.random() * 3);
        const spot = CAT_SPOTS[c.spotIndex];
        c.tx = spot.gx;
        c.ty = spot.gy;
        c.facingLeft = c.tx < c.gx;
        c.behavior = 'walk';
        c.animTime = 0;
      }
      return;
    }

    if (c.behavior === 'leaving') {
      // Atmosphere switched back to daytime while she was leaving -> turn back to a spot!
      this.sendCatToNewSpot();
      return;
    }

    if (c.behavior === 'walk' || c.behavior === 'run') {
      const speed = (c.behavior === 'run' ? 40 : 18) * corridorPerspectiveScale(c.gy);
      const arrived = this.stepCatToward(dt, speed);
      if (arrived) {
        const roll = Math.random();
        c.animTime = 0;
        if (roll < 0.28) {
          c.behavior = 'sitting';
          c.timer = rand(3.2, 6.8);
        } else if (roll < 0.52) {
          c.behavior = 'idle';
          c.timer = rand(2.8, 5.5);
        } else if (roll < 0.74) {
          c.behavior = 'grooming';
          c.groomPhase = 0;
          c.timer = rand(3.0, 5.2);
        } else if (roll < 0.88) {
          c.behavior = 'stretching';
          c.timer = 13 / 8; // 13 frames @ 8fps
        } else {
          c.behavior = 'laying';
          c.timer = 8 / 6; // 8 frames @ 6fps -> transitions to sleeping
        }
      }
      return;
    }

    // Playful brief pounce/trot if a mouse scurries very close while cat is awake!
    if (c.behavior === 'sitting' || c.behavior === 'idle') {
      for (const m of this.mice) {
        if (!m.active) continue;
        const d = Math.hypot(m.gx - c.gx, m.gy - c.gy);
        if (d < 56 && d > 16 && Math.random() < dt * 0.45) {
          c.facingLeft = m.gx < c.gx;
          c.tx = clamp(m.gx, corridorFloorBounds(m.gy).minX + 10, corridorFloorBounds(m.gy).maxX - 10);
          c.ty = clamp(m.gy, 192, 222);
          c.behavior = 'run';
          c.animTime = 0;
          return;
        }
      }
    }

    c.timer -= dt;
    if (c.timer > 0) {
      if (c.behavior === 'grooming' && c.animTime > (5 / 6) * 2) {
        c.groomPhase = c.groomPhase === 0 ? 1 : 0;
        c.animTime = 0;
      }
      return;
    }

    // State transition when stationary behavior finishes
    c.animTime = 0;
    if (c.behavior === 'laying') {
      c.behavior = 'sleeping';
      c.timer = rand(6.0, 12.0);
    } else if (c.behavior === 'sleeping') {
      c.behavior = 'stretching';
      c.timer = 13 / 8;
    } else if (c.behavior === 'stretching') {
      this.sendCatToNewSpot();
    } else {
      const nextRoll = Math.random();
      if (nextRoll < 0.56) {
        this.sendCatToNewSpot();
      } else if (nextRoll < 0.76) {
        c.behavior = 'grooming';
        c.groomPhase = 0;
        c.timer = rand(2.8, 4.8);
      } else if (nextRoll < 0.9) {
        c.behavior = 'idle';
        c.facingLeft = !c.facingLeft;
        c.timer = rand(2.5, 4.5);
      } else {
        c.behavior = 'laying';
        c.timer = 8 / 6;
      }
    }
  }

  private sendCatToNewSpot(): void {
    const c = this.cat;
    // Occasionally stroll off the right edge for a quiet pause before returning
    if (Math.random() < 0.16) {
      c.tx = 432;
      c.ty = 216;
      c.behavior = 'leaving';
      c.animTime = 0;
      return;
    }
    let nextIdx = Math.floor(Math.random() * CAT_SPOTS.length);
    if (nextIdx === c.spotIndex) nextIdx = (nextIdx + 1) % CAT_SPOTS.length;
    c.spotIndex = nextIdx;
    const spot = CAT_SPOTS[nextIdx];
    c.tx = spot.gx + rand(-8, 8);
    c.ty = spot.gy + rand(-3, 3);
    c.facingLeft = c.tx < c.gx;
    c.behavior = 'walk';
    c.animTime = 0;
  }

  private stepCatToward(dt: number, speed: number): boolean {
    const c = this.cat;
    const dx = c.tx - c.gx;
    const dy = c.ty - c.gy;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.5) c.facingLeft = dx < 0;
    if (dist <= 1.2) {
      c.gx = c.tx;
      c.gy = c.ty;
      return true;
    }
    const step = Math.min(dist, speed * dt);
    c.gx += (dx / dist) * step;
    c.gy += (dy / dist) * step;
    return false;
  }

  // ── RENDERING (Pixel-Snapped on the 418x235 Virtual Grid) ────────────────────────────────────

  public draw(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    drawW: number,
    drawH: number,
    elapsed: number,
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const cellW = drawW / FAUNA_VIRT_W;
    const cellH = drawH / FAUNA_VIRT_H;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1) Ground fauna sorted back-to-front by virtual Y (depth order on the receding flagstones)
    const groundItems: Array<{ gy: number; render: () => void }> = [];

    for (const r of this.roaches) {
      if (!r.active) continue;
      groundItems.push({
        gy: r.gy,
        render: () => this.drawRoach(ctx, drawX, drawY, cellW, cellH, r, torchFlicker),
      });
    }

    for (const m of this.mice) {
      if (!m.active) continue;
      groundItems.push({
        gy: m.gy,
        render: () => this.drawMouse(ctx, drawX, drawY, cellW, cellH, m, atmo, torchFlicker),
      });
    }

    if (this.cat.behavior !== 'offscreen') {
      groundItems.push({
        gy: this.cat.gy,
        render: () => this.drawCat(ctx, drawX, drawY, cellW, cellH, elapsed, atmo, torchFlicker),
      });
    }

    groundItems.sort((a, b) => a.gy - b.gy);
    for (const item of groundItems) {
      item.render();
    }

    // 2) Vaulted ceiling bats (nocturnal swoops along the gothic arches)
    for (const b of this.bats) {
      if (!b.active) continue;
      this.drawBat(ctx, drawX, drawY, cellW, cellH, b, atmo, torchFlicker);
    }

    // 3) Moths (noční můry fluttering near torches & down corridor)
    for (const m of this.moths) {
      if (!m.active) continue;
      this.drawMoth(ctx, drawX, drawY, cellW, cellH, m, elapsed, torchFlicker);
    }

    // 4) Daytime flies & tiny fruit-flies (mouchy / octomilky)
    for (const f of this.flies) {
      if (!f.active) continue;
      this.drawFly(ctx, drawX, drawY, cellW, cellH, f, elapsed);
    }

    ctx.restore();
  }

  private drawBat(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    b: BatEntity,
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const pt = batVaultPoint(b.u, b.lane);
    const wingWave = Math.sin(b.flapPhase);
    const frameIdx = b.glideTimer <= 0 ? 1 : wingWave > 0.35 ? 0 : wingWave < -0.35 ? 2 : 1;
    // Authentic bat dip on upstroke / lift on downstroke
    const bobY = (b.glideTimer <= 0 ? 0 : -wingWave * 1.1) + Math.sin(b.u * Math.PI * 3) * b.swayAmp;
    const gx = pt.gx;
    const gy = pt.gy + bobY;

    // Smooth entry/exit fade right at the vault edges
    const edgeFade = clamp(Math.min(b.u * 7.5, (1 - b.u) * 7.5), 0, 1);
    const warm = torchWarmthAt(gx, gy) * (0.82 + torchFlicker * 0.3);
    const moonLit = atmo.dayPhase === 'night' && atmo.weather === 'clear' && atmo.moonIllumination > 0.35;
    const bodyCol = warm > 0.4 ? '#221712' : '#121017';
    const wingCol = warm > 0.4 ? '#563925' : moonLit ? '#3a4256' : '#2e2734';

    drawBitmap(
      ctx,
      BAT_FRAMES[frameIdx],
      { '1': bodyCol, '2': wingCol },
      drawX,
      drawY,
      cellW,
      cellH,
      gx,
      gy,
      pt.scale,
      b.dir === -1,
      edgeFade * 0.92
    );
  }

  private drawMoth(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    m: MothEntity,
    elapsed: number,
    torchFlicker: number
  ): void {
    const fadeIn = clamp(m.age / 0.8, 0, 1);
    const fadeOut = clamp((m.maxAge - m.age) / 1.1, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut) * 0.88;
    if (alpha <= 0.04) return;

    const warm = torchWarmthAt(m.gx, m.gy) * (0.85 + torchFlicker * 0.25);
    const frameIdx = Math.sin(elapsed * m.wingHz * Math.PI * 2 + m.phase) > 0 ? 0 : 1;
    const bodyCol = warm > 0.45 ? '#caa368' : '#7b6d5a';
    const wingCol = warm > 0.45 ? '#f2d9a2' : '#afa088';

    drawBitmap(
      ctx,
      MOTH_FRAMES[frameIdx],
      { '1': bodyCol, '2': wingCol },
      drawX,
      drawY,
      cellW,
      cellH,
      m.gx,
      m.gy,
      m.scale * 0.72,
      m.vx < 0,
      alpha
    );
  }

  private drawRoach(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    r: RoachEntity,
    torchFlicker: number
  ): void {
    const scale = corridorPerspectiveScale(r.gy) * 0.72;
    const pw = Math.max(1, Math.round(cellW * scale));
    const ph = Math.max(1, Math.round(cellH * scale));
    const cx = Math.round(drawX + r.gx * cellW);
    const cy = Math.round(drawY + r.gy * cellH);

    // Subtle 1px contact shadow beneath the roach
    ctx.fillStyle = 'rgba(6, 5, 4, 0.52)';
    ctx.fillRect(cx - pw * 2, cy + Math.round(ph * 0.5), pw * 4, ph);

    const warm = torchWarmthAt(r.gx, r.gy) * (0.85 + torchFlicker * 0.25);
    const frameIdx = Math.floor(r.legPhase) & 1;
    const palette = {
      '1': '#1e100a',
      '2': warm > 0.3 ? '#59331c' : '#3a2214',
      '3': '#321c10',
    };

    drawBitmap(
      ctx,
      ROACH_FRAMES[frameIdx],
      palette,
      drawX,
      drawY,
      cellW,
      cellH,
      r.gx,
      r.gy,
      scale,
      r.facingLeft,
      0.92
    );
  }

  private drawMouse(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    m: MouseEntity,
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const scale = corridorPerspectiveScale(m.gy) * 0.85;
    const pw = Math.max(1, Math.round(cellW * scale));
    const ph = Math.max(1, Math.round(cellH * scale));
    const cx = Math.round(drawX + m.gx * cellW);
    const cy = Math.round(drawY + m.gy * cellH);

    // Crisp contact shadow on the stone slab
    ctx.fillStyle = 'rgba(6, 5, 4, 0.52)';
    ctx.fillRect(cx - pw * 3, cy + ph, pw * 6, ph);

    const warm = torchWarmthAt(m.gx, m.gy) * (0.85 + torchFlicker * 0.25);
    const isNight = atmo.dayPhase === 'night';
    const frameIdx = m.state === 'sniff' ? 0 : Math.floor(m.stepPhase) & 1;
    const sniffBob = m.state === 'sniff' && (Math.floor(m.stepPhase) & 1) ? -0.35 : 0;

    const palette = {
      '1': isNight ? '#3d332d' : '#554940',
      '2': warm > 0.35 ? '#967c60' : isNight ? '#63564c' : '#85776b',
      '3': warm > 0.35 ? '#7c624e' : '#5a4e46',
    };

    drawBitmap(
      ctx,
      MOUSE_FRAMES[frameIdx],
      palette,
      drawX,
      drawY,
      cellW,
      cellH,
      m.gx,
      m.gy + sniffBob,
      scale,
      m.facingLeft,
      0.95
    );
  }

  private drawFly(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    f: FlyEntity,
    elapsed: number
  ): void {
    const px = Math.round(drawX + f.gx * cellW);
    const py = Math.round(drawY + f.gy * cellH);
    const pw = Math.max(1, Math.round(cellW * 0.72));
    const ph = Math.max(1, Math.round(cellH * 0.72));
    const wingUp = Math.sin(elapsed * 58 + f.phase) > 0;

    if (f.kind === 'gnat') {
      // Tiny octomilka: 1 virtual pixel speck + delicate light-catching glint
      ctx.fillStyle = `rgba(38, 30, 24, ${(f.alpha * 0.78).toFixed(3)})`;
      ctx.fillRect(px, py, pw, ph);
      if (wingUp) {
        ctx.fillStyle = `rgba(218, 206, 182, ${(f.alpha * 0.34).toFixed(3)})`;
        ctx.fillRect(px, py - ph, pw, ph);
      }
      return;
    }

    // House fly: 2x1 tiny dark body + rapid translucent wing flicker
    ctx.fillStyle = `rgba(26, 22, 18, ${(f.alpha * 0.9).toFixed(3)})`;
    ctx.fillRect(px, py, pw * 2, ph);
    if (f.restTimer <= 0) {
      ctx.fillStyle = `rgba(210, 204, 192, ${(f.alpha * (wingUp ? 0.45 : 0.2)).toFixed(3)})`;
      ctx.fillRect(px + (wingUp ? 0 : pw), py - ph, pw, ph);
    }
  }

  private drawCat(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    elapsed: number,
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const c = this.cat;
    const animKey: CatAnimKey =
      c.behavior === 'walk' || c.behavior === 'leaving'
        ? 'walk'
        : c.behavior === 'run'
          ? 'run'
          : c.behavior === 'grooming'
            ? c.groomPhase === 0
              ? 'licking1'
              : 'licking2'
            : c.behavior === 'stretching'
              ? 'stretching'
              : c.behavior === 'laying'
                ? 'laying'
                : c.behavior === 'sleeping'
                  ? 'sleeping'
                  : c.behavior === 'idle'
                    ? 'idle'
                    : 'sitting';

    const sheet = this.catSheets[animKey];
    if (!sheet || !sheet.ready || !sheet.img) return;

    const isOnce = animKey === 'stretching' || animKey === 'laying';
    const rawFrame = Math.floor(c.animTime * sheet.fps);
    const frame = isOnce ? Math.min(sheet.frames - 1, rawFrame) : rawFrame % sheet.frames;

    // 1:1 native pixel scale on the 418x235 virtual grid at foreground flagstones, tapering smoothly with corridor depth!
    const scale = corridorPerspectiveScale(c.gy) * 1.12;
    const dstW = Math.round(50 * cellW * scale);
    const dstH = Math.round(50 * cellH * scale);
    // In every 50x50 Scriptorium Cat-2 frame, the cat's paws rest exactly on row y = 31 and center at x = 24
    const footX = Math.round(drawX + c.gx * cellW);
    const footY = Math.round(drawY + c.gy * cellH);

    // Gentle breathing micro-bob for single-frame sitting/sleeping poses
    const breatheY =
      animKey === 'sitting' || animKey === 'sleeping'
        ? Math.round(Math.sin(elapsed * 2.1) * 0.45 * cellH)
        : 0;

    // Crisp grounded shadow beneath the paws
    const shadowW = Math.round((animKey === 'sleeping' || animKey === 'laying' ? 16 : 19) * cellW * scale);
    const shadowH = Math.max(2, Math.round(3.2 * cellH * scale));
    ctx.fillStyle = 'rgba(5, 4, 4, 0.48)';
    ctx.fillRect(
      Math.round(footX - shadowW * 0.5),
      Math.round(footY - shadowH * 0.35),
      shadowW,
      shadowH
    );

    // Prepare softly scene-lit frame on 50x50 offscreen scratch canvas so the black monastery cat
    // picks up a delicate warm torchlight / cool daylight rim along her upper silhouette.
    let source: CanvasImageSource = sheet.img;
    let sx = frame * 50;
    let sy = 0;

    if (this.scratchCanvas && this.scratchCtx) {
      const sc = this.scratchCtx;
      sc.clearRect(0, 0, 50, 50);
      sc.imageSmoothingEnabled = false;
      sc.drawImage(sheet.img, frame * 50, 0, 50, 50, 0, 0, 50, 50);

      // Subtle atmospheric rim tinting clipped strictly to cat pixels
      const warm = torchWarmthAt(c.gx, c.gy) * (0.85 + torchFlicker * 0.25);
      const isCoolShaft = c.gx > 332 && atmo.dayPhase === 'day' && atmo.weather !== 'storm';
      sc.save();
      sc.globalCompositeOperation = 'source-atop';
      if (isCoolShaft) {
        sc.fillStyle = 'rgba(176, 198, 228, 0.14)';
        sc.fillRect(0, 15, 50, 6);
      } else if (warm > 0.25) {
        sc.fillStyle = `rgba(244, 174, 88, ${(warm * 0.22).toFixed(3)})`;
        sc.fillRect(0, 15, 50, 7);
      }
      sc.restore();

      source = this.scratchCanvas;
      sx = 0;
      sy = 0;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(footX, footY + breatheY);
    if (c.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(
      source,
      sx,
      sy,
      50,
      50,
      Math.round(-24 * cellW * scale),
      Math.round(-31.5 * cellH * scale),
      dstW,
      dstH
    );
    ctx.restore();
  }
}
