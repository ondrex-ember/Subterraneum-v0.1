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

export interface SceneLightSample {
  /** Warm orange-gold illumination from wall torches, floor bounce, and sanctuary candles (0..1). */
  warm: number;
  /** Cool daylight / moonlight illumination from the lancet sanctuary window shaft (0..1). */
  cool: number;
  /** Combined effective illumination after architectural shadow occlusion (0..1). */
  total: number;
  /** Architectural shadow occlusion multiplier (0.15 deep shadow .. 1.0 open lit space). */
  occlusion: number;
}

/**
 * Ecological schedule driven by live Olomouc time-of-day, weather, and temperature:
 * - Night: bats gliding & roosting under the gothic vaults, moths fluttering near torches & corridor,
 *   cockroaches & mice scurrying across the flagstones.
 * - Day / Dawn: flies & tiny gnats (octomilky) wandering in warm/lit pockets, cautious mice
 *   (when the cat is away), and the black Scriptorium cat patrolling, grooming, stretching, and napping.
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

/**
 * Perspective scale factor for floor creatures along the receding corridor (gy in 156..228).
 * Uses a steeper non-linear taper so mice and roaches visibly shrink as they dart deep
 * toward the distant sanctuary steps, while remaining crisp 1:1 pixel-art in the foreground.
 */
export function corridorPerspectiveScale(gy: number): number {
  const t = Math.max(0, Math.min(1, (gy - 156) / (228 - 156)));
  return 0.24 + Math.pow(t, 1.25) * 0.84;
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
  const scale = 1.06 - t * 0.64;
  return { gx, gy, scale };
}

/**
 * Physical scene illumination sampler on the 418x235 virtual grid.
 * Models tight warm torch radiance, foreground stone bounce, sanctuary votive candles,
 * cool lancet-window shafts, and deep architectural shadow pockets (under chest, behind
 * colonnade pillars, right-wall foreground shadow, and upper dark gothic vaults).
 */
export function sceneLightAt(
  gx: number,
  gy: number,
  atmo: TitleAtmosphere,
  torchFlicker: number
): SceneLightSample {
  const flick = 0.84 + clamp(torchFlicker, 0, 1) * 0.28;
  const torchBoost = atmo.dayPhase === 'day' ? 0.72 : atmo.dayPhase === 'dawn' ? 0.85 : 1.0;

  // 1) Localized warm wall-torch radiance (tight falloff so moths/mice only glow inside actual light)
  let warm = 0;

  // Hero foreground wall torch (273, 64)
  const d0 = Math.hypot((gx - 273) * 0.92, (gy - 66) * 0.88);
  warm = Math.max(warm, Math.pow(clamp(1 - d0 / 74, 0, 1), 1.55) * 1.0 * flick * torchBoost);

  // Mid-corridor wall torch (332, 103)
  const d1 = Math.hypot(gx - 332, gy - 103);
  warm = Math.max(warm, Math.pow(clamp(1 - d1 / 38, 0, 1), 1.5) * 0.84 * flick * torchBoost);

  // Distant corridor wall torch (356, 118)
  const d2 = Math.hypot(gx - 356, gy - 118);
  warm = Math.max(warm, Math.pow(clamp(1 - d2 / 24, 0, 1), 1.5) * 0.68 * flick * torchBoost);

  // Foreground warm floor bounce directly beneath the hero torch & main arch (centered ~296, 214)
  // Intentionally elliptical and kept clear of the deep dark right-foreground wall shadow (x > 372)
  const db0 = Math.hypot((gx - 296) / 56, (gy - 214) / 22);
  warm = Math.max(warm, Math.pow(clamp(1 - db0, 0, 1), 1.45) * 0.72 * flick * torchBoost);

  // Secondary subtle mid-corridor warm floor bounce beneath mid torch (~338, 194)
  const db1 = Math.hypot((gx - 338) / 26, (gy - 194) / 14);
  warm = Math.max(warm, Math.pow(clamp(1 - db1, 0, 1), 1.5) * 0.44 * flick * torchBoost);

  // Sanctuary votive candles flanking the cross at dusk/night
  const candleLevel =
    atmo.dayPhase === 'night'
      ? 0.92
      : atmo.dayPhase === 'dusk'
        ? 0.64
        : atmo.dayPhase === 'dawn'
          ? 0.25
          : 0;
  if (candleLevel > 0.05) {
    const dc = Math.hypot((gx - 382) / 19, (gy - 150) / 15);
    warm = Math.max(warm, Math.pow(clamp(1 - dc, 0, 1), 1.5) * 0.62 * candleLevel * flick);
  }

  // 2) Cool daylight / moonlight corridor shaft from the distant lancet window (382, 128)
  let cool = 0;
  let shaftStrength = 0;
  if (atmo.dayPhase === 'day') {
    shaftStrength =
      atmo.weather === 'clear'
        ? 0.78
        : atmo.weather === 'cloudy' || atmo.weather === 'fog'
          ? 0.46
          : atmo.weather === 'storm'
            ? 0.22
            : 0.34;
  } else if (atmo.dayPhase === 'dawn') {
    shaftStrength = atmo.weather === 'clear' ? 0.48 : 0.24;
  } else if (atmo.dayPhase === 'dusk') {
    shaftStrength = atmo.weather === 'clear' ? 0.28 : 0.14;
  } else {
    // Night: pale moonlight shaft only if clear/mildly cloudy and moon is up
    const weatherMul = atmo.weather === 'clear' ? 1.0 : atmo.weather === 'cloudy' ? 0.42 : 0.12;
    shaftStrength = 0.26 * clamp(atmo.moonIllumination, 0.12, 1) * weatherMul;
  }

  if (gy >= 112 && gy <= 212 && gx >= 312 && gx <= 398) {
    const depth = clamp((gy - 122) / (206 - 122), 0, 1);
    const beamCenterX = 383 - depth * 36;
    const beamHalfW = 11 + depth * 18;
    const lateral = Math.abs(gx - beamCenterX) / beamHalfW;
    const falloff = clamp(1 - lateral, 0, 1) * (1 - depth * 0.42);
    cool = Math.pow(falloff, 1.35) * shaftStrength;
  }

  // Soft daytime ambient bounce in the open stone hall (strictly low at night/dusk)
  const ambient =
    atmo.dayPhase === 'day'
      ? atmo.weather === 'storm'
        ? 0.14
        : atmo.weather === 'clear'
          ? 0.3
          : 0.22
      : atmo.dayPhase === 'dawn'
        ? 0.15
        : atmo.dayPhase === 'dusk'
          ? 0.07
          : 0.03;

  // 3) Architectural shadow pockets (occluded stone corners & overhangs)
  let occlusion = 1.0;

  // Deep shadow right beneath the wooden chest & left rubble wall
  if (gx < 268 && gy >= 196 && gy <= 218) {
    const underChest = clamp(1 - Math.hypot((gx - 234) / 38, (gy - 208) / 11), 0, 1);
    occlusion = Math.min(occlusion, 1 - underChest * 0.72);
  }

  // Left colonnade pillar base shadow strip
  if (gx >= 268 && gx <= 316 && gy >= 172 && gy <= 206) {
    const pillarSh = clamp(1 - Math.hypot((gx - 292) / 24, (gy - 190) / 16), 0, 1);
    occlusion = Math.min(occlusion, 1 - pillarSh * 0.58);
  }

  // Right foreground corridor wall & deep archway shadow (x ~ 368..418, y ~ 170..220)
  if (gx >= 360 && gy >= 165) {
    const rightWall = clamp((gx - 362) / 36, 0, 1) * clamp(1 - Math.abs(gy - 194) / 34, 0, 1);
    occlusion = Math.min(occlusion, 1 - rightWall * 0.76);
  }

  // Deep far-left masonry wall shadow
  if (gx < 205) {
    const leftWall = clamp((205 - gx) / 45, 0, 1);
    occlusion = Math.min(occlusion, 1 - leftWall * 0.65);
  }

  // Upper dark gothic vault shadow recesses behind the arches
  if (gy < 108 && gx > 314) {
    const vaultSh = clamp((gx - 314) / 52, 0, 1) * clamp((108 - gy) / 45, 0, 1);
    occlusion = Math.min(occlusion, 1 - vaultSh * 0.72);
  }

  const effWarm = clamp(warm * (0.28 + occlusion * 0.72), 0, 1);
  const effCool = clamp(cool * (0.32 + occlusion * 0.68), 0, 1);
  const total = clamp(Math.max(effWarm, effCool) + ambient * occlusion * 0.65, 0, 1);

  return {
    warm: effWarm,
    cool: effCool,
    total,
    occlusion,
  };
}

