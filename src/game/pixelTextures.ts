/**
 * Unified Texel-Density Gothic Pixel-Art Texture Atlas (128x128 = ~53 px/m)
 * - Smaller, realistic medieval stonework (8 varied courses per wall — NO giant Lego blocks!)
 * - Exact matching texel density across walls (128px/cell), props (128px/cell),
 *   humanoid enemies (87px for 0.68 cell height) & wolf (56px for 0.44 cell height)!
 * - 3-Level Mipmaps (128 -> 64 -> 32) eliminating distance pixel shimmer/swimming
 * - 4 Cellar Wall Variants, 3 Crypt Wall Variants, 3 Floor Variants + Cobwebs/Chains/Moss/Rubble
 * - Clean, deliberate large-shape pixel art snapped to our 36-color Monastic Lospec Palette.
 *
 * Pure TypeScript (zero React dependencies) for easy vanilla JS porting.
 */

import {
  clampByte,
  getPaletteLut,
  packRGBA,
  PALETTE_U32,
  snapRGBToPalette,
} from './pixelPalette';

export const TEX_SIZE = 128;
export const TEX_MASK = TEX_SIZE - 1;
export const PROP_W = 96;
export const PROP_H = 128;

/** 5-level mipmap chain (128 -> 64 -> 32 -> 16 -> 8) eliminating distance shimmer completely */
export interface MipTexture {
  mip0: Uint32Array; // 128x128 (close: dist < 2.2)
  mip1: Uint32Array; // 64x64   (mid:   2.2 <= dist < 4.8)
  mip2: Uint32Array; // 32x32   (far:   4.8 <= dist < 8.5)
  mip3?: Uint32Array; // 16x16  (deep:  8.5 <= dist < 17)
  mip4?: Uint32Array; // 8x8    (horizon)
}

export interface PixelSprite {
  w: number;
  h: number;
  pixels: Uint32Array;
  /** Optional multi-frame idle/combat animation frames */
  frames?: Uint32Array[];
  /** Exact lowest non-transparent pixel row for zero-float ground contact */
  footBottomY: number;
}

export interface PixelAtlas {
  /** Backward-compatible primary 128x128 buffers */
  stoneWall: Uint32Array;
  stoneWallAlt: Uint32Array;
  ironGrate: Uint32Array;
  /** Mipmapped wall variants (4 cellar, 3 crypt) to break repetition */
  stoneWallVariants: MipTexture[];
  cryptWallVariants: MipTexture[];
  secretWall: MipTexture;
  bushWallVariants: MipTexture[];
  sealedDeep: MipTexture;
  ironGrateMip: MipTexture;
  doorOpenFrameMip: MipTexture;
  /** Mipmapped floor variants (3 cellar, 3 crypt, 2 forest) */
  stoneFloorVariants: MipTexture[];
  cryptFloorVariants: MipTexture[];
  waterFloor: MipTexture;
  gasFloor: MipTexture;
  forestFloorVariants: MipTexture[];
  hatchDownFloor: MipTexture;
  /** Mipmapped vaulted ceilings (darkest plane for instant spatial readability) */
  stoneCeil: MipTexture;
  cryptCeil: MipTexture;
  /** Unified texel-density 96x128 world props */
  props: {
    alcoveFull: PixelSprite;
    alcoveEmpty: PixelSprite;
    inscription: PixelSprite;
    hatchUp: PixelSprite;
    stairsDown: PixelSprite;
    stairsUp: PixelSprite;
    shrine: PixelSprite;
    sconce: PixelSprite;
    rubble: PixelSprite;
  };
}

