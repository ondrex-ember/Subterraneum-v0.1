import React, { useEffect, useRef } from 'react';
import titleBg from '../assets/subterraneum/interface/title-key-art.jpg';
import type { TitleAtmosphere } from '../game/titleAtmosphere';

interface CleanPatch {
  /** Normalized image box [x0..x1, y0..y1] strictly above the iron basket rim to erase static flames & sparks */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Width (normalized) of clean masonry margin available to sample on left & right */
  leftSampleW: number;
  rightSampleW: number;
}

interface TorchSpec {
  bx: number;
  by: number;
  halfW: number;
  height: number;
  glowR: number;
  glowAlpha: number;
  heroRadiance: number;
  phase: number;
  cellScale: number;
  emberWeight: number;
  clean: CleanPatch;
}

interface CandleSpec {
  /** Base coordinates of wax body on the sanctuary stone steps flanking the cross */
  x: number;
  y: number;
  waxH: number;
  waxW: number;
  phase: number;
}

interface Ember {
  torchIndex: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  swayPhase: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface WindowDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
  drift: number;
}

interface MistPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  phase: number;
  alpha: number;
}

interface LightPreset {
  /** 0 = deep night dark plate, 1 = full daylight plate */
  dayPlateAlpha: number;
  /** Window glow RGBA */
  winR: number;
  winG: number;
  winB: number;
  winAlpha: number;
  /** Volumetric light shaft RGBA */
  shaftR: number;
  shaftG: number;
  shaftB: number;
  shaftAlpha: number;
  /** Sanctuary steps pool RGBA */
  poolR: number;
  poolG: number;
  poolB: number;
  poolAlpha: number;
  /** Votive candle intensity 0..1 */
  candleLevel: number;
  /** Mist density 0..1 */
  mistLevel: number;
  /** Raindrop streak density 0..1 */
  rainLevel: number;
  /** Snowflake density 0..1 */
  snowLevel: number;
  /** Dust mote visibility 0..1 */
  dustLevel: number;
  /** Subtle warm torch boost at night */
  torchBoost: number;
}

/** Exact coordinates measured from src/assets/subterraneum/interface/title-key-art.jpg (1672x941). */
const TORCHES: readonly TorchSpec[] = [
  {
    bx: 0.6535,
    by: 0.326,
    halfW: 0.0185,
    height: 0.144,
    glowR: 0.215,
    glowAlpha: 0.24,
    heroRadiance: 0.45,
    phase: 0.0,
    cellScale: 1.0,
    emberWeight: 0.72,
    clean: { x0: 0.629, x1: 0.678, y0: 0.168, y1: 0.326, leftSampleW: 0.018, rightSampleW: 0.016 },
  },
  {
    bx: 0.7955,
    by: 0.47,
    halfW: 0.0076,
    height: 0.056,
    glowR: 0.072,
    glowAlpha: 0.125,
    heroRadiance: 0.0,
    phase: 2.35,
    cellScale: 0.62,
    emberWeight: 0.19,
    clean: { x0: 0.784, x1: 0.8065, y0: 0.394, y1: 0.47, leftSampleW: 0.009, rightSampleW: 0.007 },
  },
  {
    bx: 0.8515,
    by: 0.525,
    halfW: 0.0046,
    height: 0.034,
    glowR: 0.044,
    glowAlpha: 0.105,
    heroRadiance: 0.0,
    phase: 4.8,
    cellScale: 0.45,
    emberWeight: 0.09,
    clean: { x0: 0.845, x1: 0.858, y0: 0.483, y1: 0.525, leftSampleW: 0.005, rightSampleW: 0.005 },
  },
];

/** Votive wax candles placed on the stone steps flanking the stone cross pedestal. */
const CROSS_CANDLES: readonly CandleSpec[] = [
  { x: 0.922, y: 0.637, waxH: 0.018, waxW: 0.0038, phase: 0.7 },
  { x: 0.931, y: 0.651, waxH: 0.013, waxW: 0.0036, phase: 2.9 },
  { x: 0.961, y: 0.642, waxH: 0.016, waxW: 0.0038, phase: 4.6 },
];

/** Warm secondary bounce points (iron chest rim & wet stone corridor reflections). */
const BOUNCE_LIGHTS = [
  { nx: 0.562, ny: 0.735, r: 0.115, alpha: 0.085, torchIndex: 0 },
  { nx: 0.768, ny: 0.845, r: 0.11, alpha: 0.11, torchIndex: 0 },
  { nx: 0.818, ny: 0.735, r: 0.068, alpha: 0.065, torchIndex: 1 },
] as const;