// ── Crisp Pixel-Art Bitmaps (snapped 1:1 to virtual pixel grid) ────────────────────────────────

const BAT_FRAMES: readonly (readonly string[])[] = [
  // 0: Wings swept sharply high (upstroke peak)
  [
    '1.......1',
    '12.....21',
    '.121.121.',
    '..11111..',
    '....1....',
  ],
  // 1: Wings spread flat (midstroke / brief tuck glide)
  [
    '.........',
    '12..1..21',
    '122111221',
    '.12.1.21.',
    '.........',
  ],
  // 2: Wings snapped deep down (power downstroke)
  [
    '.........',
    '...111...',
    '.1211121.',
    '12..1..21',
    '1.......1',
  ],
];

// Upside-down roosting bat tucked into the dark rear gothic arch (e = gleaming eye pixels)
const BAT_ROOST_EYES_OPEN: readonly string[] = [
  '.1.',
  '121',
  'e1e',
  '.1.',
];

const BAT_ROOST_EYES_CLOSED: readonly string[] = [
  '.1.',
  '121',
  '111',
  '.1.',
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
// Foreground crisp mouse (8x4)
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

// Mid-corridor mouse (6x3) for genuine perspective reduction
const MOUSE_MID_FRAMES: readonly (readonly string[])[] = [
  [
    '...2..',
    '3.1212',
    '.3111.',
  ],
  [
    '...2..',
    '.31212',
    '3.111.',
  ],
];

// Deep-corridor tiny mouse (4x2)
const MOUSE_FAR_FRAMES: readonly (readonly string[])[] = [
  [
    '..2.',
    '3112',
  ],
  [
    '..2.',
    '3121',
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

type BatState = 'fly_in' | 'roost' | 'fly_out';

interface BatEntity {
  active: boolean;
  cooldown: number;
  state: BatState;
  /** 0..1 progress along the gothic vault curve */
  u: number;
  /** +1 flying deep into corridor, -1 swooping out toward foreground arch */
  dir: 1 | -1;
  speed: number;
  lane: number;
  flapPhase: number;
  /** Fast bat wingbeat rate in Hz (18..26 Hz) */
  flapHz: number;
  /** Positive = flapping briskly, <= 0 = brief tuck glide */
  glideTimer: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  /** Target vault coordinate to settle/roost when flying deep into the corridor */
  willRoost: boolean;
  roostU: number;
  roostTimer: number;
  roostGx: number;
  roostGy: number;
  roostScale: number;
  /** Roosting eye gleam & natural blink state */
  eyesOpen: boolean;
  blinkTimer: number;
  preLaunchWake: boolean;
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
  orbitSpeed: number;
  orbitDir: 1 | -1;
  jitterTimer: number;
  jitterX: number;
  jitterY: number;
  hopTimer: number;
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
  legRate: number;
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
  startleDelay: number;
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
  phaseX: number;
  phaseY: number;
  freqX: number;
  freqY: number;
  wingHz: number;
  dartTimer: number;
  roamTimer: number;
  restTimer: number;
  lifeTimer: number;
  respawnTimer: number;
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
  /** True when the cat voluntarily strolls offscreen for a quiet patrol break during daytime/dusk. */
  voluntaryExit: boolean;
  /** Seconds elapsed since the cat went completely offscreen (used for cautious prey re-emergence). */
  goneDuration: number;
  /** Counts activities completed on-screen so she periodically leaves for natural breaks. */
  visitsLeft: number;
  walkSpeed: number;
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
  { gx: 185, gy: 217 }, // Left foreground rubble
  { gx: 224, gy: 209 }, // Under chest shadow left
  { gx: 256, gy: 209 }, // Under chest corner
  { gx: 278, gy: 201 }, // Main left pillar base
  { gx: 297, gy: 184 }, // Mid-corridor left pillar
  { gx: 342, gy: 168 }, // Deep corridor left shadow niche
  { gx: 393, gy: 177 }, // Mid-far right corridor wall
  { gx: 403, gy: 210 }, // Foreground right wall base
] as const;

/** Favorite corridor lounging & patrol spots for the Scriptorium cat. */
const CAT_SPOTS = [
  { gx: 276, gy: 214 }, // Warm torch-lit flagstones right beside chest & pillar
  { gx: 322, gy: 220 }, // Center foreground flagstones
  { gx: 344, gy: 196 }, // Mid-corridor stone slab catching window/torch light
  { gx: 380, gy: 215 }, // Right foreground flagstones
  { gx: 196, gy: 221 }, // Left foreground rubble beside wooden chest
] as const;

/** Diverse daytime wandering pockets for flies & tiny gnats so they never loop in one place. */
const FLY_POCKETS = [
  { gx: 252, gy: 186, rx: 22, ry: 16 }, // Above wooden chest
  { gx: 292, gy: 198, rx: 26, ry: 18 }, // Hero torch warm floor pocket
  { gx: 334, gy: 182, rx: 24, ry: 20 }, // Mid-corridor stone arch
  { gx: 364, gy: 166, rx: 20, ry: 18 }, // Sunlit sanctuary shaft
  { gx: 312, gy: 214, rx: 32, ry: 12 }, // Open foreground flagstones
  { gx: 278, gy: 152, rx: 18, ry: 16 }, // High pillar warm draft
  { gx: 378, gy: 206, rx: 18, ry: 14 }, // Right arch stones
] as const;

type Rgb = readonly [number, number, number];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Smoothly blend shadow, cool-lit, and warm-torchlit RGB swatches according to scene illumination. */
function shadeRgb(shadow: Rgb, coolLit: Rgb, warmLit: Rgb, light: SceneLightSample): string {
  const cT = clamp(light.cool * 1.15, 0, 1);
  const wT = clamp(light.warm * 1.12, 0, 1);
  // First lift from deep shadow into cool daylight/moonlight, then warm with torch/candlelight
  let r = lerp(shadow[0], coolLit[0], cT);
  let g = lerp(shadow[1], coolLit[1], cT);
  let b = lerp(shadow[2], coolLit[2], cT);

  // Add subtle lift from general ambient light in unoccluded open zones
  const ambLift = clamp((light.total - Math.max(light.warm, light.cool)) * 0.9, 0, 0.35);
  r = lerp(r, coolLit[0], ambLift);
  g = lerp(g, coolLit[1], ambLift);
  b = lerp(b, coolLit[2], ambLift);

  r = lerp(r, warmLit[0], wT);
  g = lerp(g, warmLit[1], wT);
  b = lerp(b, warmLit[2], wT);

  return `rgb(${Math.round(clamp(r, 0, 255))},${Math.round(clamp(g, 0, 255))},${Math.round(clamp(b, 0, 255))})`;
}

/** Pick the safest nearby hiding crack (preferring distance from a threat coordinate). */
function pickSafeHide(gx: number, gy: number, threatX: number, threatY: number): { gx: number; gy: number } {
  let best: (typeof FLOOR_HIDES)[number] = FLOOR_HIDES[0];
  let bestScore = Infinity;
  for (const h of FLOOR_HIDES) {
    const distToHide = Math.hypot(h.gx - gx, h.gy - gy);
    const hideDistFromThreat = Math.hypot(h.gx - threatX, h.gy - threatY);
    // Penalize hides that are right next to the threat (e.g., cat)
    const threatPenalty = hideDistFromThreat < 60 ? (60 - hideDistFromThreat) * 3.2 : 0;
    const score = distToHide + threatPenalty + rand(-6, 6);
    if (score < bestScore) {
      bestScore = score;
      best = h;
    }
  }
  return { gx: best.gx, gy: best.gy };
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
  const ox = Math.round(drawX + centerGx * cellW - cols * pw * 0.5);
  const oy = Math.round(drawY + centerGy * cellH - rows * ph * 0.5);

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

    // 1) Bats: rapid vault flyers that also roost in the distant dark gothic arches
    this.bats = Array.from({ length: 2 }, (_, idx) => ({
      active: false,
      cooldown: idx === 0 ? rand(1.1, 2.6) : rand(10.0, 19.0),
      state: 'fly_in',
      u: 0,
      dir: 1,
      speed: 0.25,
      lane: 0,
      flapPhase: Math.random() * Math.PI * 2,
      flapHz: rand(19, 25),
      glideTimer: 0.5,
      swayAmp: 2.0,
      swayFreq: 3.0,
      swayPhase: Math.random() * Math.PI * 2,
      willRoost: true,
      roostU: 0.85,
      roostTimer: 0,
      roostGx: 374,
      roostGy: 86,
      roostScale: 0.52,
      eyesOpen: true,
      blinkTimer: 3.0,
      preLaunchWake: false,
    }));

    // 2) Moths: pre-seed one fluttering near the hero torch when opening at night/dusk
    this.moths = Array.from({ length: 3 }, (_, idx) => {
      const prewarm = idx === 0 && prof.moths > 0;
      return {
        active: prewarm,
        cooldown: idx === 0 ? rand(0.9, 2.2) : rand(2.5, 8.5),
        mode: idx === 0 ? 'torch' : 'corridor',
        torchIndex: 0,
        gx: 274 + rand(-12, 14),
        gy: 62 + rand(-9, 11),
        vx: rand(-8, 8),
        vy: rand(-5, 5),
        age: 0,
        maxAge: rand(8, 16),
        phase: Math.random() * Math.PI * 2,
        wingHz: rand(15, 22),
        orbitR: rand(7, 17),
        orbitSpeed: rand(1.5, 2.8),
        orbitDir: Math.random() < 0.5 ? 1 : -1,
        jitterTimer: rand(0.2, 0.8),
        jitterX: 0,
        jitterY: 0,
        hopTimer: rand(3.5, 8.0),
        scale: rand(0.74, 0.92),
      };
    });

    // 3) Cockroaches
    this.roaches = Array.from({ length: 3 }, (_, idx) => ({
      active: false,
      cooldown: idx === 0 ? rand(0.9, 2.6) : rand(4.0, 10.5),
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
      legPhase: Math.random() * 10,
      legRate: rand(19, 26),
      burstsLeft: 2,
    }));

    // 4) Mice
    this.mice = Array.from({ length: 2 }, (_, idx) => ({
      active: false,
      cooldown: idx === 0 ? rand(1.6, 3.8) : rand(7.0, 15.0),
      gx: 185,
      gy: 217,
      tx: 230,
      ty: 219,
      homeX: 185,
      homeY: 217,
      speed: 30,
      state: 'scurry',
      timer: 0,
      startleDelay: 0,
      facingLeft: false,
      stepPhase: Math.random() * 10,
      hopsLeft: 2,
    }));

    // 5) Daytime flies & fruit-flies (octomilky) — randomized anchors, frequencies, and roam timers
    this.flies = Array.from({ length: 6 }, (_, idx) => {
      const isFly = idx < 2;
      const pocket = pick(FLY_POCKETS);
      const anchorX = clamp(pocket.gx + rand(-pocket.rx * 0.6, pocket.rx * 0.6), 218, 396);
      const anchorY = clamp(pocket.gy + rand(-pocket.ry * 0.6, pocket.ry * 0.6), 140, 220);
      return {
        active: idx < prof.flies,
        kind: isFly ? 'fly' : 'gnat',
        gx: anchorX + rand(-14, 14),
        gy: anchorY + rand(-10, 10),
        anchorX,
        anchorY,
        vx: rand(-10, 10),
        vy: rand(-7, 7),
        phaseX: Math.random() * Math.PI * 2,
        phaseY: Math.random() * Math.PI * 2,
        freqX: isFly ? rand(6.2, 13.8) : rand(7.5, 16.5),
        freqY: isFly ? rand(7.0, 14.6) : rand(8.2, 17.8),
        wingHz: isFly ? rand(46, 68) : rand(54, 78),
        dartTimer: rand(0.15, 0.9),
        roamTimer: rand(2.2, 6.8),
        restTimer: 0,
        lifeTimer: rand(12, 32),
        respawnTimer: 0,
        alpha: idx < prof.flies ? 1 : 0,
      };
    });

    // 6) Scriptorium monastery cat (active in day / dawn / dusk, with natural patrol breaks)
    const startOnScreen = prof.catActive && Math.random() < 0.68;
    const startSpotIdx = Math.floor(Math.random() * CAT_SPOTS.length);
    const startSpot = CAT_SPOTS[startSpotIdx];
    this.cat = {
      gx: startOnScreen ? startSpot.gx + rand(-6, 6) : 428,
      gy: startOnScreen ? startSpot.gy + rand(-2, 2) : 216,
      tx: startSpot.gx,
      ty: startSpot.gy,
      facingLeft: Math.random() < 0.5,
      behavior: startOnScreen ? 'sitting' : 'offscreen',
      voluntaryExit: false,
      goneDuration: startOnScreen ? 0 : 8.0,
      visitsLeft: 2 + Math.floor(Math.random() * 4),
      walkSpeed: rand(16, 21),
      timer: startOnScreen ? rand(2.2, 5.2) : rand(1.5, 3.0),
      animTime: 0,
      cooldown: prof.catActive ? rand(5.5, 10.5) : rand(1.5, 3.5),
      spotIndex: startSpotIdx,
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

  /** True while the monastery cat is physically present in the corridor. */
  public isCatPresent(): boolean {
    return this.cat.behavior !== 'offscreen' && this.cat.gx < 420;
  }

  /**
   * Cockroaches possess keen vibration/air-current sense: they detect the approaching cat
   * up to ~5 seconds BEFORE she even steps into the corridor (and stay hidden while she is around).
   */
  public isCatSensedByRoaches(catActive: boolean): boolean {
    if (this.cat.behavior !== 'offscreen') return true;
    if (catActive && this.cat.cooldown <= 5.2) return true;
    return false;
  }

  /** Lightweight read-only debug snapshot for unit tests & diagnostics. */
  public getDebugState(): {
    catBehavior: CatBehavior;
    catGx: number;
    catCooldown: number;
    activeMice: number;
    fleeingMice: number;
    activeRoaches: number;
    retreatingRoaches: number;
    roostingBats: number;
    bats: ReadonlyArray<{ active: boolean; state: BatState; eyesOpen: boolean; flapHz: number }>;
    flies: ReadonlyArray<{ active: boolean; anchorX: number; anchorY: number; gx: number; gy: number }>;
  } {
    return {
      catBehavior: this.cat.behavior,
      catGx: this.cat.gx,
      catCooldown: this.cat.cooldown,
      activeMice: this.mice.filter((m) => m.active).length,
      fleeingMice: this.mice.filter((m) => m.active && m.state === 'flee').length,
      activeRoaches: this.roaches.filter((r) => r.active).length,
      retreatingRoaches: this.roaches.filter((r) => r.active && r.state === 'retreat').length,
      roostingBats: this.bats.filter((b) => b.active && b.state === 'roost').length,
      bats: this.bats.map((b) => ({
        active: b.active,
        state: b.state,
        eyesOpen: b.eyesOpen,
        flapHz: b.flapHz,
      })),
      flies: this.flies.map((f) => ({
        active: f.active,
        anchorX: f.anchorX,
        anchorY: f.anchorY,
        gx: f.gx,
        gy: f.gy,
      })),
    };
  }

  public update(dt: number, elapsed: number, atmo: TitleAtmosphere): void {
    if (dt <= 0) return;
    const prof = faunaProfileForAtmosphere(atmo);

    // When the player clicks the weather/time preview button and switches day <-> night,
    // gently wake the newly appropriate fauna soon so the change feels alive right away!
    if (this.lastDayPhase !== atmo.dayPhase) {
      this.lastDayPhase = atmo.dayPhase;
      if (prof.bats > 0 && !this.bats[0].active) {
        this.bats[0].cooldown = Math.min(this.bats[0].cooldown, rand(0.6, 1.5));
      }
      if (prof.moths > 0 && !this.moths[0].active) {
        this.moths[0].cooldown = Math.min(this.moths[0].cooldown, rand(0.4, 1.1));
      }
      if (prof.roaches > 0 && !this.roaches[0].active && !this.isCatSensedByRoaches(prof.catActive)) {
        this.roaches[0].cooldown = Math.min(this.roaches[0].cooldown, rand(0.6, 1.5));
      }
      if (prof.catActive && this.cat.behavior === 'offscreen') {
        this.cat.cooldown = Math.min(this.cat.cooldown, rand(1.2, 2.8));
      }
    }

    // Update cat first so roaches & mice immediately respond to her approach/arrival
    this.updateCat(dt, prof.catActive);
    this.updateBats(dt, prof.bats);
    this.updateMoths(dt, elapsed, prof.moths);
    this.updateRoaches(dt, prof.roaches, prof.catActive);
    this.updateMice(dt, prof.mice);
    this.updateFlies(dt, elapsed, prof.flies);
  }

  // ── BATS (Nocturnal Vault Flyers + Rear-Arch Roosting with Blinking Gleaming Eyes) ───────────

  private updateBats(dt: number, maxActive: number): void {
    for (let i = 0; i < this.bats.length; i++) {
      const b = this.bats[i];
      if (!b.active) {
        if (i >= maxActive) continue;
        b.cooldown -= dt;
        if (b.cooldown <= 0) {
          b.active = true;
          b.dir = Math.random() < 0.72 ? 1 : -1;
          b.state = b.dir === 1 ? 'fly_in' : 'fly_out';
          b.u = b.dir === 1 ? 0 : 1;
          b.speed = rand(0.22, 0.34);
          b.lane = rand(-0.85, 0.85);
          // Rapid, snappy real-bat wingbeat frequency (19..26 beats/sec)
          b.flapHz = rand(19.0, 26.0);
          b.flapPhase = Math.random() * Math.PI * 2;
          b.glideTimer = rand(0.32, 0.78);
          b.swayAmp = rand(1.5, 3.0);
          b.swayFreq = rand(2.2, 4.1);
          b.swayPhase = Math.random() * Math.PI * 2;
          // Most bats flying deep into the vault settle to roost in the distant dark arches
          // (avoid two bats roosting on top of each other)
          const anotherRoosting = this.bats.some(
            (other, oi) => oi !== i && other.active && (other.state === 'roost' || (other.state === 'fly_in' && other.willRoost))
          );
          b.willRoost = b.dir === 1 && !anotherRoosting && Math.random() < 0.8;
          b.roostU = rand(0.79, 0.93);
          b.roostTimer = 0;
          b.eyesOpen = true;
          b.blinkTimer = rand(2.2, 5.2);
          b.preLaunchWake = false;
        }
        continue;
      }

      if (b.state === 'roost') {
        // Daylight arriving wakes the roosting bat early so it departs
        if (i >= maxActive && b.roostTimer > 1.8) {
          b.roostTimer = 1.6;
        }

        b.roostTimer -= dt;
        b.blinkTimer -= dt;

        // Right before taking off, ensure a brief wake-up eye-open moment so the player sees it wake & launch!
        if (b.roostTimer <= 1.25 && !b.preLaunchWake) {
          b.preLaunchWake = true;
          if (!b.eyesOpen) {
            b.eyesOpen = true;
            b.blinkTimer = 1.6;
          } else if (b.roostTimer > 0.75) {
            // Quick pre-departure blink then wide open
            b.eyesOpen = false;
            b.blinkTimer = rand(0.32, 0.55);
          }
        } else if (b.blinkTimer <= 0) {
          if (b.eyesOpen) {
            // Close eyes for a brief natural rest/blink
            b.eyesOpen = false;
            b.blinkTimer = rand(0.45, 1.55);
          } else {
            // Re-open gleaming eyes in the dark vault
            b.eyesOpen = true;
            b.blinkTimer = rand(2.4, 6.2);
          }
        }

        if (b.roostTimer <= 0) {
          // Drop from the dark arch rib and swoop back out along the vaulted ceiling!
          b.state = 'fly_out';
          b.dir = -1;
          b.u = b.roostU;
          b.speed = rand(0.24, 0.35);
          b.flapHz = rand(20.5, 27.0);
          b.glideTimer = rand(0.45, 0.9);
          b.swayAmp = rand(1.6, 3.1);
          b.swayFreq = rand(2.4, 4.2);
          b.swayPhase = Math.random() * Math.PI * 2;
        }
        continue;
      }

      // Active flight along the gothic vault curve
      b.u += b.dir * b.speed * dt;
      b.glideTimer -= dt;
      if (b.glideTimer < -rand(0.1, 0.2)) {
        b.glideTimer = rand(0.35, 0.85);
        // Slightly vary beat tempo each burst for lifelike erratic wingbeats
        b.flapHz = clamp(b.flapHz + rand(-2.2, 2.2), 18.5, 27.0);
      }
      if (b.glideTimer > 0) {
        b.flapPhase += dt * b.flapHz * Math.PI * 2;
      }

      // Transition into rear-arch roosting perch
      if (b.state === 'fly_in' && b.willRoost && b.u >= b.roostU) {
        const pt = batVaultPoint(b.roostU, b.lane * 0.65);
        b.state = 'roost';
        b.u = b.roostU;
        // Tuck neatly up under the dark upper gothic vault rib
        b.roostGx = clamp(pt.gx + rand(-4, 4), 356, 386);
        b.roostGy = clamp(pt.gy - rand(5, 11), 62, 96);
        b.roostScale = clamp(pt.scale * 0.95, 0.44, 0.62);
        b.roostTimer = rand(8.5, 19.5);
        b.eyesOpen = true;
        b.blinkTimer = rand(2.0, 5.2);
        b.preLaunchWake = false;
        continue;
      }

      if ((b.dir === 1 && b.u >= 1.04) || (b.dir === -1 && b.u <= -0.04)) {
        b.active = false;
        b.cooldown = i === 0 ? rand(5.5, 14.0) : rand(12.0, 24.0);
      }
    }
  }

  // ── MOTHS (Noční můry: Erratic Corridor & Torch Flutterers) ──────────────────────────────────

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
          m.wingHz = rand(14.5, 22.5);
          m.orbitSpeed = rand(1.3, 3.0);
          m.orbitDir = Math.random() < 0.5 ? 1 : -1;
          m.jitterTimer = rand(0.18, 0.75);
          m.jitterX = rand(-4, 4);
          m.jitterY = rand(-3, 3);
          m.hopTimer = rand(3.2, 8.5);

          // Organic mix of torch orbiters and deeper corridor flutterers
          if (i === 0 ? Math.random() < 0.72 : Math.random() < 0.48) {
            m.mode = 'torch';
            const r = Math.random();
            m.torchIndex = r < 0.62 ? 0 : r < 0.88 ? 1 : 2;
            const tgt = TORCH_TARGETS[m.torchIndex];
            m.orbitR = m.torchIndex === 0 ? rand(8, 19) : m.torchIndex === 1 ? rand(5, 12) : rand(4, 8);
            m.scale = m.torchIndex === 0 ? rand(0.72, 0.94) : m.torchIndex === 1 ? rand(0.54, 0.72) : rand(0.42, 0.56);
            const fromLeft = Math.random() < 0.5;
            m.gx = tgt.gx + (fromLeft ? -rand(20, 34) : rand(20, 34));
            m.gy = tgt.gy + rand(-20, 20);
            m.vx = fromLeft ? rand(8, 14) : -rand(8, 14);
            m.vy = rand(-5, 5);
            m.maxAge = rand(7.5, 16.5);
          } else {
            m.mode = 'corridor';
            m.torchIndex = Math.random() < 0.6 ? 0 : 1;
            const fromDeep = Math.random() < 0.48;
            m.gx = fromDeep ? rand(352, 392) : rand(236, 272);
            m.gy = fromDeep ? rand(105, 165) : rand(76, 178);
            m.vx = fromDeep ? rand(-18, -8) : rand(10, 19);
            m.vy = rand(-6, 6);
            m.scale = fromDeep ? rand(0.5, 0.68) : rand(0.74, 0.92);
            m.maxAge = rand(6.5, 14.0);
          }
        }
        continue;
      }

      m.age += dt;
      // Gently accelerate exit when daylight arrives
      if (i >= maxActive && m.maxAge - m.age > 1.8) {
        m.maxAge = m.age + 1.8;
      }

      // Unpredictable fluttering gusts/impulses so moths never loop symmetrically
      m.jitterTimer -= dt;
      if (m.jitterTimer <= 0) {
        m.jitterTimer = rand(0.22, 0.85);
        m.jitterX = rand(-9, 9);
        m.jitterY = rand(-7, 7);
        if (Math.random() < 0.2) m.orbitDir = m.orbitDir === 1 ? -1 : 1;
      }

      // Occasional spontaneous hop between corridor flight and torches
      m.hopTimer -= dt;
      if (m.hopTimer <= 0 && m.maxAge - m.age > 2.5) {
        m.hopTimer = rand(4.0, 9.5);
        if (m.mode === 'torch' && Math.random() < 0.35) {
          if (Math.random() < 0.5) {
            m.torchIndex = m.torchIndex === 0 ? 1 : 0;
            m.orbitR = m.torchIndex === 0 ? rand(8, 18) : rand(5, 11);
          } else {
            m.mode = 'corridor';
            m.vx = rand(-14, 15);
            m.vy = rand(-5, 6);
          }
        } else if (m.mode === 'corridor' && Math.random() < 0.32) {
          m.mode = 'torch';
          m.torchIndex = m.gx > 315 ? 1 : 0;
          m.orbitR = m.torchIndex === 0 ? rand(9, 18) : rand(5, 11);
        }
      }

      if (m.mode === 'torch') {
        const tgt = TORCH_TARGETS[m.torchIndex];
        const angle = elapsed * m.orbitSpeed * m.orbitDir + m.phase;
        const desiredX =
          tgt.gx + Math.cos(angle) * m.orbitR + Math.sin(elapsed * 4.7 + m.phase) * 3.8 + m.jitterX;
        const desiredY =
          tgt.gy +
          Math.sin(angle * 1.35) * (m.orbitR * 0.65) +
          Math.cos(elapsed * 3.9 + m.phase) * 3.0 +
          m.jitterY;
        if (m.maxAge - m.age < 1.8) {
          m.vx += (m.gx > tgt.gx ? 15 : -15) * dt;
          m.vy -= 9 * dt;
        } else {
          m.vx += (desiredX - m.gx) * 2.9 * dt;
          m.vy += (desiredY - m.gy) * 2.9 * dt;
        }
        m.vx *= Math.pow(0.28, dt);
        m.vy *= Math.pow(0.28, dt);
      } else {
        // Organic erratic fluttering corridor drift
        m.vy += (Math.sin(elapsed * 4.1 + m.phase) * 16 + m.jitterY * 1.8 - m.vy * 1.5) * dt;
        m.vx += (Math.cos(elapsed * 2.4 + m.phase * 1.3) * 8 + m.jitterX * 1.1) * dt;
        m.scale = clamp(0.95 - ((m.gx - 248) / 148) * 0.45, 0.44, 0.95);
      }

      m.gx += m.vx * dt;
      m.gy += m.vy * dt;

      if (m.age >= m.maxAge || m.gx < 178 || m.gx > 416 || m.gy < 12 || m.gy > 224) {
        m.active = false;
        m.cooldown = rand(4.0, 12.5);
      }
    }
  }

  // ── COCKROACHES (Švábi: Keen Sense -> Vanish BEFORE the Cat Even Arrives) ───────────────────

  private updateRoaches(dt: number, maxActive: number, catActive: boolean): void {
    const catSensed = this.isCatSensedByRoaches(catActive);
    const catStillRecent = this.cat.behavior === 'offscreen' && this.cat.goneDuration < 3.5;

    for (let i = 0; i < this.roaches.length; i++) {
      const r = this.roaches[i];
      if (!r.active) {
        if (i >= maxActive || catSensed || catStillRecent) continue;
        r.cooldown -= dt;
        if (r.cooldown <= 0) {
          const home = pick(FLOOR_HIDES);
          r.active = true;
          r.homeX = home.gx;
          r.homeY = home.gy;
          r.gx = home.gx;
          r.gy = home.gy;
          r.legRate = rand(18, 27);
          r.burstsLeft = 1 + Math.floor(Math.random() * 4);
          this.pickRoachTarget(r);
        }
        continue;
      }

      // Roaches sense vibrations/predator early -> bolt immediately into the nearest safe crack!
      if ((catSensed || i >= maxActive) && r.state !== 'retreat') {
        const threatX = this.cat.behavior === 'offscreen' ? 426 : this.cat.gx;
        const threatY = this.cat.behavior === 'offscreen' ? 216 : this.cat.gy;
        const hide = pickSafeHide(r.gx, r.gy, threatX, threatY);
        r.state = 'retreat';
        r.tx = hide.gx;
        r.ty = hide.gy;
        r.speed = rand(48, 66) * Math.max(0.42, corridorPerspectiveScale(r.gy));
      }

      if (r.state === 'pause') {
        r.timer -= dt;
        r.legPhase += dt * 4.0;
        if (r.timer <= 0) {
          if (r.burstsLeft > 0) {
            r.burstsLeft--;
            this.pickRoachTarget(r);
          } else {
            r.state = 'retreat';
            const dest = Math.random() < 0.65 ? { gx: r.homeX, gy: r.homeY } : pick(FLOOR_HIDES);
            r.tx = dest.gx;
            r.ty = dest.gy;
            r.speed = rand(34, 48) * Math.max(0.4, corridorPerspectiveScale(dest.gy));
          }
        }
        continue;
      }

      const dx = r.tx - r.gx;
      const dy = r.ty - r.gy;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.4) r.facingLeft = dx < 0;

      if (dist <= 1.4) {
        r.gx = r.tx;
        r.gy = r.ty;
        if (r.state === 'retreat') {
          r.active = false;
          r.cooldown = catSensed ? rand(6.0, 14.0) : rand(4.5, 13.5);
        } else {
          r.state = 'pause';
          r.timer = rand(0.35, 1.95);
        }
      } else {
        const step = Math.min(dist, r.speed * dt);
        r.gx += (dx / dist) * step;
        r.gy += (dy / dist) * step;
        r.legPhase += dt * (r.state === 'retreat' ? r.legRate * 1.45 : r.legRate);
      }
    }
  }

  private pickRoachTarget(r: RoachEntity): void {
    const ty = clamp(r.gy + rand(-18, 18), 166, 226);
    const bounds = corridorFloorBounds(ty);
    const tx = clamp(r.gx + rand(-48, 48), bounds.minX, bounds.maxX);
    r.tx = tx;
    r.ty = ty;
    r.speed = rand(24, 42) * Math.max(0.36, corridorPerspectiveScale(ty));
    r.state = 'dart';
  }

  // ── MICE (Myši: Strong Perspective + Shadow Darkening + Immediate Disappearance on Cat Arrival) ──

  private updateMice(dt: number, maxActive: number): void {
    const catPresent = this.isCatPresent();
    const catRecentlyLeft = this.cat.behavior === 'offscreen' && this.cat.goneDuration < 2.2;

    for (let i = 0; i < this.mice.length; i++) {
      const m = this.mice[i];
      if (!m.active) {
        // Mice do NOT venture out while the cat is patrolling the corridor!
        if (i >= maxActive || catPresent || catRecentlyLeft) continue;
        m.cooldown -= dt;
        if (m.cooldown <= 0) {
          const home = pick(FLOOR_HIDES);
          m.active = true;
          m.homeX = home.gx;
          m.homeY = home.gy;
          m.gx = home.gx;
          m.gy = home.gy;
          m.startleDelay = 0;
          m.hopsLeft = 1 + Math.floor(Math.random() * 4);
          this.pickMouseTarget(m);
        }
        continue;
      }

      // As soon as the cat arrives in the corridor, every mouse spots her and bolts into hiding!
      if (catPresent && m.state !== 'flee') {
        const dCat = Math.hypot(m.gx - this.cat.gx, m.gy - this.cat.gy);
        if (m.startleDelay <= 0) {
          // Near mice bolt immediately; distant mice react within a split second (0.04..0.28s)
          m.startleDelay = dCat < 75 ? 0 : rand(0.04, 0.28);
        }
        m.startleDelay -= dt;
        if (m.startleDelay <= 0) {
          const hide = pickSafeHide(m.gx, m.gy, this.cat.gx, this.cat.gy);
          m.state = 'flee';
          m.tx = hide.gx;
          m.ty = hide.gy;
          m.speed = rand(56, 76) * Math.max(0.42, corridorPerspectiveScale(m.gy));
        }
      }

      if (m.state === 'sniff') {
        m.timer -= dt;
        m.stepPhase += dt * 3.2;
        if (m.timer <= 0) {
          if (m.hopsLeft > 0) {
            m.hopsLeft--;
            this.pickMouseTarget(m);
          } else {
            m.state = 'flee';
            const dest = Math.random() < 0.55 ? { gx: m.homeX, gy: m.homeY } : pick(FLOOR_HIDES);
            m.tx = dest.gx;
            m.ty = dest.gy;
            m.speed = rand(36, 52) * Math.max(0.38, corridorPerspectiveScale(dest.gy));
          }
        }
        continue;
      }

      const dx = m.tx - m.gx;
      const dy = m.ty - m.gy;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) m.facingLeft = dx < 0;

      if (dist <= 1.6) {
        m.gx = m.tx;
        m.gy = m.ty;
        if (m.state === 'flee') {
          m.active = false;
          m.cooldown = catPresent ? rand(4.0, 9.0) : rand(5.5, 16.0);
        } else {
          m.state = 'sniff';
          m.timer = rand(0.35, 1.8);
        }
      } else {
        const step = Math.min(dist, m.speed * dt);
        m.gx += (dx / dist) * step;
        m.gy += (dy / dist) * step;
        m.stepPhase += dt * (m.state === 'flee' ? 26 : 16);
      }
    }
  }

  private pickMouseTarget(m: MouseEntity): void {
    const ty = clamp(m.gy + rand(-24, 24), 165, 225);
    const bounds = corridorFloorBounds(ty);
    const dir = Math.random() < 0.5 ? -1 : 1;
    // Mix of short cautious scurries and bolder dashes across flagstones
    const dash = Math.random() < 0.35 ? rand(14, 30) : rand(30, 74);
    const tx = clamp(m.gx + dir * dash, bounds.minX + 2, bounds.maxX - 2);
    m.tx = tx;
    m.ty = ty;
    m.speed = rand(26, 44) * Math.max(0.36, corridorPerspectiveScale(ty));
    m.state = 'scurry';
  }

  // ── FLIES & FRUIT FLIES (Mouchy / Octomilky: Truly Random Wandering, Roaming & Landings) ─────

  private relocateFlyPocket(f: FlyEntity, teleport = false): void {
    const pocket = pick(FLY_POCKETS);
    f.anchorX = clamp(pocket.gx + rand(-pocket.rx, pocket.rx), 214, 400);
    f.anchorY = clamp(pocket.gy + rand(-pocket.ry, pocket.ry), 136, 222);
    f.roamTimer = f.kind === 'fly' ? rand(1.8, 5.8) : rand(2.6, 7.5);
    f.freqX = f.kind === 'fly' ? rand(5.8, 14.2) : rand(7.2, 16.8);
    f.freqY = f.kind === 'fly' ? rand(6.4, 15.0) : rand(8.0, 18.2);
    if (teleport) {
      f.gx = f.anchorX + rand(-12, 12);
      f.gy = f.anchorY + rand(-10, 10);
      f.vx = rand(-10, 10);
      f.vy = rand(-8, 8);
    }
  }

  private updateFlies(dt: number, elapsed: number, targetCount: number): void {
    for (let i = 0; i < this.flies.length; i++) {
      const f = this.flies[i];
      const allowed = i < targetCount;

      if (f.respawnTimer > 0) {
        f.respawnTimer -= dt;
        f.alpha += (0 - f.alpha) * Math.min(1, dt * 2.4);
        f.active = f.alpha > 0.03;
        if (f.respawnTimer <= 0 && allowed) {
          this.relocateFlyPocket(f, true);
          f.lifeTimer = rand(12, 32);
        }
        continue;
      }

      const targetAlpha = allowed ? 1 : 0;
      f.alpha += (targetAlpha - f.alpha) * Math.min(1, dt * 1.8);
      f.active = f.alpha > 0.03;
      if (!f.active) continue;

      // Occasionally drift out of the scene and respawn later in a new spot so nothing feels eternal/cyclic
      f.lifeTimer -= dt;
      if (f.lifeTimer <= 0) {
        f.respawnTimer = rand(2.0, 7.5);
        continue;
      }

      // Periodically migrate anchor to a completely different corridor pocket
      f.roamTimer -= dt;
      if (f.roamTimer <= 0) {
        this.relocateFlyPocket(f, false);
      }

      if (f.restTimer > 0) {
        f.restTimer -= dt;
        if (f.restTimer <= 0) {
          // Sudden brisk takeoff burst in a random direction
          const angle = rand(-Math.PI, 0);
          const burst = rand(20, 40);
          f.vx = Math.cos(angle) * burst;
          f.vy = Math.sin(angle) * burst;
          f.dartTimer = rand(0.18, 0.55);
        }
        continue;
      }

      f.dartTimer -= dt;
      if (f.dartTimer <= 0) {
        if (f.kind === 'fly') {
          // Occasional brief landing on stones / chest
          if (Math.random() < 0.24 && f.gy > 192) {
            f.restTimer = rand(0.55, 2.8);
            f.vx = 0;
            f.vy = 0;
            f.dartTimer = rand(0.5, 1.4);
            continue;
          }
          // Random erratic zig-zag, hover, or fast swoop across the corridor
          const roll = Math.random();
          if (roll < 0.2) {
            // Brief mid-air hover/hesitation
            f.vx *= 0.25;
            f.vy *= 0.25;
            f.dartTimer = rand(0.18, 0.45);
          } else if (roll < 0.45) {
            // Sharp brisk dart to a new angle
            const a = rand(0, Math.PI * 2);
            const spd = rand(28, 52);
            f.vx = Math.cos(a) * spd;
            f.vy = Math.sin(a) * spd * 0.72;
            f.dartTimer = rand(0.14, 0.42);
          } else {
            f.vx = rand(-32, 32);
            f.vy = rand(-22, 22);
            f.dartTimer = rand(0.24, 0.85);
          }
        } else {
          // Tiny octomilka (fruit-fly): unpredictable irregular jitter bursts + occasional drift
          const a = rand(0, Math.PI * 2);
          const spd = Math.random() < 0.25 ? rand(16, 28) : rand(4, 15);
          f.vx = Math.cos(a) * spd;
          f.vy = Math.sin(a) * spd * 0.8;
          f.dartTimer = rand(0.12, 0.65);
        }
      }

      // Soft loose tether toward the migrating pocket (never a rigid cyclic orbit!)
      const pull = f.kind === 'fly' ? 0.55 : 0.95;
      f.vx += (f.anchorX - f.gx) * pull * dt;
      f.vy += (f.anchorY - f.gy) * pull * dt;
      f.vx += Math.sin(elapsed * f.freqX + f.phaseX) * (f.kind === 'fly' ? 9 : 6) * dt;
      f.vy += Math.cos(elapsed * f.freqY + f.phaseY) * (f.kind === 'fly' ? 7 : 5) * dt;
      f.vx *= Math.pow(0.26, dt);
      f.vy *= Math.pow(0.26, dt);

      f.gx = clamp(f.gx + f.vx * dt, 210, 404);
      f.gy = clamp(f.gy + f.vy * dt, 134, 224);
    }
  }

  // ── MONASTERY CAT (Scriptorium Pixel Sprites, Daytime Patrol & Natural Offscreen Breaks) ─────

  private updateCat(dt: number, catActive: boolean): void {
    const c = this.cat;
    c.animTime += dt;

    if (!catActive) {
      if (c.behavior === 'offscreen') {
        c.goneDuration += dt;
        return;
      }
      if (c.behavior !== 'leaving') {
        c.behavior = 'leaving';
        c.voluntaryExit = false;
        c.tx = 434;
        c.ty = 216;
        c.animTime = 0;
      }
      this.stepCatToward(dt, 21);
      if (Math.hypot(c.tx - c.gx, c.ty - c.gy) < 2) {
        c.behavior = 'offscreen';
        c.goneDuration = 0;
        c.cooldown = rand(2.5, 5.5);
      }
      return;
    }

    if (c.behavior === 'offscreen') {
      c.goneDuration += dt;
      c.cooldown -= dt;
      if (c.cooldown <= 0) {
        // Stroll in from the right arch foreground onto the flagstones
        c.gx = 424;
        c.gy = 216 + rand(-3, 3);
        c.spotIndex = Math.floor(Math.random() * CAT_SPOTS.length);
        const spot = CAT_SPOTS[c.spotIndex];
        c.tx = spot.gx + rand(-8, 8);
        c.ty = spot.gy + rand(-3, 3);
        c.facingLeft = c.tx < c.gx;
        c.behavior = 'walk';
        c.voluntaryExit = false;
        c.visitsLeft = 2 + Math.floor(Math.random() * 4);
        c.walkSpeed = rand(16, 21);
        c.animTime = 0;
      }
      return;
    }

    if (c.behavior === 'leaving') {
      if (!c.voluntaryExit) {
        // Atmosphere switched back to daytime while she was leaving due to nightfall -> return!
        this.sendCatToNewSpot();
        return;
      }
      // Voluntary daytime/dusk patrol break: walk calmly off the right edge so mice/roaches get windows to emerge
      const speed = c.walkSpeed * Math.max(0.65, corridorPerspectiveScale(c.gy));
      const exited = this.stepCatToward(dt, speed);
      if (exited || c.gx >= 428) {
        c.behavior = 'offscreen';
        c.voluntaryExit = false;
        c.goneDuration = 0;
        c.cooldown = rand(12.0, 24.0);
      }
      return;
    }

    if (c.behavior === 'walk' || c.behavior === 'run') {
      const speed = (c.behavior === 'run' ? 40 : c.walkSpeed) * Math.max(0.6, corridorPerspectiveScale(c.gy));
      const arrived = this.stepCatToward(dt, speed);
      if (arrived) {
        const roll = Math.random();
        c.animTime = 0;
        if (roll < 0.28) {
          c.behavior = 'sitting';
          c.timer = rand(2.8, 7.2);
        } else if (roll < 0.52) {
          c.behavior = 'idle';
          c.timer = rand(2.4, 5.8);
        } else if (roll < 0.74) {
          c.behavior = 'grooming';
          c.groomPhase = 0;
          c.timer = rand(2.8, 5.6);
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

    // Playful brief chase if a startled mouse hasn't reached its hole yet!
    if (c.behavior === 'sitting' || c.behavior === 'idle') {
      for (const m of this.mice) {
        if (!m.active) continue;
        const d = Math.hypot(m.gx - c.gx, m.gy - c.gy);
        if (d < 64 && d > 14 && Math.random() < dt * 0.65) {
          c.facingLeft = m.gx < c.gx;
          c.tx = clamp(m.gx, corridorFloorBounds(m.gy).minX + 10, corridorFloorBounds(m.gy).maxX - 10);
          c.ty = clamp(m.gy, 194, 222);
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
      c.timer = rand(5.5, 13.0);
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
        c.timer = rand(2.6, 5.2);
      } else if (nextRoll < 0.9) {
        c.behavior = 'idle';
        c.facingLeft = !c.facingLeft;
        c.timer = rand(2.2, 4.8);
      } else {
        c.behavior = 'laying';
        c.timer = 8 / 6;
      }
    }
  }

  private sendCatToNewSpot(): void {
    const c = this.cat;
    c.visitsLeft--;
    // After a few activities, periodically stroll off the right edge for a quiet break
    // so mice (and dusk/dawn roaches) get natural windows to emerge and later flee on her return!
    if (c.visitsLeft <= 0 || Math.random() < 0.22) {
      c.tx = 432;
      c.ty = 216 + rand(-3, 3);
      c.behavior = 'leaving';
      c.voluntaryExit = true;
      c.walkSpeed = rand(17, 22);
      c.animTime = 0;
      return;
    }
    let nextIdx = Math.floor(Math.random() * CAT_SPOTS.length);
    if (nextIdx === c.spotIndex) nextIdx = (nextIdx + 1) % CAT_SPOTS.length;
    c.spotIndex = nextIdx;
    const spot = CAT_SPOTS[nextIdx];
    c.tx = spot.gx + rand(-10, 10);
    c.ty = spot.gy + rand(-3, 3);
    c.facingLeft = c.tx < c.gx;
    c.walkSpeed = rand(15, 22);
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
        render: () => this.drawRoach(ctx, drawX, drawY, cellW, cellH, r, atmo, torchFlicker),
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

    // 2) Vaulted ceiling bats (rapid flight + rear-arch roosting with gleaming blinking eyes)
    for (const b of this.bats) {
      if (!b.active) continue;
      this.drawBat(ctx, drawX, drawY, cellW, cellH, b, atmo, torchFlicker, elapsed);
    }

    // 3) Moths (noční můry — muted in shadow, catching golden glow only inside light!)
    for (const m of this.moths) {
      if (!m.active) continue;
      this.drawMoth(ctx, drawX, drawY, cellW, cellH, m, elapsed, atmo, torchFlicker);
    }

    // 4) Daytime flies & tiny fruit-flies (mouchy / octomilky)
    for (const f of this.flies) {
      if (!f.active) continue;
      this.drawFly(ctx, drawX, drawY, cellW, cellH, f, elapsed, atmo, torchFlicker);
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
    torchFlicker: number,
    elapsed: number
  ): void {
    // ── ROOSTING BAT IN THE DARK REAR GOTHIC ARCH ──
    if (b.state === 'roost') {
      const light = sceneLightAt(b.roostGx, b.roostGy, atmo, torchFlicker);
      const bodyCol = shadeRgb([11, 10, 14], [24, 26, 34], [38, 26, 18], light);
      const foldCol = shadeRgb([20, 18, 24], [38, 42, 54], [64, 42, 28], light);
      // Subtle breathing twinkle on the tiny gleaming eyes when open
      const eyeTwinkle = 0.8 + 0.2 * Math.sin(elapsed * 2.7 + b.swayPhase);
      const eyeCol = `rgba(238, 206, 114, ${(0.88 * eyeTwinkle).toFixed(3)})`;
      const bitmap = b.eyesOpen ? BAT_ROOST_EYES_OPEN : BAT_ROOST_EYES_CLOSED;

      // Tiny soft eye-gleam halo right behind the roosting eyes so they softly catch the viewer's eye in the dark arch
      if (b.eyesOpen) {
        const ex = Math.round(drawX + b.roostGx * cellW);
        const ey = Math.round(drawY + (b.roostGy + 0.35) * cellH);
        const haloR = Math.max(2, Math.round(cellW * 1.45));
        ctx.save();
        ctx.fillStyle = `rgba(236, 194, 92, ${(0.18 * eyeTwinkle).toFixed(3)})`;
        ctx.fillRect(ex - haloR, ey - Math.max(1, Math.round(cellH * 0.6)), haloR * 2, Math.max(2, Math.round(cellH * 1.2)));
        ctx.restore();
      }

      drawBitmap(
        ctx,
        bitmap,
        { '1': bodyCol, '2': foldCol, e: eyeCol },
        drawX,
        drawY,
        cellW,
        cellH,
        b.roostGx,
        b.roostGy,
        b.roostScale,
        false,
        0.92
      );
      return;
    }

    // ── RAPID-FLAPPING FLYING BAT ALONG THE GOTHIC VAULT ──
    const pt = batVaultPoint(b.u, b.lane);
    // 4-step crisp bat beat cycle (high -> spread -> deep down -> spread)
    const cycleStep = Math.floor(((b.flapPhase / (Math.PI * 2)) % 1 + 1) * 4) % 4;
    const frameIdx = b.glideTimer <= 0 ? 1 : cycleStep === 0 ? 0 : cycleStep === 2 ? 2 : 1;
    // Snappy micro-lift on downstroke + organic vault weave
    const wingLift = b.glideTimer <= 0 ? 0 : frameIdx === 0 ? 0.85 : frameIdx === 2 ? -0.95 : 0;
    const bobY = wingLift + Math.sin(b.u * Math.PI * b.swayFreq + b.swayPhase) * b.swayAmp;
    const gx = pt.gx;
    const gy = pt.gy + bobY;

    const edgeFade = clamp(Math.min(b.u * 7.5, (1 - b.u) * 7.5), 0, 1);
    const light = sceneLightAt(gx, gy, atmo, torchFlicker);
    const bodyCol = shadeRgb([13, 11, 16], [26, 30, 42], [42, 26, 17], light);
    const wingCol = shadeRgb([28, 24, 33], [52, 60, 78], [94, 58, 34], light);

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
      edgeFade * 0.94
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
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const fadeIn = clamp(m.age / 0.8, 0, 1);
    const fadeOut = clamp((m.maxAge - m.age) / 1.1, 0, 1);
    const lifeFade = Math.min(fadeIn, fadeOut);
    if (lifeFade <= 0.04) return;

    const light = sceneLightAt(m.gx, m.gy, atmo, torchFlicker);
    // In dark shadows a moth is deeply muted & unobtrusive; it ONLY lights up brightly under torch/candle/window light!
    const litFactor = clamp(light.warm * 1.15 + light.cool * 0.85, 0, 1);
    const alpha = lifeFade * (0.36 + litFactor * 0.58);

    const frameIdx = Math.sin(elapsed * m.wingHz * Math.PI * 2 + m.phase) > 0 ? 0 : 1;
    const bodyCol = shadeRgb([28, 24, 22], [96, 102, 114], [202, 158, 96], light);
    const wingCol = shadeRgb([46, 40, 35], [142, 152, 168], [244, 214, 152], light);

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
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const pScale = corridorPerspectiveScale(r.gy);
    const scale = pScale * 0.72;
    const pw = Math.max(1, Math.round(cellW * scale));
    const ph = Math.max(1, Math.round(cellH * scale));
    const cx = Math.round(drawX + r.gx * cellW);
    const cy = Math.round(drawY + r.gy * cellH);

    const light = sceneLightAt(r.gx, r.gy, atmo, torchFlicker);
    // Subtle 1px contact shadow beneath the roach
    ctx.fillStyle = `rgba(5, 4, 4, ${(0.34 + light.total * 0.28).toFixed(3)})`;
    ctx.fillRect(cx - pw * 2, cy + Math.round(ph * 0.5), pw * 4, ph);

    const frameIdx = Math.floor(r.legPhase) & 1;
    const palette = {
      '1': shadeRgb([12, 7, 5], [26, 22, 20], [40, 22, 12], light),
      '2': shadeRgb([24, 14, 9], [52, 42, 36], [96, 54, 28], light),
      '3': shadeRgb([18, 10, 7], [38, 30, 26], [62, 34, 18], light),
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
      0.72 + light.total * 0.24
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
    const pScale = corridorPerspectiveScale(m.gy);
    // Choose a genuinely smaller pixel sprite deep in the corridor so mice shrink convincingly with distance
    const isFar = m.gy < 180;
    const isMid = !isFar && m.gy < 198;
    const frames = isFar ? MOUSE_FAR_FRAMES : isMid ? MOUSE_MID_FRAMES : MOUSE_FRAMES;
    const spriteScale = isFar
      ? Math.max(0.32, pScale * 0.96)
      : isMid
        ? Math.max(0.46, pScale * 0.92)
        : pScale * 0.88;

    const pw = Math.max(1, Math.round(cellW * spriteScale));
    const ph = Math.max(1, Math.round(cellH * spriteScale));
    const cx = Math.round(drawX + m.gx * cellW);
    const cy = Math.round(drawY + m.gy * cellH);

    const light = sceneLightAt(m.gx, m.gy, atmo, torchFlicker);

    // Crisp contact shadow on the stone slab (softens in deep shadow so it doesn't float)
    const shadowCols = isFar ? 3 : isMid ? 4 : 6;
    ctx.fillStyle = `rgba(5, 4, 4, ${(0.3 + light.total * 0.28).toFixed(3)})`;
    ctx.fillRect(cx - Math.round(pw * shadowCols * 0.5), cy + ph, pw * shadowCols, ph);

    const frameIdx = m.state === 'sniff' ? 0 : Math.floor(m.stepPhase) & 1;
    const sniffBob = m.state === 'sniff' && (Math.floor(m.stepPhase) & 1) ? -0.35 : 0;

    // Continuous shadow-to-torch/daylight fur shading so deep-shadow mice blend naturally into dark stone
    const palette = {
      '1': shadeRgb([21, 17, 15], [76, 72, 70], [92, 72, 54], light),
      '2': shadeRgb([34, 28, 25], [116, 110, 106], [156, 126, 94], light),
      '3': shadeRgb([26, 22, 19], [86, 80, 76], [124, 96, 74], light),
    };

    const alpha = clamp(0.62 + light.total * 0.36, 0.62, 0.96);

    drawBitmap(
      ctx,
      frames[frameIdx],
      palette,
      drawX,
      drawY,
      cellW,
      cellH,
      m.gx,
      m.gy + sniffBob,
      spriteScale,
      m.facingLeft,
      alpha
    );
  }

  private drawFly(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    cellW: number,
    cellH: number,
    f: FlyEntity,
    elapsed: number,
    atmo: TitleAtmosphere,
    torchFlicker: number
  ): void {
    const px = Math.round(drawX + f.gx * cellW);
    const py = Math.round(drawY + f.gy * cellH);
    const pw = Math.max(1, Math.round(cellW * 0.72));
    const ph = Math.max(1, Math.round(cellH * 0.72));
    const wingUp = Math.sin(elapsed * f.wingHz + f.phaseX) > 0;
    const light = sceneLightAt(f.gx, f.gy, atmo, torchFlicker);
    const glint = clamp(0.15 + light.total * 0.85, 0.15, 1);

    if (f.kind === 'gnat') {
      ctx.fillStyle = `rgba(34, 28, 22, ${(f.alpha * (0.55 + light.total * 0.35)).toFixed(3)})`;
      ctx.fillRect(px, py, pw, ph);
      if (wingUp && light.total > 0.18) {
        ctx.fillStyle = `rgba(218, 206, 182, ${(f.alpha * 0.36 * glint).toFixed(3)})`;
        ctx.fillRect(px, py - ph, pw, ph);
      }
      return;
    }

    // House fly: 2x1 tiny dark body + rapid translucent wing flicker catching light
    ctx.fillStyle = `rgba(24, 20, 17, ${(f.alpha * (0.68 + light.total * 0.25)).toFixed(3)})`;
    ctx.fillRect(px, py, pw * 2, ph);
    if (f.restTimer <= 0) {
      ctx.fillStyle = `rgba(210, 204, 192, ${(f.alpha * (wingUp ? 0.44 : 0.18) * glint).toFixed(3)})`;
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
    const scale = corridorPerspectiveScale(c.gy) * 1.18;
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
      const light = sceneLightAt(c.gx, c.gy, atmo, torchFlicker);
      sc.save();
      sc.globalCompositeOperation = 'source-atop';
      if (light.cool > light.warm && light.cool > 0.2) {
        sc.fillStyle = `rgba(176, 198, 228, ${(light.cool * 0.2).toFixed(3)})`;
        sc.fillRect(0, 15, 50, 6);
      } else if (light.warm > 0.22) {
        sc.fillStyle = `rgba(244, 174, 88, ${(light.warm * 0.24).toFixed(3)})`;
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