function P(idx: number): number {
  return PALETTE_U32[idx];
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Downsample a square RGBA buffer by 2x, snapping opaque averages cleanly to the 36-color palette */
function downsample2x(src: Uint32Array, size: number, lut: Uint32Array, preserveAlpha = false): Uint32Array {
  const half = size >> 1;
  const out = new Uint32Array(half * half);
  for (let y = 0; y < half; y++) {
    const sy = y << 1;
    for (let x = 0; x < half; x++) {
      const sx = x << 1;
      const samples = [
        src[sy * size + sx],
        src[sy * size + sx + 1],
        src[(sy + 1) * size + sx],
        src[(sy + 1) * size + sx + 1],
      ];
      let r = 0;
      let g = 0;
      let b = 0;
      let opaque = 0;
      for (let i = 0; i < 4; i++) {
        if ((samples[i] >>> 24) >= 128) {
          r += samples[i] & 0xff;
          g += (samples[i] >>> 8) & 0xff;
          b += (samples[i] >>> 16) & 0xff;
          opaque++;
        }
      }
      if (opaque === 0 || (preserveAlpha && opaque < 2)) {
        out[y * half + x] = 0;
      } else {
        out[y * half + x] = snapRGBToPalette(r / opaque, g / opaque, b / opaque, lut);
      }
    }
  }
  return out;
}

export function buildMipTexture(mip0: Uint32Array, lut: Uint32Array, preserveAlpha = false): MipTexture {
  const mip1 = downsample2x(mip0, TEX_SIZE, lut, preserveAlpha);
  const mip2 = downsample2x(mip1, TEX_SIZE >> 1, lut, preserveAlpha);
  const mip3 = downsample2x(mip2, TEX_SIZE >> 2, lut, preserveAlpha);
  const mip4 = downsample2x(mip3, TEX_SIZE >> 3, lut, preserveAlpha);
  return { mip0, mip1, mip2, mip3, mip4 };
}

/** Sample a MipTexture at exact mip level chosen by ray distance (ZERO distance shimmer!) */
export function sampleMip(tex: MipTexture, u: number, v: number, dist: number): number {
  if (dist < 2.2) {
    const tx = (u * 128) & 127;
    const ty = (v * 128) & 127;
    return tex.mip0[(ty << 7) | tx];
  }
  if (dist < 4.8) {
    const tx = (u * 64) & 63;
    const ty = (v * 64) & 63;
    return tex.mip1[(ty << 6) | tx];
  }
  if (dist < 8.5) {
    const tx = (u * 32) & 31;
    const ty = (v * 32) & 31;
    return tex.mip2[(ty << 5) | tx];
  }
  if (dist < 17 && tex.mip3) {
    const tx = (u * 16) & 15;
    const ty = (v * 16) & 15;
    return tex.mip3[(ty << 4) | tx];
  }
  if (tex.mip4) {
    const tx = (u * 8) & 7;
    const ty = (v * 8) & 7;
    return tex.mip4[(ty << 3) | tx];
  }
  const tx = (u * 32) & 31;
  const ty = (v * 32) & 31;
  return tex.mip2[(ty << 5) | tx];
}

/* ── 128×128 Smaller-Stone Realistic Medieval Gothic Masonry ───────────────── */

interface WallPaletteIdx {
  mortar: number;
  deepShadow: number;
  dark: number;
  mid: number;
  light: number;
  highlight: number;
  coolAccent: number;
  mossDark: number;
  mossMid: number;
}

// Unified stone base so lighting drives the dramatic cold-indigo vs warm-gold contrast!
const CELLAR_WALL_PAL: WallPaletteIdx = {
  mortar: 1,
  deepShadow: 2,
  dark: 6,
  mid: 7,
  light: 8,
  highlight: 10,
  coolAccent: 7,
  mossDark: 21,
  mossMid: 22,
};

const CRYPT_WALL_PAL: WallPaletteIdx = {
  mortar: 0,
  deepShadow: 1,
  dark: 6,
  mid: 7,
  light: 8,
  highlight: 10,
  coolAccent: 7,
  mossDark: 21,
  mossMid: 23,
};

type WallVariantKind = 'clean' | 'moss' | 'crack_web' | 'pilaster_chain' | 'secret';

/**
 * 128x128 Smaller-Stone Gothic Masonry:
 * - 8 realistic varied stone courses (each stone ~14px tall x 20..30px wide — NO giant Lego blocks!)
 * - Clean deliberate chisel bevels & varied warm/cool limestone hues (zero random static!)
 * - Baked cornice shadow & damp floor plinth AO
 * - 4 distinct variants: clean, mossy damp plinth, cracked + cobweb, Gothic pilaster + hanging chain
 */
function buildGothicWall128(pal: WallPaletteIdx, variant: WallVariantKind, seed: number): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  // Top carved cornice [0..10], 7 smaller medieval ashlar courses [11..114], damp base plinth [115..127]
  const courseY = [0, 11, 25, 40, 54, 69, 84, 99, 115, 128];
  const blockW = [16, 26, 21, 32, 22, 28, 20, 26, 32];
  const blockOff = [0, 7, 16, 4, 19, 11, 24, 9, 0];

  for (let y = 0; y < TEX_SIZE; y++) {
    let cIdx = 0;
    for (let i = 0; i < courseY.length - 1; i++) {
      if (y >= courseY[i] && y < courseY[i + 1]) {
        cIdx = i;
        break;
      }
    }
    const cTop = courseY[cIdx];
    const cBot = courseY[cIdx + 1];
    const ly = y - cTop;
    const cH = cBot - cTop;
    const bW = blockW[cIdx];
    const off = blockOff[cIdx];

    for (let x = 0; x < TEX_SIZE; x++) {
      const sx = (x + off) & TEX_MASK;
      const col = Math.floor(sx / bW);
      const lx = sx - col * bW;
      const actualW = Math.min(bW, TEX_SIZE - col * bW);
      const bHash = hash2(col + cIdx * 11, cIdx * 23, seed);
      const bHash2 = hash2(col * 3 + cIdx * 7, cIdx * 17, seed + 41);

      let color = P(pal.mid);

      // 1. Carved upper Gothic cornice + dentil molding + ceiling AO
      if (cIdx === 0) {
        if (y === 0 || y === 1 || y === 10) color = P(pal.mortar);
        else if (y === 2 || y === 9) color = P(pal.deepShadow);
        else if (y >= 4 && y <= 7) {
          const dentil = (x & 7) < 2;
          color = dentil ? P(pal.dark) : y === 4 ? P(pal.highlight) : P(pal.light);
        } else {
          color = P(pal.mid);
        }
      }
      // 2. Heavy damp lower stone plinth + strong floor-junction AO
      else if (cIdx === 8) {
        if (y === 115) color = P(pal.highlight);
        else if (y === 116) color = P(pal.light);
        else if (y >= 125 || lx <= 1) color = P(pal.mortar);
        else if (y >= 122) color = P(pal.deepShadow);
        else color = P(pal.dark);
      }
      // 3. Smaller varied medieval masonry stones (clean large shapes, zero speckle noise!)
      else {
        const isMortar = ly === 0 || lx === 0 || (ly === 1 && bHash > 0.8 && (lx & 3) === 0);
        if (isMortar) {
          color = P(pal.mortar);
        } else {
          // Mix warm limestone & cool slate-grey blocks so walls aren't flat ochre!
          const faceIdx =
            bHash < 0.20
              ? pal.coolAccent
              : bHash < 0.42
              ? pal.dark
              : bHash > 0.78
              ? pal.light
              : pal.mid;
          color = P(faceIdx);

          // Subtle chiseled top/left catch-light & bottom/right drop bevel
          if (ly === 1 || lx === 1) {
            color = P(
              faceIdx === pal.coolAccent
                ? 5
                : faceIdx === pal.dark
                ? pal.mid
                : faceIdx === pal.mid
                ? pal.light
                : pal.highlight
            );
          } else if (ly === cH - 1 || lx === actualW - 1) {
            color = P(faceIdx === pal.light ? pal.mid : pal.deepShadow);
          } else if (ly === cH - 2 && bHash2 > 0.5) {
            color = P(pal.dark);
          }

          // Subtle weathered horizontal chisel band on occasional stone (clean, not noise)
          if (bHash2 > 0.72 && ly === (cH >> 1) && lx > 4 && lx < actualW - 4) {
            color = P(faceIdx === pal.light ? pal.mid : pal.dark);
          }
        }
      }

      buf[y * TEX_SIZE + x] = color;
    }
  }

  // Variant 1: Creeping cellar moss + damp plinth moisture patches
  if (variant === 'moss') {
    const patches = [
      { cx: 22, cy: 114, rx: 18, ry: 11 },
      { cx: 88, cy: 118, rx: 22, ry: 10 },
      { cx: 56, cy: 84, rx: 11, ry: 5 },
      { cx: 108, cy: 54, rx: 9, ry: 4 },
      { cx: 14, cy: 69, rx: 8, ry: 4 },
    ];
    for (const p of patches) {
      for (let dy = -p.ry; dy <= p.ry; dy++) {
        for (let dx = -p.rx; dx <= p.rx; dx++) {
          const d = (dx * dx) / (p.rx * p.rx) + (dy * dy) / (p.ry * p.ry);
          if (d <= 0.9) {
            const px = (p.cx + dx + TEX_SIZE) & TEX_MASK;
            const py = Math.max(11, Math.min(TEX_SIZE - 1, p.cy + dy));
            buf[py * TEX_SIZE + px] = dy < -1 ? P(pal.mossMid) : P(pal.mossDark);
          }
        }
      }
    }
  }

  // Variant 2: Clean jagged stone fracture + missing mortar recess + crisp corner cobweb
  if (variant === 'crack_web') {
    const crackPts: [number, number][] = [];
    let cx = 68;
    for (let cy = 38; cy <= 78; cy++) {
      if (cy % 5 === 0) cx += cy < 58 ? 1 : -1;
      crackPts.push([cx, cy]);
      if (cy === 54) {
        crackPts.push([cx + 1, cy + 1], [cx + 2, cy + 2], [cx + 3, cy + 2], [cx + 4, cy + 3]);
      }
    }
    for (const [x, y] of crackPts) {
      buf[y * TEX_SIZE + x] = P(pal.mortar);
      if (x + 1 < TEX_SIZE) buf[y * TEX_SIZE + (x + 1)] = P(pal.highlight);
    }
    // Crisp silver-slate cobweb tucked into upper-left cornice corner
    const webCol = P(5);
    for (let i = 0; i < 28; i++) {
      buf[(11 + i) * TEX_SIZE + (1 + Math.floor(i * 0.28))] = webCol;
      buf[(11 + Math.floor(i * 0.68)) * TEX_SIZE + (1 + Math.floor(i * 0.72))] = webCol;
      buf[(11 + Math.floor(i * 0.25)) * TEX_SIZE + (1 + i)] = webCol;
    }
    for (const rad of [10, 18, 25]) {
      for (let a = 0; a <= 16; a++) {
        const t = a / 16;
        const wx = 1 + Math.round(Math.cos(t * Math.PI * 0.5) * rad);
        const wy = 11 + Math.round(Math.sin(t * Math.PI * 0.5) * rad);
        buf[wy * TEX_SIZE + wx] = webCol;
      }
    }
  }

  // Variant 3: Carved coursed Gothic stone pilasters + forged iron wall ring & hanging iron chain
  if (variant === 'pilaster_chain') {
    for (let y = 0; y < TEX_SIZE; y++) {
      const seam = y % 18 === 0;
      const isCap = y >= 11 && y <= 17;
      for (let side = 0; side < 2; side++) {
        for (let k = 0; k < 8; k++) {
          const x = side === 0 ? k : TEX_SIZE - 1 - k;
          let col = P(pal.mid);
          if (seam) col = P(pal.mortar);
          else if (k === 7) col = P(pal.mortar);
          else if (k === 6 || (isCap && k >= 4)) col = P(pal.highlight);
          else if (k >= 4) col = P(pal.light);
          else if (k <= 1) col = P(pal.deepShadow);
          buf[y * TEX_SIZE + x] = col;
        }
      }
    }
    // Forged iron mounting plate & ring at (64, 46) + hanging iron chain
    for (let y = 38; y <= 46; y++) {
      for (let x = 61; x <= 67; x++) {
        buf[y * TEX_SIZE + x] = x === 61 || y === 38 ? P(34) : P(30);
      }
    }
    for (let y = 47; y <= 92; y++) {
      const ph = y % 6;
      if (ph < 3) {
        buf[y * TEX_SIZE + 63] = P(34);
        buf[y * TEX_SIZE + 64] = P(30);
      } else {
        buf[y * TEX_SIZE + 62] = P(34);
        buf[y * TEX_SIZE + 65] = P(30);
        if (ph === 3 || ph === 5) {
          buf[y * TEX_SIZE + 63] = P(30);
          buf[y * TEX_SIZE + 64] = P(30);
        }
      }
    }
  }

  // Secret wall: subtly protruding ochre-edged brick with hollow dark shadow gap
  if (variant === 'secret') {
    for (let y = 55; y <= 68; y++) {
      for (let x = 44; x <= 74; x++) {
        if (y === 55 || x === 44) buf[y * TEX_SIZE + x] = P(12);
        else if (y === 68 || x === 74) buf[y * TEX_SIZE + x] = P(0);
        else if (y === 56) buf[y * TEX_SIZE + x] = P(11);
      }
    }
  }

  return buf;
}