function coverFocal(): { fx: number; fy: number } {
  if (typeof window !== 'undefined' && window.innerWidth <= 680 && window.innerHeight > window.innerWidth) {
    return window.innerHeight <= 670 ? { fx: 0.79, fy: 0.46 } : { fx: 0.76, fy: 0.42 };
  }
  return { fx: 0.7, fy: 0.5 };
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function targetLightForAtmosphere(atmo: TitleAtmosphere): LightPreset {
  const { dayPhase, weather, moonIllumination, candlesLit } = atmo;
  const isWet = weather === 'rain' || weather === 'storm';
  const isStorm = weather === 'storm';
  const isFog = weather === 'fog';
  const isSnow = weather === 'snow';
  const isCloudy = weather === 'cloudy';

  const candleLevel = candlesLit ? (dayPhase === 'night' || isStorm ? 1.0 : 0.78) : 0;
  const mistLevel = isFog ? 0.95 : isWet ? 0.34 : dayPhase === 'dawn' ? 0.28 : 0;
  const rainLevel = isStorm ? 1.0 : weather === 'rain' ? 0.75 : 0;
  const snowLevel = isSnow ? 0.85 : 0;

  if (dayPhase === 'night') {
    // Clear night -> silver moonlight based on real moon phase; overcast/rain/storm -> deep dark window
    const moonFactor = weather === 'clear' ? 0.35 + moonIllumination * 0.65 : isCloudy || isSnow ? 0.22 : 0.05;
    return {
      dayPlateAlpha: 0.04 + moonFactor * 0.18,
      winR: 138,
      winG: 176,
      winB: 230,
      winAlpha: 0.04 + moonFactor * 0.26,
      shaftR: 132,
      shaftG: 174,
      shaftB: 232,
      shaftAlpha: weather === 'clear' ? 0.04 + moonFactor * 0.14 : 0.015,
      poolR: 112,
      poolG: 152,
      poolB: 210,
      poolAlpha: 0.02 + moonFactor * 0.12,
      candleLevel,
      mistLevel: Math.max(mistLevel, weather === 'fog' ? 0.85 : 0.12),
      rainLevel,
      snowLevel,
      dustLevel: weather === 'clear' ? 0.32 * moonFactor : 0,
      torchBoost: 1.14,
    };
  }

  if (dayPhase === 'dawn') {
    const sunClear = weather === 'clear' ? 1 : isCloudy ? 0.58 : 0.32;
    return {
      dayPlateAlpha: 0.55 + sunClear * 0.24,
      winR: isFog || isWet ? 196 : 255,
      winG: isFog || isWet ? 204 : 206,
      winB: isFog || isWet ? 216 : 158,
      winAlpha: 0.18 + sunClear * 0.2,
      shaftR: isFog || isWet ? 186 : 255,
      shaftG: isFog || isWet ? 198 : 200,
      shaftB: isFog || isWet ? 214 : 148,
      shaftAlpha: isFog || isWet ? 0.05 : 0.15 + sunClear * 0.08,
      poolR: isFog || isWet ? 168 : 244,
      poolG: isFog || isWet ? 182 : 192,
      poolB: isFog || isWet ? 200 : 144,
      poolAlpha: 0.09 + sunClear * 0.11,
      candleLevel,
      mistLevel,
      rainLevel,
      snowLevel,
      dustLevel: isWet || isFog ? 0.18 : 0.78,
      torchBoost: 1.05,
    };
  }

  if (dayPhase === 'dusk') {
    const sunClear = weather === 'clear' ? 1 : isCloudy ? 0.5 : 0.25;
    return {
      dayPlateAlpha: 0.32 + sunClear * 0.26,
      winR: isWet || isFog ? 148 : 248,
      winG: isWet || isFog ? 164 : 158,
      winB: isWet || isFog ? 186 : 102,
      winAlpha: 0.12 + sunClear * 0.24,
      shaftR: isWet || isFog ? 142 : 246,
      shaftG: isWet || isFog ? 162 : 150,
      shaftB: isWet || isFog ? 188 : 96,
      shaftAlpha: isWet || isFog ? 0.04 : 0.12 + sunClear * 0.1,
      poolR: isWet || isFog ? 132 : 235,
      poolG: isWet || isFog ? 152 : 148,
      poolB: isWet || isFog ? 176 : 98,
      poolAlpha: 0.06 + sunClear * 0.12,
      candleLevel,
      mistLevel,
      rainLevel,
      snowLevel,
      dustLevel: isWet || isFog ? 0.12 : 0.65,
      torchBoost: 1.09,
    };
  }

  // Daytime (8:00 - 17:00)
  if (weather === 'clear') {
    return {
      dayPlateAlpha: 1.0,
      winR: 255,
      winG: 244,
      winB: 214,
      winAlpha: 0.44,
      shaftR: 255,
      shaftG: 240,
      shaftB: 204,
      shaftAlpha: 0.24,
      poolR: 244,
      poolG: 226,
      poolB: 186,
      poolAlpha: 0.26,
      candleLevel: 0,
      mistLevel: 0,
      rainLevel: 0,
      snowLevel: 0,
      dustLevel: 1.0,
      torchBoost: 0.94,
    };
  }

  if (isStorm) {
    return {
      dayPlateAlpha: 0.22,
      winR: 120,
      winG: 146,
      winB: 178,
      winAlpha: 0.14,
      shaftR: 118,
      shaftG: 142,
      shaftB: 172,
      shaftAlpha: 0.04,
      poolR: 102,
      poolG: 128,
      poolB: 158,
      poolAlpha: 0.07,
      candleLevel: 0.92,
      mistLevel: 0.4,
      rainLevel: 1.0,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.12,
    };
  }

  if (isFog) {
    return {
      dayPlateAlpha: 0.68,
      winR: 196,
      winG: 210,
      winB: 220,
      winAlpha: 0.26,
      shaftR: 184,
      shaftG: 198,
      shaftB: 210,
      shaftAlpha: 0.06,
      poolR: 170,
      poolG: 186,
      poolB: 198,
      poolAlpha: 0.12,
      candleLevel: 0.35,
      mistLevel: 0.95,
      rainLevel: 0,
      snowLevel: 0,
      dustLevel: 0.12,
      torchBoost: 1.02,
    };
  }

  if (weather === 'rain') {
    return {
      dayPlateAlpha: 0.48,
      winR: 156,
      winG: 182,
      winB: 208,
      winAlpha: 0.22,
      shaftR: 146,
      shaftG: 174,
      shaftB: 202,
      shaftAlpha: 0.07,
      poolR: 138,
      poolG: 168,
      poolB: 198,
      poolAlpha: 0.13,
      candleLevel: 0.45,
      mistLevel: 0.32,
      rainLevel: 0.78,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.06,
    };
  }

  if (isSnow) {
    return {
      dayPlateAlpha: 0.74,
      winR: 214,
      winG: 232,
      winB: 252,
      winAlpha: 0.3,
      shaftR: 196,
      shaftG: 220,
      shaftB: 248,
      shaftAlpha: 0.12,
      poolR: 182,
      poolG: 208,
      poolB: 238,
      poolAlpha: 0.16,
      candleLevel: 0.35,
      mistLevel: 0.24,
      rainLevel: 0,
      snowLevel: 0.9,
      dustLevel: 0.25,
      torchBoost: 1.04,
    };
  }

  // Cloudy day (default calm stone atmosphere)
  return {
    dayPlateAlpha: 0.84,
    winR: 212,
    winG: 228,
    winB: 246,
    winAlpha: 0.3,
    shaftR: 196,
    shaftG: 218,
    shaftB: 242,
    shaftAlpha: 0.14,
    poolR: 168,
    poolG: 198,
    poolB: 228,
    poolAlpha: 0.16,
    candleLevel: 0,
    mistLevel: 0.08,
    rainLevel: 0,
    snowLevel: 0,
    dustLevel: 0.55,
    torchBoost: 1.0,
  };
}

/**
 * Builds two offscreen clean-plate copies of title-key-art.jpg once on load:
 * - dayPlate: sharpened wall with baked flames removed and cool lancet daylight intact
 * - darkPlate: identical stone wall, except cool baked daylight in the rear lancet window
 *   and sanctuary steps is suppressed to deep nocturnal shadow so night, moonlight, storm,
 *   and candlelight around the cross read with genuine darkness.
 */
function buildCleanPlates(img: HTMLImageElement): { dayPlate: HTMLCanvasElement; darkPlate: HTMLCanvasElement } {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const dayPlate = document.createElement('canvas');
  dayPlate.width = w;
  dayPlate.height = h;
  const dctx = dayPlate.getContext('2d');

  const darkPlate = document.createElement('canvas');
  darkPlate.width = w;
  darkPlate.height = h;
  const nctx = darkPlate.getContext('2d');

  if (!dctx || !nctx) return { dayPlate, darkPlate };

  dctx.drawImage(img, 0, 0, w, h);
  const srcData = dctx.getImageData(0, 0, w, h);
  const src = srcData.data;
  const cleaned = new Uint8ClampedArray(src);

  const clampX = (x: number) => Math.max(0, Math.min(w - 1, x));
  const clampY = (y: number) => Math.max(0, Math.min(h - 1, y));

  for (const torch of TORCHES) {
    const { clean } = torch;
    const x0 = Math.floor(clean.x0 * w);
    const x1 = Math.ceil(clean.x1 * w);
    const y0 = Math.floor(clean.y0 * h);
    const y1 = Math.ceil(clean.y1 * h);
    const leftSpan = Math.max(4, Math.round(clean.leftSampleW * w));
    const rightSpan = Math.max(4, Math.round(clean.rightSampleW * w));
    const boxW = Math.max(1, x1 - x0);
    const boxH = Math.max(1, y1 - y0);
    const featherX = Math.max(3, Math.round(boxW * 0.14));
    const featherTop = Math.max(3, Math.round(boxH * 0.1));

    for (let y = y0; y <= y1; y++) {
      const yFactor = smoothstep((y - y0) / featherTop);
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / boxW;
        const leftBlend = smoothstep((x - x0) / featherX);
        const rightBlend = smoothstep((x1 - x) / featherX);
        const mask = yFactor * leftBlend * rightBlend;
        if (mask <= 0.001) continue;

        const distL = x - x0;
        const distR = x1 - x;
        const offL = distL % (leftSpan * 2);
        const mirL = offL < leftSpan ? offL : leftSpan * 2 - 1 - offL;
        const offR = distR % (rightSpan * 2);
        const mirR = offR < rightSpan ? offR : rightSpan * 2 - 1 - offR;

        const sxL = clampX(x0 - 2 - mirL);
        const sxR = clampX(x1 + 2 + mirR);
        const sy = clampY(y);

        const idxL = (sy * w + sxL) * 4;
        const idxR = (sy * w + sxR) * 4;
        const idx = (sy * w + x) * 4;

        const lr = smoothstep(u);
        const repR = src[idxL] * (1 - lr) + src[idxR] * lr;
        const repG = src[idxL + 1] * (1 - lr) + src[idxR + 1] * lr;
        const repB = src[idxL + 2] * (1 - lr) + src[idxR + 2] * lr;

        const origR = src[idx];
        const origG = src[idx + 1];
        const origB = src[idx + 2];
        if (y >= y1 - 3 && origR < 55 && origG < 45 && origB < 40) continue;

        const isWarmFlame =
          (origR > 145 && origR - origB > 52) ||
          origR > repR + 14 ||
          origG > repG + 12;

        const strength = isWarmFlame ? mask : mask * 0.55;
        cleaned[idx] = Math.round(origR * (1 - strength) + repR * strength);
        cleaned[idx + 1] = Math.round(origG * (1 - strength) + repG * strength);
        cleaned[idx + 2] = Math.round(origB * (1 - strength) + repB * strength);
      }
    }
  }

  const toneLut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const n = i / 255;
    toneLut[i] = Math.round(Math.pow(n, 1.15) * 255 * 0.87);
  }

  const dayOut = new Uint8ClampedArray(cleaned.length);
  const darkOut = new Uint8ClampedArray(cleaned.length);
  const sharpen = 0.54;
  const lancetXStart = Math.floor(0.875 * w);
  const lancetYStart = Math.floor(0.43 * h);
  const lancetYEnd = Math.floor(0.76 * h);

  // Wider sanctuary zone where cool daylight spills over the arch, cross, steps & corridor floor
  const sancX0 = Math.floor(0.76 * w);
  const sancY0 = Math.floor(0.36 * h);
  const sancY1 = Math.floor(0.9 * h);

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    const inLancetY = y >= lancetYStart && y <= lancetYEnd;
    const inSancY = y >= sancY0 && y <= sancY1;

    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      const idx = (y * w + x) * 4;
      const idxL = (y * w + xm) * 4;
      const idxR = (y * w + xp) * 4;
      const idxT = (ym * w + x) * 4;
      const idxB = (yp * w + x) * 4;

      const cR = cleaned[idx];
      const cG = cleaned[idx + 1];
      const cB = cleaned[idx + 2];

      const avgR = (cleaned[idxL] + cleaned[idxR] + cleaned[idxT] + cleaned[idxB]) * 0.25;
      const avgG = (cleaned[idxL + 1] + cleaned[idxR + 1] + cleaned[idxT + 1] + cleaned[idxB + 1]) * 0.25;
      const avgB = (cleaned[idxL + 2] + cleaned[idxR + 2] + cleaned[idxT + 2] + cleaned[idxB + 2]) * 0.25;

      const sR = Math.max(0, Math.min(255, Math.round(cR + (cR - avgR) * sharpen)));
      const sG = Math.max(0, Math.min(255, Math.round(cG + (cG - avgG) * sharpen)));
      const sB = Math.max(0, Math.min(255, Math.round(cB + (cB - avgB) * sharpen)));

      let dR = toneLut[sR];
      let dG = toneLut[sG];
      let dB = toneLut[sB];

      if (inLancetY && x >= lancetXStart && sB > sR + 4 && sB > 72) {
        const boost = Math.min(1, (sB - 72) / 95);
        dR = Math.min(255, Math.round(dR * (1 - boost * 0.45) + sR * (boost * 0.56)));
        dG = Math.min(255, Math.round(dG * (1 - boost * 0.52) + sG * (boost * 0.65)));
        dB = Math.min(255, Math.round(dB * (1 - boost * 0.58) + sB * (boost * 0.74)));
      }

      dayOut[idx] = dR;
      dayOut[idx + 1] = dG;
      dayOut[idx + 2] = dB;
      dayOut[idx + 3] = 255;

      // Nocturnal plate: suppress baked cool daylight in sanctuary arch & steps into deep night indigo/shadow
      if (inSancY && x >= sancX0) {
        const coolness = sB - sR;
        const lum = (sR + sG + sB) / 3;
        const xFade = smoothstep((x - sancX0) / (w * 0.08));
        const coolMask = coolness > 2 ? Math.min(1, (coolness - 2) / 26) : 0;
        const brightGlass = x >= lancetXStart && y >= lancetYStart && y <= Math.floor(0.64 * h) && lum > 95
          ? Math.min(1, (lum - 95) / 85)
          : 0;
        const suppress = Math.max(coolMask * 0.88, brightGlass * 0.94) * xFade;

        if (suppress > 0.01) {
          const nightR = Math.round(dR * 0.14 + 5);
          const nightG = Math.round(dG * 0.18 + 8);
          const nightB = Math.round(dB * 0.25 + 15);
          darkOut[idx] = Math.round(dR * (1 - suppress) + nightR * suppress);
          darkOut[idx + 1] = Math.round(dG * (1 - suppress) + nightG * suppress);
          darkOut[idx + 2] = Math.round(dB * (1 - suppress) + nightB * suppress);
        } else {
          darkOut[idx] = dR;
          darkOut[idx + 1] = dG;
          darkOut[idx + 2] = dB;
        }
      } else {
        darkOut[idx] = dR;
        darkOut[idx + 1] = dG;
        darkOut[idx + 2] = dB;
      }
      darkOut[idx + 3] = 255;
    }
  }

  srcData.data.set(dayOut);
  dctx.putImageData(srcData, 0, 0);

  const darkData = nctx.createImageData(w, h);
  darkData.data.set(darkOut);
  nctx.putImageData(darkData, 0, 0);

  return { dayPlate, darkPlate };
}

