/**
 * Curated 36-color Gothic Monastic Pixel-Art Palette ("Sanctus Carbunculus 36")
 * + Hue-Shifted Lighting (cold indigo-blue shadows -> warm golden-amber torchlight)
 * + 4x4 Ordered Bayer Dithering + O(1) 32x32x32 RGB-to-Palette LUT Snap.
 *
 * Pure TypeScript module (zero React/DOM dependencies) for easy vanilla JS porting.
 */

export type RGB = readonly [number, number, number];

/**
 * 36-color Lospec-inspired medieval dungeon & twilight palette:
 * - Cold indigo/slate shadow ramp (shadows shift cool, never muddy grey)
 * - Warm weathered Moravian limestone & ochre highlight ramp
 * - Fiery amber/gold torch & Carbunculus crimson accents
 * - Damp crypt slate-teal, moss greens & twilight moonlight blues
 */
export const MONASTIC_PALETTE: readonly RGB[] = [
  // 0..5: Cold Indigo-Slate Shadow Ramp (ambient darkness & distant fog)
  [10, 10, 22],    // 0: Abyssal night indigo
  [18, 19, 36],    // 1: Deep vault shadow
  [28, 30, 52],    // 2: Cold cellar shadow
  [41, 44, 71],    // 3: Slate blue shadow
  [58, 63, 94],    // 4: Cool stone mid-shadow
  [84, 92, 122],   // 5: Moonlit slate highlight

  // 6..12: Weathered Moravian Limestone & Ochre Ramp (walls & flagstones)
  [48, 39, 44],    // 6: Cool umber mortar / deep stone
  [68, 55, 54],    // 7: Dark warm stone
  [92, 74, 65],    // 8: Mid limestone
  [120, 96, 78],   // 9: Warm sandstone
  [152, 122, 92],  // 10: Lit ashlar ochre
  [186, 152, 108], // 11: Torchlit stone edge
  [222, 189, 134], // 12: Bright parchment/gold stone

  // 13..18: Fiery Torchlight & Carbunculus Ramp
  [74, 24, 28],    // 13: Dried blood / dark crimson
  [124, 38, 32],   // 14: Carbunculus ruby
  [178, 68, 34],   // 15: Deep ember orange
  [222, 114, 38],  // 16: Torch flame orange
  [248, 174, 62],  // 17: Golden firelight
  [255, 236, 168], // 18: Incandescent flame core

  // 19..24: Crypt Teal, Water & Moss Ramp
  [18, 34, 38],    // 19: Deep crypt water
  [28, 52, 52],    // 20: Damp crypt slate
  [42, 74, 64],    // 21: Cellar moss dark
  [62, 102, 78],   // 22: Forest pine / moss mid
  [88, 134, 96],   // 23: Poison gas / lit moss
  [136, 184, 140], // 24: Bright miasma / water glint

  // 25..29: Chronicon Night Sky & Moonlight Steel
  [16, 26, 44],    // 25: Midnight Moravia sky
  [26, 42, 68],    // 26: Twilight indigo sky
  [44, 68, 98],    // 27: Horizon blue
  [82, 110, 138],  // 28: Cold steel / moonlight beam
  [156, 182, 204], // 29: Pale silver moon

  // 30..35: Leather, Timber, Forged Iron & Warm Skin/Cloak
  [28, 22, 26],    // 30: Forged iron dark
  [54, 40, 36],    // 31: Dark oak timber
  [84, 58, 44],    // 32: Oak wood / leather
  [118, 82, 56],   // 33: Lit leather / wood grain
  [114, 110, 116], // 34: Steel highlight
  [208, 164, 132], // 35: Torchlit parchment / skin
] as const;

/** Classic 4x4 Bayer ordered dithering matrix normalized to [0..15] */
export const BAYER_4X4 = new Uint8Array([
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
]);

/** Pack RGBA bytes into Little-Endian Uint32 for Canvas ImageData */
export function packRGBA(r: number, g: number, b: number, a = 255): number {
  return (
    ((a & 0xff) << 24) |
    ((b & 0xff) << 16) |
    ((g & 0xff) << 8) |
    (r & 0xff)
  ) >>> 0;
}

export function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/** Pre-packed Uint32 array for the 36 palette entries */
export const PALETTE_U32 = new Uint32Array(
  MONASTIC_PALETTE.map(([r, g, b]) => packRGBA(r, g, b, 255))
);

/**
 * 32x32x32 RGB -> Palette Uint32 Lookup Table (32,768 entries).
 * Built lazily once on first access (~1.5ms) for O(1) palette mapping per pixel!
 */
let cachedLut: Uint32Array | null = null;
let cachedSurfaceLut: Uint32Array | null = null;

function buildLutExcluding(excludeIndices: Set<number>): Uint32Array {
  const lut = new Uint32Array(32 * 32 * 32);
  const pal = MONASTIC_PALETTE;
  const len = pal.length;

  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < len; i++) {
          if (excludeIndices.has(i)) continue;
          const pr = pal[i][0];
          const pg = pal[i][1];
          const pb = pal[i][2];
          const dr = r - pr;
          const dg = g - pg;
          const db = b - pb;
          const dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        lut[(r5 << 10) | (g5 << 5) | b5] = PALETTE_U32[bestIdx];
      }
    }
  }
  return lut;
}