/** 128x128 Moravian Twilight Hawthorn Thicket + Low Mossy Monastery Stone Wall (2 variants) */
function buildBushWall128(variant: number): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  buf.fill(P(19));

  // Low weathered stone monastery boundary wall at base (y: 96..127)
  for (let y = 96; y < TEX_SIZE; y++) {
    const r = (y - 96) >> 3;
    const ly = (y - 96) & 7;
    const off = (r & 1) ? 10 : 0;
    for (let x = 0; x < TEX_SIZE; x++) {
      const lx = (x + off) % 20;
      if (y === 96 || y === 97) buf[y * TEX_SIZE + x] = P(5);
      else if (ly === 0 || lx === 0) buf[y * TEX_SIZE + x] = P(1);
      else if (ly === 1 || lx === 1) buf[y * TEX_SIZE + x] = P(4);
      else buf[y * TEX_SIZE + x] = P(3);
    }
  }

  // Gnarled dark oak trunks
  const trunks = variant === 0 ? [18, 58, 98] : [10, 48, 86, 114];
  for (const tx of trunks) {
    for (let y = 0; y < 104; y++) {
      const sway = Math.round(Math.sin(y * 0.08 + tx) * 4);
      const bx = (tx + sway + TEX_SIZE) & TEX_MASK;
      const w = y > 74 ? 7 : 5;
      for (let dx = 0; dx < w; dx++) {
        const px = (bx + dx) & TEX_MASK;
        buf[y * TEX_SIZE + px] = dx === 0 ? P(32) : dx === w - 1 ? P(30) : P(31);
      }
    }
  }

  // Clean layered foliage clusters (zero static noise!)
  for (let i = 0; i < 96; i++) {
    const cx = Math.floor(hash2(i, 3, 211 + variant * 17) * TEX_SIZE);
    const cy = Math.floor(hash2(i, 9, 211 + variant * 17) * 102);
    const rx = 7 + Math.floor(hash2(i, 13, 211 + variant * 17) * 9);
    const ry = 5 + Math.floor(hash2(i, 19, 211 + variant * 17) * 7);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d <= 0.94) {
          const px = (cx + dx + TEX_SIZE) & TEX_MASK;
          const py = Math.max(0, Math.min(106, cy + dy));
          buf[py * TEX_SIZE + px] = dy < -2 ? P(23) : dy <= 2 ? P(22) : P(21);
        }
      }
    }
  }
  return buf;
}