function flickerValue(t: number, phase: number): number {
  const a = Math.sin(t * 7.3 + phase);
  const b = Math.sin(t * 13.7 + phase * 1.73);
  const c = Math.sin(t * 23.1 + phase * 0.61);
  const slow = Math.sin(t * 2.1 + phase * 2.4);
  return 0.5 + 0.22 * a + 0.14 * b + 0.08 * c + 0.06 * slow;
}

function swayValue(t: number, phase: number): number {
  return (
    Math.sin(t * 4.4 + phase) * 0.55 +
    Math.sin(t * 9.8 + phase * 1.4) * 0.3 +
    Math.sin(t * 17.2 + phase * 0.7) * 0.15
  );
}

function spawnEmber(torchIndex: number, prewarm = false): Ember {
  const torch = TORCHES[torchIndex];
  const maxLife = (torchIndex === 0 ? 1.9 : 1.35) + Math.random() * 1.65;
  const age = prewarm ? Math.random() * maxLife : 0;
  const vx = (Math.random() - 0.46) * (torchIndex === 0 ? 0.0085 : 0.004);
  const vy = -(torchIndex === 0 ? 0.034 : 0.018) - Math.random() * (torchIndex === 0 ? 0.022 : 0.012);
  return {
    torchIndex,
    x: torch.bx + (Math.random() - 0.5) * torch.halfW * 1.25 + vx * age,
    y: torch.by - torch.height * (0.3 + Math.random() * 0.35) + vy * age,
    vx,
    vy,
    life: age,
    maxLife,
    size: torchIndex === 0 ? (Math.random() > 0.58 ? 2 : 1) : 1,
    swayPhase: Math.random() * Math.PI * 2,
  };
}