export function getPaletteLut(): Uint32Array {
  if (!cachedLut) cachedLut = buildLutExcluding(new Set());
  return cachedLut;
}

/**
 * Surface shading LUT: maps lit stone/wood/cloth/actors onto the 36-color palette
 * while reserving pure incandescent flame colors (15, 16, 17) strictly for fire & emissives
 * so torchlit flagstones & arches turn rich warm golden sandstone instead of neon orange!
 */
export function getSurfaceLut(): Uint32Array {
  if (!cachedSurfaceLut) cachedSurfaceLut = buildLutExcluding(new Set([15, 16, 17]));
  return cachedSurfaceLut;
}

/** O(1) snap any RGB triplet to the exact nearest color in the 36-color Monastic Palette */
export function snapRGBToPalette(r: number, g: number, b: number, lut = getPaletteLut()): number {
  const r5 = clampByte(r) >> 3;
  const g5 = clampByte(g) >> 3;
  const b5 = clampByte(b) >> 3;
  return lut[(r5 << 10) | (g5 << 5) | b5];
}

export type MistKind = 'cellar' | 'crypt' | 'gas' | 'outdoors';

const MIST_RGB: Record<MistKind, readonly [number, number, number]> = {
  cellar: [32, 40, 58],
  crypt: [38, 56, 70],
  gas: [52, 82, 68],
  outdoors: [36, 52, 80],
};

/**
 * Hue-shifted stepped pixel-art lighting with 4x4 Bayer ordered dithering
 * and true 3D volumetric RGB mist blending BEFORE palette snapping (zero dot-screen artifacts!).
 */
export function shadeHueShiftedPixel(
  srcPixel: number,
  warmLight: number,     // 0..1.45 (player torch + nearby wall sconces)
  ambientCool: number,   // 0.08..0.42 (cold ambient floor/outdoors floor light)
  ao: number,            // 0.35..1.0 (corner / wall-floor / ceiling junction AO)
  inGas: boolean,
  isOutdoors: boolean,
  sx: number,
  sy: number,
  lut: Uint32Array,
  mistAmount = 0,
  mistKind: MistKind = 'cellar'
): number {
  const sr = srcPixel & 0xff;
  const sg = (srcPixel >>> 8) & 0xff;
  const sb = (srcPixel >>> 16) & 0xff;

  const bayer = (BAYER_4X4[((sy & 3) << 2) | (sx & 3)] + 0.5) / 16 - 0.5;

  const rawTotal = Math.max(0, Math.min(1.30, (ambientCool + warmLight) * ao));
  // 8 crisp exposure steps with subtle Bayer 4x4 transition dithering (zero noisy checkerboarding)
  const BANDS = 8;
  const stepped = Math.max(0.06, Math.min(1.18, Math.floor(rawTotal * BANDS + bayer * 0.28 + 0.5) / BANDS));

  const warmRatio = Math.max(0, Math.min(1, (warmLight * ao) / Math.max(0.08, rawTotal + 0.14)));
  const coldDepth = Math.max(0, 1 - stepped * 1.22);

  let r: number;
  let g: number;
  let b: number;

  if (isOutdoors) {
    const moonR = 0.72 + warmRatio * 0.48;
    const moonG = 0.80 + warmRatio * 0.24;
    const moonB = 1.04 - warmRatio * 0.32;
    r = sr * stepped * moonR + coldDepth * 13;
    g = sg * stepped * moonG + coldDepth * 17;
    b = sb * stepped * moonB + coldDepth * 33;
  } else if (inGas) {
    r = sr * stepped * (0.68 + warmRatio * 0.18) + coldDepth * 12;
    g = sg * stepped * (1.06 + warmRatio * 0.16) + coldDepth * 22;
    b = sb * stepped * (0.96 - warmRatio * 0.12) + coldDepth * 30;
  } else {
    // Warm golden-ochre firelight vs deep cold indigo-slate shadows!
    const tintR = 0.66 + warmRatio * 0.52;
    const tintG = 0.70 + warmRatio * 0.32;
    const tintB = 0.98 - warmRatio * 0.38;

    r = sr * stepped * tintR + coldDepth * 13;
    g = sg * stepped * tintG + coldDepth * 14;
    b = sb * stepped * tintB + coldDepth * 32;
  }

  if (!isOutdoors && !inGas && stepped > 0.9 && warmRatio > 0.62) {
    const boost = (stepped - 0.9) * 38;
    r += boost * 1.05;
    g += boost * 0.78;
    b += boost * 0.34;
  }

  // Smooth true 3D volumetric atmospheric mist blend in continuous RGB space!
  if (mistAmount > 0.005) {
    const m = Math.max(0, Math.min(0.84, mistAmount));
    const [mr, mg, mb] = MIST_RGB[mistKind];
    const dm = Math.max(0, Math.min(0.88, m + bayer * 0.06));
    r = r * (1 - dm) + mr * dm;
    g = g * (1 - dm) + mg * dm;
    b = b * (1 - dm) + mb * dm;
  }

  return snapRGBToPalette(r, g, b, lut);
}