/** 128x128 Heavy Oak & Forged-Iron Sealed Carbunculus Portal */
function buildSealedDeep128(baseWall: Uint32Array): Uint32Array {
  const buf = new Uint32Array(baseWall);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const dxC = Math.abs(x - 64);
      const archHalf = y < 44 ? Math.max(0, 44 - Math.floor((44 - y) * 1.15)) : 44;
      const inPortal = y >= 14 && dxC <= archHalf;
      const inFrame = y >= 8 && dxC <= archHalf + 8 && !inPortal;

      if (inFrame) {
        buf[y * TEX_SIZE + x] =
          dxC <= archHalf + 2 ? P(10) : dxC >= archHalf + 7 ? P(1) : y % 14 === 0 ? P(1) : P(7);
      } else if (inPortal) {
        const seam = dxC <= 1 || (x - 20) % 14 === 0;
        const strap = (y >= 38 && y <= 44) || (y >= 92 && y <= 98);
        const rivet = strap && x % 14 === 6 && (y === 41 || y === 95);
        if (rivet) buf[y * TEX_SIZE + x] = P(12);
        else if (strap) buf[y * TEX_SIZE + x] = y === 38 || y === 92 ? P(34) : P(30);
        else if (seam) buf[y * TEX_SIZE + x] = P(0);
        else buf[y * TEX_SIZE + x] = ((x + (y >> 2)) & 3) === 0 ? P(31) : P(32);
      }

      const d = Math.hypot(x - 64, y - 68);
      if (d <= 8.5) {
        buf[y * TEX_SIZE + x] = d < 3.5 ? P(18) : d < 6.0 ? P(16) : P(14);
      } else if (d <= 12.5 && d >= 9.5) {
        buf[y * TEX_SIZE + x] = P(17);
      }
    }
  }
  return buf;
}

/** 128x128 Gothic Pointed-Arch Wrought-Iron Grate with Sculpted Riveted Dark-Iron Lockplate */
function buildGothicGrate128(open: boolean): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const dxC = Math.abs(x - 64);
      const archHalf = y < 38 ? Math.max(12, Math.floor(48 - ((38 - y) * (38 - y)) / 36)) : 48;
      const inOpening = y >= 12 && dxC < archHalf;

      if (!inOpening) {
        const inner = dxC <= archHalf + 3 || (y >= 9 && y <= 13 && dxC <= archHalf + 4);
        const angle = Math.atan2(y - 38, x - 64);
        const voussoir = y < 44 && Math.abs(((angle * 7) % 1 + 1) % 1 - 0.5) < 0.04;
        buf[y * TEX_SIZE + x] = voussoir ? P(1) : inner ? P(8) : y % 16 === 0 ? P(1) : P(7);
        continue;
      }

      if (!open) {
        const relX = x - 16;
        const barMod = ((relX % 14) + 14) % 14;
        const isVertBar = barMod >= 5 && barMod <= 8;
        const isCrossBar = (y >= 42 && y <= 46) || (y >= 92 && y <= 96);
        const isLock = x >= 84 && x <= 99 && y >= 61 && y <= 82;

        if (isLock) {
          const kdx = x - 91.5;
          const kdy = y - 69.5;
          const isKeyhole = (Math.abs(kdx) <= 1.2 && y >= 70 && y <= 76) || kdx * kdx + kdy * kdy <= 4.2;
          const isBrass = !isKeyhole && ((Math.abs(kdx) <= 2.4 && y >= 69 && y <= 77) || kdx * kdx + kdy * kdy <= 9.2);
          const isRivet = (x === 86 || x === 87 || x === 96 || x === 97) && (y === 63 || y === 64 || y === 79 || y === 80);
          if (isKeyhole) buf[y * TEX_SIZE + x] = P(0);
          else if (isBrass) buf[y * TEX_SIZE + x] = P(11);
          else if (isRivet) buf[y * TEX_SIZE + x] = x === 86 || x === 96 ? P(34) : P(1);
          else if (x === 84 || y === 61) buf[y * TEX_SIZE + x] = P(34);
          else if (x === 99 || y === 82) buf[y * TEX_SIZE + x] = P(0);
          else buf[y * TEX_SIZE + x] = P(30);
        } else if (isVertBar || isCrossBar) {
          const hi = barMod === 5 || y === 42 || y === 92;
          const sh = barMod === 8 || y === 46 || y === 96;
          buf[y * TEX_SIZE + x] = hi ? P(34) : sh ? P(0) : P(30);
        }
      } else if (x >= 16 && x <= 28) {
        if (x === 18 || x === 19 || x === 24 || x === 25 || y === 44 || y === 94) {
          buf[y * TEX_SIZE + x] = x === 18 || x === 24 ? P(34) : P(30);
        }
      }
    }
  }
  return buf;
}

/* ── 128×128 Smaller Flagstone Floors & Vaulted Ceilings (Value Separation!) ── */

/**
 * Smaller realistic monastic flagstones (6 rows per tile instead of 2 giant slabs!)
 * Clearer value than walls & ceiling so the walking path reads instantly!
 */