function pickTorchIndex(): number {
  const r = Math.random();
  if (r < TORCHES[0].emberWeight) return 0;
  if (r < TORCHES[0].emberWeight + TORCHES[1].emberWeight) return 1;
  return 2;
}

export const TitleTorchBackdrop: React.FC<{
  atmosphere: TitleAtmosphere;
  onLightning?: () => void;
}> = ({ atmosphere, onLightning }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const atmoRef = useRef<TitleAtmosphere>(atmosphere);
  const lightningCbRef = useRef(onLightning);
  atmoRef.current = atmosphere;
  lightningCbRef.current = onLightning;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.decoding = 'async';
    img.src = titleBg;

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = reduceMotionQuery.matches;
    const onMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
      if (reducedMotion) {
        stopLoop();
        drawFrame(0, 0);
      } else {
        startLoop();
      }
    };
    reduceMotionQuery.addEventListener?.('change', onMotionChange);

    const embers: Ember[] = Array.from({ length: 26 }, () => spawnEmber(pickTorchIndex(), true));
    const dust: DustMote[] = Array.from({ length: 14 }, () => ({
      x: 0.885 + Math.random() * 0.068,
      y: 0.455 + Math.random() * 0.21,
      vx: -0.0018 - Math.random() * 0.0022,
      vy: 0.002 + Math.random() * 0.0032,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.24,
    }));
    const drops: WindowDrop[] = Array.from({ length: 34 }, () => ({
      x: 0.905 + Math.random() * 0.062,
      y: 0.44 + Math.random() * 0.17,
      speed: 0.28 + Math.random() * 0.26,
      len: 0.014 + Math.random() * 0.018,
      alpha: 0.26 + Math.random() * 0.44,
      drift: -0.045 - Math.random() * 0.03,
    }));
    const mistPuffs: MistPuff[] = Array.from({ length: 9 }, (_, i) => ({
      x: 0.78 + (i / 9) * 0.22,
      y: 0.62 + (i % 3) * 0.055,
      rx: 0.065 + (i % 4) * 0.024,
      ry: 0.028 + (i % 3) * 0.012,
      vx: -0.006 - (i % 3) * 0.0025,
      phase: i * 1.1,
      alpha: 0.16 + (i % 3) * 0.06,
    }));

    let curLight: LightPreset = { ...targetLightForAtmosphere(atmoRef.current) };
    let dayPlate: HTMLCanvasElement | null = null;
    let darkPlate: HTMLCanvasElement | null = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let loaded = false;

    // Storm lightning scheduler
    let nextLightningIn = 3.2;
    let lightningTimer = -1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      if (loaded) drawFrame(elapsed, 0);
    };

    const drawPixelFlame = (
      drawX: number,
      drawY: number,
      drawW: number,
      drawH: number,
      torch: TorchSpec,
      t: number,
      flicker: number,
      sway: number
    ) => {
      const baseX = drawX + torch.bx * drawW;
      const baseY = drawY + torch.by * drawH;
      const halfW = torch.halfW * drawW;
      const flameH = torch.height * drawH * (0.85 + flicker * 0.28);
      const cell = Math.max(2, Math.round((drawW / 320) * torch.cellScale));

      const rows = Math.max(5, Math.ceil(flameH / cell));
      const snapX = Math.round(baseX / cell) * cell;
      const snapBaseY = Math.round(baseY / cell) * cell;

      for (let r = 0; r < rows; r++) {
        const u = r / rows;
        const rowY = snapBaseY - (r + 1) * cell;
        const taper = Math.pow(1 - u, 0.7) * (0.7 + 0.5 * Math.sin(Math.min(1, u * 1.25) * Math.PI));
        const edgeJitter =
          Math.sin(t * 14.5 + u * 8.2 + torch.phase) * 0.14 +
          Math.cos(t * 9.3 - u * 5.7 + torch.phase * 1.5) * 0.1;
        const rowHalfW = Math.max(cell * 0.4, halfW * taper * (0.9 + edgeJitter + (flicker - 0.5) * 0.18));

        const bend =
          sway * halfW * 0.9 * Math.pow(u, 1.35) +
          Math.sin(t * 12 + u * 6.5 + torch.phase) * cell * 0.48 * u;
        const centerX = Math.round((snapX + bend) / cell) * cell;
        const cols = Math.max(1, Math.round(rowHalfW / cell));

        for (let c = -cols; c <= cols; c++) {
          const dist = Math.abs(c) / (cols + 0.35);
          const sparkNoise = Math.sin(c * 12.9898 + r * 78.233 + Math.floor(t * 12) * 3.17 + torch.phase);
          if (u > 0.64 && dist > 0.54 && sparkNoise > 0.14) continue;
          if (u > 0.85 && sparkNoise > -0.05) continue;

          const heat = (1 - u * 0.87) * (1 - dist * 0.66) + (flicker - 0.5) * 0.17;
          if (heat < 0.16) continue;

          if (heat > 0.74) ctx.fillStyle = '#fff4bd';
          else if (heat > 0.53) ctx.fillStyle = '#f9bd48';
          else if (heat > 0.33) ctx.fillStyle = '#e57422';
          else ctx.fillStyle = '#b13a16';

          ctx.fillRect(centerX + c * cell, rowY, cell, cell);
        }
      }

      if (flicker > 0.54) {
        const tongueH = Math.round((rows + 1 + Math.floor((flicker - 0.54) * 6)) * cell);
        const tongueX = Math.round((snapX + sway * halfW * 0.95) / cell) * cell;
        ctx.fillStyle = flicker > 0.7 ? '#f7ad3e' : '#d2561c';
        ctx.fillRect(tongueX, snapBaseY - tongueH, cell, cell);
      }

      ctx.fillStyle = `rgba(255, 204, 102, ${(0.22 + flicker * 0.28).toFixed(3)})`;
      ctx.fillRect(snapX - cell * 2, snapBaseY + cell, cell * 4, cell);
    };

    /** Pixel-art votive candles flanking the stone cross base during night, dusk, and storms. */
    const drawCrossCandles = (
      drawX: number,
      drawY: number,
      drawW: number,
      drawH: number,
      t: number,
      level: number
    ) => {
      if (level <= 0.02) return;
      const px = Math.max(2, Math.round(drawW / 540));

      // Warm sanctuary candle glow across the stone cross pedestal & steps
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const fAvg =
        (flickerValue(t, CROSS_CANDLES[0].phase) +
          flickerValue(t, CROSS_CANDLES[1].phase) +
          flickerValue(t, CROSS_CANDLES[2].phase)) /
        3;
      const haloX = drawX + 0.94 * drawW;
      const haloY = drawY + 0.625 * drawH;
      const haloR = drawW * (0.068 + fAvg * 0.012);
      const haloA = level * (0.24 + fAvg * 0.14);
      const halo = ctx.createRadialGradient(haloX, haloY, haloR * 0.05, haloX, haloY, haloR);
      halo.addColorStop(0, `rgba(255, 210, 122, ${(haloA * 0.95).toFixed(3)})`);
      halo.addColorStop(0.38, `rgba(235, 134, 48, ${(haloA * 0.52).toFixed(3)})`);
      halo.addColorStop(0.75, `rgba(165, 68, 22, ${(haloA * 0.18).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(110, 38, 12, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(haloX - haloR, haloY - haloR, haloR * 2, haloR * 2);

      // Individual tight candle flame halos
      for (const c of CROSS_CANDLES) {
        const f = flickerValue(t * 1.15, c.phase);
        const cx = drawX + c.x * drawW;
        const cy = drawY + (c.y - c.waxH) * drawH;
        const r = drawW * (0.024 + f * 0.005);
        const a = level * (0.32 + f * 0.2);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(255, 232, 160, ${a.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(244, 152, 58, ${(a * 0.45).toFixed(3)})`);
        g.addColorStop(1, 'rgba(160, 64, 18, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      ctx.restore();

      // Crisp pixel wax bodies & tiny flickering candle flames
      ctx.imageSmoothingEnabled = false;
      for (const c of CROSS_CANDLES) {
        const f = flickerValue(t * 1.15, c.phase);
        const s = swayValue(t * 0.85, c.phase);
        const bx = Math.round((drawX + c.x * drawW) / px) * px;
        const by = Math.round((drawY + c.y * drawH) / px) * px;
        const wPx = Math.max(px * 2, Math.round((c.waxW * drawW) / px) * px);
        const hPx = Math.max(px * 3, Math.round((c.waxH * drawH) / px) * px);

        // Wax body (warm ivory-ochre illuminated at top)
        ctx.fillStyle = `rgba(178, 154, 118, ${(0.82 * level).toFixed(3)})`;
        ctx.fillRect(bx - Math.floor(wPx / 2), by - hPx, wPx, hPx);
        ctx.fillStyle = `rgba(232, 206, 156, ${(0.9 * level).toFixed(3)})`;
        ctx.fillRect(bx - Math.floor(wPx / 2), by - hPx, Math.max(px, wPx - px), Math.max(px, Math.floor(hPx * 0.45)));

        // Flickering pixel teardrop flame
        const tipShift = Math.round(s * px * 0.65);
        const flameY = by - hPx - px;
        ctx.fillStyle = `rgba(238, 132, 38, ${(0.92 * level).toFixed(3)})`;
        ctx.fillRect(bx - px, flameY - px, px * 2, px * 2);
        ctx.fillStyle = `rgba(255, 244, 188, ${Math.min(1, (0.85 + f * 0.25) * level).toFixed(3)})`;
        ctx.fillRect(bx - Math.floor(px / 2), flameY - px, px, px * 2);
        if (f > 0.42) {
          ctx.fillStyle = `rgba(255, 198, 92, ${(0.86 * level).toFixed(3)})`;
          ctx.fillRect(bx + tipShift - Math.floor(px / 2), flameY - px * 2, px, px);
        }
      }
    };

    const drawFrame = (t: number, dt: number) => {
      if (!loaded || width <= 0 || height <= 0) return;

      // Smoothly lerp active lighting preset toward current atmosphere
      const target = targetLightForAtmosphere(atmoRef.current);
      const blend = dt > 0 ? Math.min(1, dt * 3.4) : 1;
      (Object.keys(curLight) as (keyof LightPreset)[]).forEach((k) => {
        curLight[k] = lerp(curLight[k], target[k], blend);
      });

      // Storm lightning trigger & double-flicker envelope
      let flashIntensity = 0;
      if (atmoRef.current.stormIntensity > 0.5 && dt > 0) {
        if (lightningTimer >= 0) {
          lightningTimer += dt;
          if (lightningTimer < 0.07) flashIntensity = 0.95;
          else if (lightningTimer < 0.14) flashIntensity = 0.22;
          else if (lightningTimer < 0.21) flashIntensity = 0.72;
          else if (lightningTimer < 0.38) flashIntensity = (1 - (lightningTimer - 0.21) / 0.17) * 0.35;
          else lightningTimer = -1;
        } else {
          nextLightningIn -= dt;
          if (nextLightningIn <= 0) {
            lightningTimer = 0;
            nextLightningIn = 5.5 + Math.random() * 8.5;
            lightningCbRef.current?.();
          }
        }
      } else {
        lightningTimer = -1;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const imgRatio = img.naturalWidth / img.naturalHeight;
      const viewRatio = width / height;
      const { fx, fy } = coverFocal();

      let drawW: number;
      let drawH: number;
      if (viewRatio > imgRatio) {
        drawW = width;
        drawH = width / imgRatio;
      } else {
        drawH = height;
        drawW = height * imgRatio;
      }
      const drawX = (width - drawW) * fx;
      const drawY = (height - drawH) * fy;

      // 0) Blend nocturnal darkPlate & daylight dayPlate cleanly on GPU (zero per-pixel cost!)
      const effectiveDayAlpha = Math.max(0, Math.min(1, curLight.dayPlateAlpha + flashIntensity * 0.9));
      if (darkPlate && dayPlate) {
        if (effectiveDayAlpha <= 0.01) {
          ctx.drawImage(darkPlate, drawX, drawY, drawW, drawH);
        } else if (effectiveDayAlpha >= 0.99) {
          ctx.drawImage(dayPlate, drawX, drawY, drawW, drawH);
        } else {
          ctx.drawImage(darkPlate, drawX, drawY, drawW, drawH);
          ctx.save();
          ctx.globalAlpha = effectiveDayAlpha;
          ctx.drawImage(dayPlate, drawX, drawY, drawW, drawH);
          ctx.restore();
        }
      } else {
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
      }

      const flickers = TORCHES.map((torch) => flickerValue(t, torch.phase));
      const sways = TORCHES.map((torch) => swayValue(t, torch.phase));

      // 1) Firelight on masonry + dynamic window glow, volumetric shafts & floor pool
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      TORCHES.forEach((torch, i) => {
        const f = flickers[i];
        const cx = drawX + (torch.bx + sways[i] * torch.halfW * 0.2) * drawW;
        const cy = drawY + (torch.by - torch.height * 0.42) * drawH;
        const radius = torch.glowR * drawW * (0.94 + f * 0.12);
        const alpha = torch.glowAlpha * (0.76 + f * 0.48) * curLight.torchBoost;

        const grad = ctx.createRadialGradient(cx, cy, radius * 0.03, cx, cy, radius);
        grad.addColorStop(0, `rgba(255, 206, 114, ${(alpha * 0.92).toFixed(3)})`);
        grad.addColorStop(0.28, `rgba(232, 126, 38, ${(alpha * 0.58).toFixed(3)})`);
        grad.addColorStop(0.62, `rgba(158, 58, 16, ${(alpha * 0.22).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(100, 32, 10, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        if (torch.heroRadiance > 0) {
          const spillR = radius * 1.18;
          const spillA = (0.1 + f * 0.09) * torch.heroRadiance * curLight.torchBoost;
          const spillGrad = ctx.createRadialGradient(cx, cy + drawH * 0.02, radius * 0.08, cx, cy + drawH * 0.02, spillR);
          spillGrad.addColorStop(0, `rgba(236, 124, 36, ${spillA.toFixed(3)})`);
          spillGrad.addColorStop(0.55, `rgba(160, 60, 18, ${(spillA * 0.36).toFixed(3)})`);
          spillGrad.addColorStop(1, 'rgba(100, 30, 10, 0)');
          ctx.fillStyle = spillGrad;
          ctx.fillRect(cx - spillR, cy + drawH * 0.02 - spillR, spillR * 2, spillR * 2);
        }
      });

      BOUNCE_LIGHTS.forEach((b) => {
        const f = flickers[b.torchIndex];
        const cx = drawX + b.nx * drawW;
        const cy = drawY + b.ny * drawH;
        const radius = b.r * drawW * (0.96 + f * 0.08);
        const alpha = b.alpha * (0.7 + f * 0.6) * curLight.torchBoost;

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(242, 148, 56, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(176, 78, 22, ${(alpha * 0.32).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(110, 38, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      });

      // Dynamic sky/moonlight/lightning streaming through the rear lancet window behind the cross
      const breath = 0.92 + 0.08 * Math.sin(t * 0.55);
      const winX = drawX + 0.935 * drawW;
      const winY = drawY + 0.515 * drawH;
      const winR = 0.105 * drawW;

      const wr = Math.round(lerp(curLight.winR, 215, flashIntensity));
      const wg = Math.round(lerp(curLight.winG, 234, flashIntensity));
      const wb = Math.round(lerp(curLight.winB, 255, flashIntensity));
      const wa = Math.min(0.95, curLight.winAlpha * breath + flashIntensity * 0.72);

      if (wa > 0.01) {
        const winGrad = ctx.createRadialGradient(winX, winY, winR * 0.06, winX, winY, winR);
        winGrad.addColorStop(0, `rgba(${wr}, ${wg}, ${wb}, ${wa.toFixed(3)})`);
        winGrad.addColorStop(0.38, `rgba(${Math.round(wr * 0.84)}, ${Math.round(wg * 0.88)}, ${wb}, ${(wa * 0.62).toFixed(3)})`);
        winGrad.addColorStop(0.75, `rgba(${Math.round(wr * 0.6)}, ${Math.round(wg * 0.68)}, ${Math.round(wb * 0.84)}, ${(wa * 0.24).toFixed(3)})`);
        winGrad.addColorStop(1, `rgba(${Math.round(wr * 0.5)}, ${Math.round(wg * 0.58)}, ${Math.round(wb * 0.75)}, 0)`);
        ctx.fillStyle = winGrad;
        ctx.fillRect(winX - winR, winY - winR, winR * 2, winR * 2);
      }

      // Volumetric shafts descending past the stone cross onto the sanctuary steps
      const sr = Math.round(lerp(curLight.shaftR, 210, flashIntensity));
      const sg = Math.round(lerp(curLight.shaftG, 232, flashIntensity));
      const sb = Math.round(lerp(curLight.shaftB, 255, flashIntensity));
      const sa = Math.min(0.5, curLight.shaftAlpha * breath + flashIntensity * 0.28);

      if (sa > 0.01) {
        const drawShaft = (
          topL: [number, number],
          topR: [number, number],
          botR: [number, number],
          botL: [number, number],
          weight: number
        ) => {
          const sx0 = drawX + ((topL[0] + topR[0]) * 0.5) * drawW;
          const sy0 = drawY + ((topL[1] + topR[1]) * 0.5) * drawH;
          const sx1 = drawX + ((botL[0] + botR[0]) * 0.5) * drawW;
          const sy1 = drawY + ((botL[1] + botR[1]) * 0.5) * drawH;
          const strength = sa * weight;
          const shaftGrad = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
          shaftGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
          shaftGrad.addColorStop(0.14, `rgba(${sr}, ${sg}, ${sb}, ${strength.toFixed(3)})`);
          shaftGrad.addColorStop(0.48, `rgba(${Math.round(sr * 0.85)}, ${Math.round(sg * 0.88)}, ${sb}, ${(strength * 0.58).toFixed(3)})`);
          shaftGrad.addColorStop(0.84, `rgba(${Math.round(sr * 0.68)}, ${Math.round(sg * 0.74)}, ${Math.round(sb * 0.88)}, ${(strength * 0.18).toFixed(3)})`);
          shaftGrad.addColorStop(1, `rgba(${Math.round(sr * 0.5)}, ${Math.round(sg * 0.58)}, ${Math.round(sb * 0.78)}, 0)`);
          ctx.fillStyle = shaftGrad;
          ctx.beginPath();
          ctx.moveTo(drawX + topL[0] * drawW, drawY + topL[1] * drawH);
          ctx.lineTo(drawX + topR[0] * drawW, drawY + topR[1] * drawH);
          ctx.lineTo(drawX + botR[0] * drawW, drawY + botR[1] * drawH);
          ctx.lineTo(drawX + botL[0] * drawW, drawY + botL[1] * drawH);
          ctx.closePath();
          ctx.fill();
        };

        drawShaft([0.908, 0.452], [0.946, 0.462], [0.928, 0.79], [0.844, 0.76], 1.0);
        drawShaft([0.916, 0.462], [0.938, 0.47], [0.908, 0.78], [0.86, 0.755], 0.75);
        drawShaft([0.904, 0.486], [0.928, 0.496], [0.878, 0.77], [0.822, 0.742], 0.62);
      }

      // Light pool across the sanctuary steps
      const pr = Math.round(lerp(curLight.poolR, 198, flashIntensity));
      const pg = Math.round(lerp(curLight.poolG, 224, flashIntensity));
      const pb = Math.round(lerp(curLight.poolB, 252, flashIntensity));
      const pa = Math.min(0.45, curLight.poolAlpha * breath + flashIntensity * 0.25);

      if (pa > 0.01) {
        const poolX = drawX + 0.898 * drawW;
        const poolY = drawY + 0.705 * drawH;
        const poolR = 0.092 * drawW;
        const poolGrad = ctx.createRadialGradient(poolX, poolY, 0, poolX, poolY, poolR);
        poolGrad.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, ${pa.toFixed(3)})`);
        poolGrad.addColorStop(0.55, `rgba(${Math.round(pr * 0.74)}, ${Math.round(pg * 0.8)}, ${pb}, ${(pa * 0.45).toFixed(3)})`);
        poolGrad.addColorStop(1, `rgba(${Math.round(pr * 0.55)}, ${Math.round(pg * 0.62)}, ${Math.round(pb * 0.8)}, 0)`);
        ctx.fillStyle = poolGrad;
        ctx.fillRect(poolX - poolR, poolY - poolR, poolR * 2, poolR * 2);
      }

      ctx.restore();

      // 1b) Clipped rain streaks or snowflakes visible through the lancet window opening
      if (curLight.rainLevel > 0.04 || curLight.snowLevel > 0.04) {
        ctx.save();
        ctx.beginPath();
        // Gothic lancet arch clip path around the rear leaded window
        const wx0 = drawX + 0.908 * drawW;
        const wx1 = drawX + 0.968 * drawW;
        const wyTop = drawY + 0.442 * drawH;
        const wyBot = drawY + 0.605 * drawH;
        const wMid = (wx0 + wx1) * 0.5;
        ctx.moveTo(wx0, wyBot);
        ctx.lineTo(wx0, wyTop + (wyBot - wyTop) * 0.28);
        ctx.quadraticCurveTo(wMid, wyTop - (wyBot - wyTop) * 0.08, wx1, wyTop + (wyBot - wyTop) * 0.28);
        ctx.lineTo(wx1, wyBot);
        ctx.closePath();
        ctx.clip();

        ctx.imageSmoothingEnabled = false;
        const isSnow = curLight.snowLevel > curLight.rainLevel;
        const activeCount = Math.round(drops.length * Math.max(curLight.rainLevel, curLight.snowLevel));
        for (let i = 0; i < activeCount; i++) {
          const d = drops[i];
          if (isSnow) {
            d.y += d.speed * 0.16 * dt;
            d.x += Math.sin(t * 1.4 + i) * 0.008 * dt;
          } else {
            d.y += d.speed * (0.9 + curLight.rainLevel * 0.55) * dt;
            d.x += d.drift * dt;
          }
          if (d.y > 0.615 || d.x < 0.895) {
            d.y = 0.435 + Math.random() * 0.025;
            d.x = 0.91 + Math.random() * 0.068;
          }

          const px = drawX + d.x * drawW;
          const py = drawY + d.y * drawH;
          if (isSnow) {
            ctx.fillStyle = `rgba(222, 238, 255, ${(d.alpha * curLight.snowLevel * 0.9).toFixed(3)})`;
            ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
          } else {
            const bright = Math.min(1, 0.35 + effectiveDayAlpha * 0.55 + flashIntensity * 0.8);
            ctx.strokeStyle = `rgba(186, 214, 242, ${(d.alpha * curLight.rainLevel * bright).toFixed(3)})`;
            ctx.lineWidth = Math.max(1, drawW / 1200);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + d.drift * drawW * 0.055, py + d.len * drawH);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 1c) Creeping sanctuary mist drifting over the stone steps in fog / dawn / rain
      if (curLight.mistLevel > 0.04) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const m of mistPuffs) {
          m.x += m.vx * dt;
          if (m.x < 0.72) m.x = 1.02;
          const cx = drawX + m.x * drawW;
          const cy = drawY + (m.y + Math.sin(t * 0.45 + m.phase) * 0.008) * drawH;
          const rx = m.rx * drawW;
          const ry = m.ry * drawH;
          const a = m.alpha * curLight.mistLevel * (0.45 + effectiveDayAlpha * 0.55);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, ry / rx);
          const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
          g.addColorStop(0, `rgba(182, 198, 212, ${a.toFixed(3)})`);
          g.addColorStop(0.6, `rgba(140, 160, 178, ${(a * 0.42).toFixed(3)})`);
          g.addColorStop(1, 'rgba(110, 130, 148, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
          ctx.restore();
        }
        ctx.restore();
      }

      // 1d) Votive wax candles flanking the stone cross (dusk, night, storm)
      drawCrossCandles(drawX, drawY, drawW, drawH, t, curLight.candleLevel);

      // 2) Crisp pixel-art flickering wall torch flames
      ctx.imageSmoothingEnabled = false;
      TORCHES.forEach((torch, i) => {
        drawPixelFlame(drawX, drawY, drawW, drawH, torch, t, flickers[i], sways[i]);
      });

      // Delicate foreground heat-bloom halo around the hero torch core
      const hero = TORCHES[0];
      const hf = flickers[0];
      const hcx = drawX + (hero.bx + sways[0] * hero.halfW * 0.2) * drawW;
      const hcy = drawY + (hero.by - hero.height * 0.36) * drawH;
      const hCoreR = hero.glowR * drawW * 0.24;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const coreGrad = ctx.createRadialGradient(hcx, hcy, 0, hcx, hcy, hCoreR);
      coreGrad.addColorStop(0, `rgba(255, 224, 146, ${(0.06 + hf * 0.06).toFixed(3)})`);
      coreGrad.addColorStop(0.55, `rgba(238, 132, 42, ${(0.035 + hf * 0.035).toFixed(3)})`);
      coreGrad.addColorStop(1, 'rgba(190, 76, 18, 0)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(hcx - hCoreR, hcy - hCoreR, hCoreR * 2, hCoreR * 2);
      ctx.restore();

      // 3) Rising pixel-art embers from wall torches
      ctx.imageSmoothingEnabled = false;
      const basePixel = Math.max(2, Math.round(drawW / 480));
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers[i] = spawnEmber(pickTorchIndex(), false);
          continue;
        }
        const progress = e.life / e.maxLife;
        const draft = Math.sin(t * 3.1 + e.swayPhase) * (e.torchIndex === 0 ? 0.009 : 0.004);
        e.x += (e.vx + draft) * dt;
        e.y += e.vy * dt;

        const alpha = Math.sin(Math.min(1, progress * 3.5) * (Math.PI / 2)) * (1 - progress * progress);
        if (alpha <= 0.02) continue;

        const px = Math.round(drawX + e.x * drawW);
        const py = Math.round(drawY + e.y * drawH);
        const sz = Math.max(2, Math.round(basePixel * e.size * (1 - progress * 0.35)));
        ctx.fillStyle =
          progress < 0.35
            ? `rgba(255, 224, 134, ${(alpha * 0.92).toFixed(3)})`
            : progress < 0.72
              ? `rgba(242, 134, 48, ${(alpha * 0.82).toFixed(3)})`
              : `rgba(182, 64, 24, ${(alpha * 0.65).toFixed(3)})`;
        ctx.fillRect(px, py, sz, sz);
      }

      // 4) Sunlit / moonlit dust motes drifting through the lancet shafts
      if (curLight.dustLevel > 0.04) {
        const dr = Math.round(curLight.shaftR);
        const dg = Math.round(curLight.shaftG);
        const db = Math.round(curLight.shaftB);
        for (const m of dust) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.x < 0.845 || m.y > 0.74) {
            m.x = 0.905 + Math.random() * 0.032;
            m.y = 0.468 + Math.random() * 0.11;
          }
          const twinkle = 0.55 + 0.45 * Math.sin(t * 1.9 + m.phase);
          const px = Math.round(drawX + m.x * drawW);
          const py = Math.round(drawY + m.y * drawH);
          ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${(m.alpha * 1.35 * twinkle * curLight.dustLevel).toFixed(3)})`;
          ctx.fillRect(px, py, 2, 2);
        }
      }
    };

    const tick = (ts: number) => {
      rafId = 0;
      if (document.hidden || reducedMotion) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      elapsed += dt;
      drawFrame(elapsed, dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || reducedMotion || document.hidden || !loaded) return;
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (!rafId) return;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const onReady = () => {
      loaded = true;
      const plates = buildCleanPlates(img);
      dayPlate = plates.dayPlate;
      darkPlate = plates.darkPlate;
      resize();
      if (reducedMotion) drawFrame(0, 0);
      else startLoop();
    };

    img.onload = onReady;
    if (img.complete && img.naturalWidth > 0) onReady();

    return () => {
      stopLoop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reduceMotionQuery.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  return (
    <div className="ap05-title-stage" aria-hidden="true">
      <img className="ap05-title-art" src={titleBg} alt="" draggable={false} />
      <canvas ref={canvasRef} className="ap05-title-canvas" />
    </div>
  );
};