function buildFlagstones128(
  mortarIdx: number,
  coolIdx: number,
  darkIdx: number,
  midIdx: number,
  lightIdx: number,
  mossIdx: number,
  variant: 0 | 1 | 2,
  seed: number
): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  const rowH = 21;
  for (let y = 0; y < TEX_SIZE; y++) {
    const rIdx = Math.floor(y / rowH);
    const ly = y - rIdx * rowH;
    const off = (rIdx & 1) ? 14 : 0;
    const slabW = (rIdx & 1) ? 26 : 22;

    for (let x = 0; x < TEX_SIZE; x++) {
      const sx = (x + off) & TEX_MASK;
      const cIdx = Math.floor(sx / slabW);
      const lx = sx - cIdx * slabW;
      const wMax = Math.min(slabW, TEX_SIZE - cIdx * slabW);
      const bHash = hash2(cIdx * 7 + rIdx * 17, rIdx * 29, seed);

      let col: number;
      if (lx === 0 || ly === 0) {
        col = P(mortarIdx);
      } else {
        const base =
          bHash < 0.18 ? coolIdx : bHash < 0.42 ? darkIdx : bHash > 0.74 ? lightIdx : midIdx;
        col = P(base);
        if (lx === 1 || ly === 1) col = P(lightIdx);
        else if (lx === wMax - 1 || ly === rowH - 1) col = P(darkIdx);
      }
      buf[y * TEX_SIZE + x] = col;
    }
  }

  if (variant === 1) {
    // Moss hugging flagstone seams
    for (const [cx, cy] of [[28, 21], [86, 63], [44, 105]]) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
          if (Math.hypot(dx * 0.5, dy) < 3.8) {
            const px = (cx + dx + TEX_SIZE) & TEX_MASK;
            const py = (cy + dy + TEX_SIZE) & TEX_MASK;
            buf[py * TEX_SIZE + px] = P(mossIdx);
          }
        }
      }
    }
  } else if (variant === 2) {
    // Cracked slab + small bleached cellar bone & pebbles
    for (let i = 0; i < 16; i++) {
      buf[(44 + i) * TEX_SIZE + (46 + (i >> 1))] = P(mortarIdx);
    }
    // Bleached small bone
    for (let x = 84; x <= 96; x++) {
      buf[78 * TEX_SIZE + x] = P(12);
      buf[79 * TEX_SIZE + x] = P(11);
    }
    buf[77 * TEX_SIZE + 84] = P(12);
    buf[80 * TEX_SIZE + 84] = P(12);
    buf[77 * TEX_SIZE + 96] = P(12);
    buf[80 * TEX_SIZE + 96] = P(12);
  }
  return buf;
}

function buildWaterFloor128(): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const wave = Math.sin((x / 128) * Math.PI * 3 + Math.cos((y / 128) * Math.PI * 2));
      buf[y * TEX_SIZE + x] = wave > 0.74 ? P(28) : wave > 0.15 ? P(20) : P(19);
    }
  }
  return buf;
}

function buildGasFloor128(baseCrypt: Uint32Array): Uint32Array {
  const buf = new Uint32Array(baseCrypt);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const w = Math.sin((x + y * 0.5) * 0.14) + Math.cos((x - y) * 0.11);
      if (w > 1.05) buf[y * TEX_SIZE + x] = P(24);
      else if (w > 0.45) buf[y * TEX_SIZE + x] = P(23);
    }
  }
  return buf;
}

function buildForestFloor128(variant: 0 | 1): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const distCenter = Math.abs(x - 64);
      const n = Math.sin(x * 0.14 + y * 0.08) * Math.cos(y * 0.12 - x * 0.07);
      if (distCenter < 26 + n * 7) {
        buf[y * TEX_SIZE + x] = n > 0.35 ? P(8) : P(7);
      } else if (distCenter < 40 + n * 6) {
        buf[y * TEX_SIZE + x] = P(6);
      } else {
        buf[y * TEX_SIZE + x] = n > 0.2 ? P(22) : P(21);
      }
    }
  }
  if (variant === 1) {
    // Stepping stones along cemetery track
    for (const [cx, cy] of [[60, 38], [68, 92]]) {
      for (let dy = -7; dy <= 7; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
          if (Math.hypot(dx * 0.75, dy) < 6.8) {
            buf[(cy + dy) * TEX_SIZE + (cx + dx)] = dy < -1 ? P(9) : P(8);
          }
        }
      }
    }
  }
  return buf;
}

function buildHatchDownFloor128(baseForest: Uint32Array): Uint32Array {
  const buf = new Uint32Array(baseForest);
  for (let y = 24; y <= 104; y++) {
    for (let x = 24; x <= 104; x++) {
      const frame = x <= 28 || x >= 100 || y <= 28 || y >= 100;
      const seam = (y - 24) % 16 === 0;
      const band = (x >= 36 && x <= 42) || (x >= 86 && x <= 92);
      const ring = Math.abs(Math.hypot(x - 64, y - 64) - 10) < 2.2;
      if (ring) buf[y * TEX_SIZE + x] = P(17);
      else if (frame) buf[y * TEX_SIZE + x] = P(30);
      else if (band) buf[y * TEX_SIZE + x] = x === 36 || x === 86 ? P(34) : P(30);
      else if (seam) buf[y * TEX_SIZE + x] = P(0);
      else buf[y * TEX_SIZE + x] = P(32);
    }
  }
  return buf;
}

/** 128x128 Gothic Ribbed Groin-Vault Ceiling (DARKEST plane for clear Floor > Wall > Ceiling contrast!) */
function buildVaultCeiling128(webDark: number, webMid: number, ribCol: number, bossCol: number): Uint32Array {
  const buf = new Uint32Array(TEX_SIZE * TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const dx = x - 64;
      const dy = y - 64;
      const dC = Math.hypot(dx, dy);
      const d1 = Math.abs(x - y) * 0.72;
      const d2 = Math.abs(x + y - 127) * 0.72;
      const dE = Math.min(x, y, 127 - x, 127 - y);
      const rib = Math.min(d1, d2, dE);

      if (dC <= 11) {
        buf[y * TEX_SIZE + x] = dC <= 6.5 ? P(bossCol) : P(ribCol);
      } else if (rib < 6.2) {
        buf[y * TEX_SIZE + x] = rib < 2.5 ? P(ribCol) : P(webMid);
      } else {
        const mortar = (x & 15) === 0 || (y & 15) === 0;
        buf[y * TEX_SIZE + x] = mortar ? P(0) : dC < 44 ? P(webMid) : P(webDark);
      }
    }
  }
  return buf;
}

/* ── Unified Texel-Density 96×128 Crisp Pixel-Art World Props ──────────────── */

function createPropCanvas() {
  const pixels = new Uint32Array(PROP_W * PROP_H);
  const px = (x: number, y: number, col: number) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= PROP_W || iy < 0 || iy >= PROP_H) return;
    pixels[iy * PROP_W + ix] = col;
  };
  const rect = (x0: number, y0: number, w: number, h: number, col: number) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) px(x, y, col);
    }
  };
  const bevelBox = (x0: number, y0: number, w: number, h: number, dark: number, mid: number, hi: number) => {
    rect(x0, y0, w, h, P(mid));
    rect(x0, y0, w, 2, P(hi));
    rect(x0, y0, 2, h, P(hi));
    rect(x0, y0 + h - 2, w, 2, P(dark));
    rect(x0 + w - 2, y0, 2, h, P(dark));
  };
  const finish = (extraFrames?: Uint32Array[]): PixelSprite => {
    let footBottomY = PROP_H - 1;
    outer: for (let y = PROP_H - 1; y >= 0; y--) {
      for (let x = 0; x < PROP_W; x++) {
        if ((pixels[y * PROP_W + x] >>> 24) > 20) {
          footBottomY = y;
          break outer;
        }
      }
    }
    return { w: PROP_W, h: PROP_H, pixels, frames: extraFrames, footBottomY };
  };
  return { pixels, px, rect, bevelBox, finish };
}

function buildAlcoveProp(hasLoot: boolean): PixelSprite {
  const g = createPropCanvas();
  g.bevelBox(18, 114, 60, 10, 1, 7, 10);
  g.bevelBox(24, 86, 48, 28, 1, 8, 11);
  g.rect(34, 92, 28, 18, P(2));
  g.bevelBox(20, 80, 56, 7, 1, 9, 12);

  if (hasLoot) {
    g.bevelBox(28, 60, 40, 20, 30, 32, 33);
    g.bevelBox(30, 54, 36, 7, 31, 33, 12);
    g.rect(34, 54, 4, 26, P(17));
    g.rect(58, 54, 4, 26, P(17));
    g.bevelBox(44, 62, 8, 9, 15, 17, 18);
    g.rect(47, 65, 2, 4, P(0));
    g.bevelBox(68, 72, 10, 8, 9, 12, 18);
    g.rect(72, 74, 3, 3, P(14));
  }
  return g.finish();
}

function buildInscriptionProp(): PixelSprite {
  const g = createPropCanvas();
  g.bevelBox(28, 114, 40, 10, 1, 7, 10);
  g.bevelBox(36, 82, 24, 32, 1, 8, 11);
  for (let y = 32; y <= 84; y++) {
    const hw = y < 48 ? Math.floor(14 + ((y - 32) / 16) * 18) : 32;
    for (let x = 48 - hw; x <= 48 + hw; x++) {
      const border = x <= 48 - hw + 2 || x >= 48 + hw - 2 || y >= 82 || y <= 34;
      g.px(x, y, border ? P(11) : P(8));
    }
  }
  for (let row = 0; row < 5; row++) {
    g.rect(24, 46 + row * 7, 48, 2, P(12));
    g.rect(24, 48 + row * 7, 48, 1, P(1));
  }
  g.bevelBox(66, 74, 6, 9, 9, 12, 18);
  g.rect(68, 70, 2, 4, P(18));
  g.rect(67, 71, 4, 3, P(17));
  return g.finish();
}

function buildHatchUpProp(): PixelSprite {
  const g = createPropCanvas();
  for (let y = 0; y < 116; y++) {
    const hw = Math.floor(14 + (y / 116) * 18);
    for (let x = 48 - hw; x <= 48 + hw; x++) {
      if (((x + y) & 1) === 0 && Math.abs(x - 48) < hw - 2) {
        g.px(x, y, packRGBA(156, 182, 204, 115));
      }
    }
  }
  g.bevelBox(28, 4, 7, 120, 30, 32, 33);
  g.bevelBox(61, 4, 7, 120, 30, 32, 33);
  for (let i = 0; i < 8; i++) {
    g.bevelBox(34, 14 + i * 14, 28, 4, 30, 33, 12);
  }
  return g.finish();
}

function buildStairsProp(down: boolean): PixelSprite {
  const g = createPropCanvas();
  g.bevelBox(12, 36, 10, 88, 1, 8, 11);
  g.bevelBox(74, 36, 10, 88, 1, 8, 11);
  for (let i = 0; i < 8; i++) {
    const w = 52 - i * 4;
    const x0 = Math.floor((PROP_W - w) / 2);
    const y0 = down ? 56 + i * 8 : 114 - i * 8;
    const hi = down ? Math.max(7, 11 - (i >> 1)) : Math.min(11, 7 + (i >> 1));
    g.bevelBox(x0, y0, w, 8, 1, Math.max(6, hi - 1), hi);
  }
  return g.finish();
}

function buildShrineProp(): PixelSprite {
  const g = createPropCanvas();
  g.bevelBox(20, 114, 56, 10, 1, 4, 5);
  g.bevelBox(26, 104, 44, 10, 1, 4, 5);
  g.rect(22, 114, 12, 4, P(22));
  g.rect(62, 114, 12, 4, P(22));
  g.bevelBox(38, 50, 20, 54, 2, 4, 5);
  g.rect(40, 68, 16, 2, P(1));
  g.rect(40, 88, 16, 2, P(1));
  g.bevelBox(32, 44, 32, 6, 2, 5, 29);
  g.bevelBox(30, 22, 36, 22, 2, 4, 5);
  for (let y = 12; y < 22; y++) {
    const hw = Math.floor(4 + ((y - 12) / 10) * 18);
    g.bevelBox(48 - hw, y, hw * 2, 2, 1, 4, 5);
  }
  g.rect(38, 26, 20, 16, P(13));
  g.rect(42, 30, 12, 12, P(16));
  g.rect(44, 31, 8, 9, P(17));
  g.rect(46, 33, 4, 6, P(18));
  g.rect(46, 2, 4, 11, P(17));
  g.rect(40, 6, 16, 3, P(17));
  return g.finish();
}

/** 2-frame animated wall-mounted iron torch sconce prop (sculpted tapered medieval flame!) */
function buildSconceProp(): PixelSprite {
  const makeFrame = (flicker: 0 | 1): Uint32Array => {
    const g = createPropCanvas();
    // Forged iron wall ring, tapered cup & downward spike
    g.bevelBox(44, 62, 8, 18, 0, 30, 34);
    g.bevelBox(46, 80, 4, 12, 0, 30, 34);
    g.bevelBox(40, 52, 16, 10, 0, 30, 34);
    // Iron rim bars & glowing coal bed
    g.rect(41, 49, 14, 4, P(15));
    g.rect(42, 52, 2, 8, P(34));
    g.rect(52, 52, 2, 8, P(0));
    // Sculpted tapered teardrop flickering flame (zero boxy rectangles!)
    const fH = 26;
    const baseY = 50;
    for (let fy = 0; fy < fH; fy++) {
      const frac = fy / fH;
      const sway = Math.round(Math.sin(frac * 4.2 + flicker * 2.2) * (2.6 * frac));
      const halfW = Math.max(1, Math.round(Math.pow(Math.sin(frac * Math.PI), 0.7) * 7.5 * (1 - frac * 0.35)));
      const py = baseY - fy;
      for (let dx = -halfW; dx <= halfW; dx++) {
        const nd = Math.abs(dx) / Math.max(1, halfW);
        const heat = (1 - nd * 0.72) * (1 - frac * 0.58);
        const col = heat > 0.68 ? P(18) : heat > 0.42 ? P(17) : heat > 0.2 ? P(16) : P(15);
        g.px(48 + sway + dx, py, col);
      }
    }
    return g.pixels;
  };
  const f0 = makeFrame(0);
  const f1 = makeFrame(1);
  return { w: PROP_W, h: PROP_H, pixels: f0, frames: [f0, f1], footBottomY: 92 };
}

/** Scattered stone rubble & cellar skull/bones cluster */
function buildRubbleProp(): PixelSprite {
  const g = createPropCanvas();
  g.bevelBox(20, 112, 22, 12, 1, 7, 10);
  g.bevelBox(38, 116, 24, 8, 1, 8, 11);
  g.bevelBox(58, 110, 16, 14, 1, 6, 9);
  g.bevelBox(28, 104, 16, 10, 1, 8, 11);
  g.bevelBox(48, 106, 10, 8, 9, 12, 18);
  g.rect(50, 110, 2, 2, P(1));
  g.rect(54, 110, 2, 2, P(1));
  return g.finish();
}

export function buildPixelAtlas(): PixelAtlas {
  const lut = getPaletteLut();

  const cellar0 = buildGothicWall128(CELLAR_WALL_PAL, 'clean', 19);
  const cellar1 = buildGothicWall128(CELLAR_WALL_PAL, 'moss', 37);
  const cellar2 = buildGothicWall128(CELLAR_WALL_PAL, 'crack_web', 53);
  const cellar3 = buildGothicWall128(CELLAR_WALL_PAL, 'pilaster_chain', 71);

  const crypt0 = buildGothicWall128(CRYPT_WALL_PAL, 'clean', 97);
  const crypt1 = buildGothicWall128(CRYPT_WALL_PAL, 'moss', 113);
  const crypt2 = buildGothicWall128(CRYPT_WALL_PAL, 'pilaster_chain', 131);

  const secretRaw = buildGothicWall128(CELLAR_WALL_PAL, 'secret', 19);
  const ironGrateRaw = buildGothicGrate128(false);
  const doorOpenRaw = buildGothicGrate128(true);

  const fCellar0 = buildFlagstones128(1, 4, 7, 9, 11, 20, 0, 211);
  const fCellar1 = buildFlagstones128(1, 4, 7, 9, 11, 20, 1, 223);
  const fCellar2 = buildFlagstones128(1, 4, 7, 9, 11, 20, 2, 239);

  const fCrypt0 = buildFlagstones128(0, 3, 19, 20, 5, 23, 0, 251);
  const fCrypt1 = buildFlagstones128(0, 3, 19, 20, 5, 23, 1, 263);
  const fCrypt2 = buildFlagstones128(0, 3, 19, 20, 5, 23, 2, 277);

  const fForest0 = buildForestFloor128(0);
  const fForest1 = buildForestFloor128(1);

  return {
    stoneWall: cellar0,
    stoneWallAlt: cellar3,
    ironGrate: ironGrateRaw,
    stoneWallVariants: [
      buildMipTexture(cellar0, lut),
      buildMipTexture(cellar1, lut),
      buildMipTexture(cellar2, lut),
      buildMipTexture(cellar3, lut),
    ],
    cryptWallVariants: [
      buildMipTexture(crypt0, lut),
      buildMipTexture(crypt1, lut),
      buildMipTexture(crypt2, lut),
    ],
    secretWall: buildMipTexture(secretRaw, lut),
    bushWallVariants: [
      buildMipTexture(buildBushWall128(0), lut),
      buildMipTexture(buildBushWall128(1), lut),
    ],
    sealedDeep: buildMipTexture(buildSealedDeep128(crypt0), lut),
    ironGrateMip: buildMipTexture(ironGrateRaw, lut, true),
    doorOpenFrameMip: buildMipTexture(doorOpenRaw, lut, true),
    stoneFloorVariants: [
      buildMipTexture(fCellar0, lut),
      buildMipTexture(fCellar1, lut),
      buildMipTexture(fCellar2, lut),
    ],
    cryptFloorVariants: [
      buildMipTexture(fCrypt0, lut),
      buildMipTexture(fCrypt1, lut),
      buildMipTexture(fCrypt2, lut),
    ],
    waterFloor: buildMipTexture(buildWaterFloor128(), lut),
    gasFloor: buildMipTexture(buildGasFloor128(fCrypt0), lut),
    forestFloorVariants: [
      buildMipTexture(fForest0, lut),
      buildMipTexture(fForest1, lut),
    ],
    hatchDownFloor: buildMipTexture(buildHatchDownFloor128(fForest0), lut),
    stoneCeil: buildMipTexture(buildVaultCeiling128(1, 2, 7, 11), lut),
    cryptCeil: buildMipTexture(buildVaultCeiling128(0, 1, 3, 5), lut),
    props: {
      alcoveFull: buildAlcoveProp(true),
      alcoveEmpty: buildAlcoveProp(false),
      inscription: buildInscriptionProp(),
      hatchUp: buildHatchUpProp(),
      stairsDown: buildStairsProp(true),
      stairsUp: buildStairsProp(false),
      shrine: buildShrineProp(),
      sconce: buildSconceProp(),
      rubble: buildRubbleProp(),
    },
  };
}

/**
 * Downsamples an enemy portrait to EXACT MATCHING TEXEL DENSITY as 128x128 walls!
 * (humanoid ~88px for 0.68 wall height, wolf ~58px for 0.44 wall height -> 128 texels/cell!)
 * Snapped cleanly to our 36-color Monastic Palette with boosted figure-ground contrast + 4 animation frames.
 */
export function pixelizeEnemyImage(
  img: HTMLImageElement,
  targetH = 88,
  kind: 'smuggler' | 'wraith' | 'wolf' = 'smuggler'
): PixelSprite {
  const lut = getPaletteLut();
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const w = Math.max(20, Math.round(targetH * aspect));
  const h = targetH;

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return { w, h, pixels: new Uint32Array(w * h), footBottomY: h - 1 };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h).data;
  const base = new Uint32Array(w * h);

  // Border flood-fill background keying for solid dark-backdrop JPG portraits (preserves interior dark cloaks!)
  const isBg = new Uint8Array(w * h);
  const bgR = imgData[0];
  const bgG = imgData[1];
  const bgB = imgData[2];
  const queue: number[] = [];

  const isBackgroundLike = (idx: number): boolean => {
    const i = idx * 4;
    const a = imgData[i + 3];
    if (a < 115) return true;
    const r = imgData[i];
    const g = imgData[i + 1];
    const b = imgData[i + 2];
    const luma = r * 0.3 + g * 0.59 + b * 0.11;
    const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    return luma < 26 || diff < 34;
  };

  for (let x = 0; x < w; x++) {
    const top = x;
    const bot = (h - 1) * w + x;
    if (isBackgroundLike(top)) { isBg[top] = 1; queue.push(top); }
    if (isBackgroundLike(bot)) { isBg[bot] = 1; queue.push(bot); }
  }
  for (let y = 0; y < h; y++) {
    const left = y * w;
    const right = y * w + (w - 1);
    if (!isBg[left] && isBackgroundLike(left)) { isBg[left] = 1; queue.push(left); }
    if (!isBg[right] && isBackgroundLike(right)) { isBg[right] = 1; queue.push(right); }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = (cur / w) | 0;
    const neighbors = [
      cx > 0 ? cur - 1 : -1,
      cx < w - 1 ? cur + 1 : -1,
      cy > 0 ? cur - w : -1,
      cy < h - 1 ? cur + w : -1,
    ];
    for (let ni = 0; ni < 4; ni++) {
      const nIdx = neighbors[ni];
      if (nIdx >= 0 && !isBg[nIdx] && isBackgroundLike(nIdx)) {
        isBg[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  let footBottomY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (isBg[idx]) continue;
      const i = idx * 4;
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];

      // Boost figure-ground contrast so enemies pop against dark cold corridors
      const boostR = clampByte((r - 108) * 1.24 + 126);
      const boostG = clampByte((g - 108) * 1.22 + 122);
      const boostB = clampByte((b - 108) * 1.18 + 114);

      base[idx] = snapRGBToPalette(boostR, boostG, boostB, lut);
      if (y > footBottomY) footBottomY = y;
    }
  }

  if (footBottomY < h * 0.4) footBottomY = h - 1;

  // Clean 1px deep-indigo silhouette edge for cohesive pixel-art grounding (not thick cartoon black)
  const outlined = new Uint32Array(base);
  const rimCol = P(0);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if ((base[y * w + x] >>> 24) > 0) continue;
      const adj =
        (base[y * w + (x - 1)] >>> 24) > 0 ||
        (base[y * w + (x + 1)] >>> 24) > 0 ||
        (base[(y - 1) * w + x] >>> 24) > 0 ||
        (base[(y + 1) * w + x] >>> 24) > 0;
      if (adj) outlined[y * w + x] = rimCol;
    }
  }

  // 4 lively breathing/weapon-sway frames keeping boots/paws 100% locked to ground!
  const frames: Uint32Array[] = [0, 1, 2, 3].map((fIdx) => {
    if (fIdx === 0) return outlined;
    const f = new Uint32Array(w * h);
    const breathDy = fIdx === 1 ? -1 : fIdx === 3 ? 1 : 0;
    const swayDx = fIdx === 1 ? 1 : fIdx === 3 ? -1 : 0;
    const anchorRow = Math.floor(footBottomY * (kind === 'wolf' ? 0.72 : 0.76));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let srcY = y;
        let srcX = x;

        if (y < anchorRow) {
          const upperRatio = 1 - y / Math.max(1, anchorRow);
          if (kind === 'wraith') {
            srcX = x + Math.round(Math.sin(y * 0.22 + fIdx * 1.57) * 1.6);
            srcY = y - breathDy;
          } else if (kind === 'wolf') {
            srcY = y - Math.round(breathDy * upperRatio * 1.3);
            srcX = x - (x < w * 0.45 ? Math.round(swayDx * 1.1) : 0);
          } else {
            srcY = y - Math.round(breathDy * upperRatio);
            if (x < w * 0.44 && y > h * 0.28) {
              srcX = x - swayDx;
              srcY += fIdx === 2 ? -1 : 0;
            }
          }
        }

        if (srcX >= 0 && srcX < w && srcY >= 0 && srcY < h) {
          f[y * w + x] = outlined[srcY * w + srcX];
        }
      }
    }
    return f;
  });

  return { w, h, pixels: outlined, frames, footBottomY };
}
