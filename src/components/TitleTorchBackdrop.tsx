import React, { useEffect, useRef } from 'react';
import titleBg from '../assets/subterraneum/interface/title-key-art.jpg';
import type { TitleAtmosphere } from '../game/titleAtmosphere';
import { TitleFaunaSystem } from '../game/titleFauna';
import { TITLE_CAT_SPRITES } from './titleCatSprites';

interface CleanPatch {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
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
  /** Virtual pixel-art coordinates on the 418x235 native grid (flanking cross steps) */
  gx: number;
  gy: number;
  waxH: number;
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
  gx: number;
  gy: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface WindowDrop {
  gx: number;
  gy: number;
  speed: number;
  len: number;
  alpha: number;
  drift: number;
}

interface LightPreset {
  /** 0 = deep night dark plate, 1 = full daylight plate */
  dayPlateAlpha: number;
  /** Cool silver-blue window & volumetric cone tint (anchored near #AFC4E0) */
  beamR: number;
  beamG: number;
  beamB: number;
  /** Window glass & tight aperture luminance (0..1) */
  winStrength: number;
  /** Volumetric cone intensity (0..1 -> maps to ~15-30% peak screen/add) */
  coneStrength: number;
  /** Floor & steps light footprint intensity (0..1) */
  floorStrength: number;
  /** Cross front-face darkening strength (0..1) */
  crossDarken: number;
  /** Rim-light intensity on top/side edges of the cross (0..1) */
  rimStrength: number;
  /** Votive candles around the cross steps (0..1) */
  candleLevel: number;
  /** Pixel mist density in sanctuary (0..1) */
  mistLevel: number;
  /** Rain streaks inside lancet glass (0..1) */
  rainLevel: number;
  /** Snowflakes inside lancet glass (0..1) */
  snowLevel: number;
  /** Dust mote brightness inside lit rays (0..1) */
  dustLevel: number;
  /** Warm wall-torch prominence boost at night */
  torchBoost: number;
}

/** Native pixel-art virtual grid of title-key-art.jpg (1672x941 / 4 ≈ 418x235). */
const VIRT_W = 418;
const VIRT_H = 235;

/** Sanctuary optical sub-region in virtual pixels (strictly inside corridor; right pillar begins at x=396). */
const OPT_X0 = 266;
const OPT_Y0 = 106;
const OPT_W = 132; // x: 266..397
const OPT_H = 126; // y: 106..231

/** Exact gothic lancet window opening in virtual pixels (measured from title-key-art.jpg). */
const WIN_CX = 384.5;
const WIN_X0 = 380;
const WIN_X1 = 389;
const WIN_Y0 = 109;
const WIN_Y1 = 140;

/** 4x4 Bayer ordered dithering matrix (normalized 0..1) for authentic pixel-art gradients. */
const BAYER4 = [
  0 / 16, 8 / 16, 2 / 16, 10 / 16,
  12 / 16, 4 / 16, 14 / 16, 6 / 16,
  3 / 16, 11 / 16, 1 / 16, 9 / 16,
  15 / 16, 7 / 16, 13 / 16, 5 / 16,
];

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

/** Votive wax candles sitting on the sanctuary stone steps flanking the cross pedestal. */
const CROSS_CANDLES: readonly CandleSpec[] = [
  { gx: 376, gy: 148, waxH: 4, phase: 0.7 },
  { gx: 380, gy: 152, waxH: 3, phase: 2.9 },
  { gx: 391, gy: 149, waxH: 4, phase: 4.6 },
];

/** Warm secondary bounce points (iron chest rim & wet stone corridor reflections). */
const BOUNCE_LIGHTS = [
  { nx: 0.562, ny: 0.735, r: 0.115, alpha: 0.085, torchIndex: 0 },
  { nx: 0.768, ny: 0.845, r: 0.11, alpha: 0.11, torchIndex: 0 },
  { nx: 0.818, ny: 0.735, r: 0.068, alpha: 0.065, torchIndex: 1 },
] as const;

interface SanctuaryOptics {
  /** 1 where stone cross + stepped pedestal occlude window light */
  crossMask: Uint8Array;
  /** 0..1 rim-light strength on top & upper-side cross edges */
  rimMask: Float32Array;
  /** 0..1 tight cool halo immediately hugging cross silhouette */
  haloMask: Float32Array;
  /** 0..1 ray-cast volumetric cone intensity with true cross air-shadow carved out */
  volumetricLit: Float32Array;
  /** 0..1 volumetric shadow darkness wedge inside the cone behind the cross */
  volumetricShadow: Float32Array;
  /** 0..1 floor & steps light footprint (already excludes projected cross floor shadow) */
  floorLit: Float32Array;
  /** 0..1 elongated cross shadow projected onto sanctuary steps & corridor flagstones */
  floorShadow: Float32Array;
  /** 0..1 window-facing bevel glint mask on stone step & flagstone edges */
  bevelGlint: Float32Array;
  /** 0..1 gothic lancet window glass aperture glow */
  windowGlow: Float32Array;
  /** 0..1 ambient corridor mist distribution */
  mistMask: Float32Array;
}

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

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Quantizes a 0..1 intensity using 4x4 Bayer ordered dithering into crisp pixel-art brightness bands. */
function bayerQuantize(val: number, gx: number, gy: number, levels: number): number {
  if (val <= 0.028) return 0;
  const clamped = clamp01(val);
  const bayer = BAYER4[((gy & 3) << 2) | (gx & 3)];
  const scaled = clamped * levels + (bayer - 0.5) * 0.72;
  const q = Math.max(0, Math.min(levels, Math.floor(scaled + 0.5)));
  return q / levels;
}

/**
 * Exact gothic trefoil cross & stepped pedestal silhouette on the 418x235 native pixel grid
 * (verified directly against title-key-art.jpg).
 */
function isCrossPixel(gx: number, gy: number): boolean {
  // Top trefoil finial (y: 124..128, centered at x=384)
  if (gy === 124 && gx === 384) return true;
  if (gy === 125 && gx >= 383 && gx <= 385) return true;
  if (gy === 126 && gx >= 382 && gx <= 386) return true;
  if (gy === 127 && gx >= 383 && gx <= 385) return true;
  if (gy === 128 && gx >= 383 && gx <= 385) return true;

  // Horizontal arms with subtle trefoil tips (y: 129..132, x: 379..389)
  if (gy === 129 && (gx === 380 || gx === 388 || (gx >= 382 && gx <= 386))) return true;
  if (gy === 130 && gx >= 379 && gx <= 389) return true;
  if (gy === 131 && gx >= 379 && gx <= 389) return true;
  if (gy === 132 && (gx === 380 || gx === 388 || (gx >= 382 && gx <= 386))) return true;

  // Vertical shaft (y: 133..139, x: 383..385)
  if (gy >= 133 && gy <= 139 && gx >= 383 && gx <= 385) return true;

  // Stepped stone pedestal / altar plinth (y: 140..144)
  if (gy === 140 && gx >= 380 && gx <= 388) return true;
  if (gy === 141 && gx >= 379 && gx <= 389) return true;
  if (gy >= 142 && gy <= 144 && gx >= 377 && gx <= 390) return true;

  return false;
}

/** Exact gothic pointed lancet window glass silhouette on the 418x235 grid. */
function isWindowGlassPixel(gx: number, gy: number): boolean {
  if (gy < WIN_Y0 || gy > WIN_Y1) return false;
  // Pointed gothic arch narrows from y=117 up to apex at (384.5, 109)
  const archProgress = gy < 117 ? clamp01((gy - WIN_Y0) / (117 - WIN_Y0)) : 1;
  const halfW = 0.6 + Math.pow(archProgress, 0.72) * 3.9;
  return Math.abs(gx - WIN_CX) <= halfW;
}

/**
 * Precomputes all physically grounded pixel-art optical fields for the sanctuary once on load:
 * - Backlit cross occluder + 1-2px top/side rim light + subtle silhouette glow
 * - Ray-cast volumetric light cone strictly emerging from the lancet window opening,
 *   with a true widening & softening shadow wedge cast downward/forward by the cross
 * - Perspective floor/steps light footprint with projected cross shadow & stone bevel glints
 */
function buildSanctuaryOptics(img: HTMLImageElement): SanctuaryOptics {
  const n = OPT_W * OPT_H;
  const crossMask = new Uint8Array(n);
  const rimMask = new Float32Array(n);
  const haloMask = new Float32Array(n);
  const volumetricLit = new Float32Array(n);
  const volumetricShadow = new Float32Array(n);
  const floorLit = new Float32Array(n);
  const floorShadow = new Float32Array(n);
  const bevelGlint = new Float32Array(n);
  const windowGlow = new Float32Array(n);
  const mistMask = new Float32Array(n);

  // Sample downscaled 418x235 luminance directly from artwork to locate real step & flagstone bevels
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = VIRT_W;
  sampleCanvas.height = VIRT_H;
  const sctx = sampleCanvas.getContext('2d');
  let lumGrid: Float32Array | null = null;
  if (sctx) {
    sctx.drawImage(img, 0, 0, VIRT_W, VIRT_H);
    const d = sctx.getImageData(0, 0, VIRT_W, VIRT_H).data;
    lumGrid = new Float32Array(VIRT_W * VIRT_H);
    for (let i = 0; i < VIRT_W * VIRT_H; i++) {
      lumGrid[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
    }
  }

  const idxOf = (lx: number, ly: number) => ly * OPT_W + lx;

  // 1) Cross occluder & lancet window aperture masks
  for (let ly = 0; ly < OPT_H; ly++) {
    const gy = OPT_Y0 + ly;
    for (let lx = 0; lx < OPT_W; lx++) {
      const gx = OPT_X0 + lx;
      const i = idxOf(lx, ly);
      if (isCrossPixel(gx, gy)) crossMask[i] = 1;

      if (isWindowGlassPixel(gx, gy) && !crossMask[i]) {
        const dy = (gy - 118) / 22;
        const dx = (gx - WIN_CX) / 4.8;
        const core = clamp01(1 - (dx * dx * 0.5 + dy * dy * 0.35));
        windowGlow[i] = 0.58 + core * 0.42;
      }
    }
  }

  // 2) Rim light (1-2px on top & upper-side edges of cross/pedestal) + tight silhouette wrap glow
  const hasCross = (lx: number, ly: number) =>
    lx >= 0 && lx < OPT_W && ly >= 0 && ly < OPT_H && crossMask[idxOf(lx, ly)] === 1;

  for (let ly = 0; ly < OPT_H; ly++) {
    const gy = OPT_Y0 + ly;
    for (let lx = 0; lx < OPT_W; lx++) {
      const i = idxOf(lx, ly);
      if (crossMask[i]) {
        const openTop = !hasCross(lx, ly - 1);
        const openLeft = !hasCross(lx - 1, ly);
        const openRight = !hasCross(lx + 1, ly);
        const openTopDiag = !hasCross(lx - 1, ly - 1) || !hasCross(lx + 1, ly - 1);

        // Strongest rim on top crown, upper edges of horizontal arms, and top ledge of pedestal
        let rim = 0;
        if (openTop) rim = gy <= 132 ? 1.0 : gy <= 141 ? 0.78 : 0.45;
        else if (openLeft || openRight) rim = gy <= 132 ? 0.72 : gy <= 139 ? 0.48 : 0.25;
        else if (openTopDiag && gy <= 132) rim = 0.42;
        // 2nd inner bevel pixel on upper cross arms & finial
        if (rim === 0 && gy <= 131 && !hasCross(lx, ly - 2)) rim = 0.28;
        rimMask[i] = rim;
      } else {
        // Subtle tight 1-2px atmospheric glow hugging the outside of the backlit cross silhouette
        const d1 =
          hasCross(lx - 1, ly) ||
          hasCross(lx + 1, ly) ||
          hasCross(lx, ly - 1) ||
          hasCross(lx, ly + 1);
        const d2 =
          hasCross(lx - 2, ly) ||
          hasCross(lx + 2, ly) ||
          hasCross(lx, ly - 2) ||
          hasCross(lx - 1, ly - 1) ||
          hasCross(lx + 1, ly - 1);
        if (gy >= 122 && gy <= 144) {
          if (d1) haloMask[i] = 0.55;
          else if (d2) haloMask[i] = 0.22;
        }
      }
    }
  }

  // 3) Ray-cast volumetric light cone emerging strictly from the lancet window width,
  //    expanding slightly left & down toward the viewer, with true 2D cross occlusion!
  //    Light direction projects slightly left as it travels forward/down: center drifts left by ~0.36 px per dy.
  const CONE_DRIFT = -0.36;
  const RAY_SAMPLES = 7;

  // Helper: check if line segment from (x0, y0) to (x1, y1) hits the cross occluder
  const rayBlockedByCross = (x0: number, y0: number, x1: number, y1: number): boolean => {
    // Only rays crossing the cross vertical span [124..144] can be blocked
    if (y0 < 124 || y1 > 144) return false;
    const steps = 16;
    for (let s = 1; s < steps; s++) {
      const u = s / steps;
      const sx = x0 + (x1 - x0) * u;
      const sy = y0 + (y1 - y0) * u;
      if (sy < 123.5 || sy > 144.5) continue;
      if (isCrossPixel(Math.round(sx), Math.round(sy))) return true;
    }
    return false;
  };

  for (let ly = 0; ly < OPT_H; ly++) {
    const gy = OPT_Y0 + ly;
    for (let lx = 0; lx < OPT_W; lx++) {
      const gx = OPT_X0 + lx;
      const i = idxOf(lx, ly);

      // Strictly stay inside the receding right corridor wall (foreground stone pillar starts at gx = 395)
      const rightWallX = gy < 118 ? 389 + (gy - 109) * 0.6 : gy < 156 ? 394.5 : 395.5 - (gy - 156) * 0.08;
      const rightEdgeFade = smoothstep((rightWallX - gx) / 3.5);
      if (rightEdgeFade <= 0.005) continue;

      // Left corridor colonnade arch boundary (recedes cleanly toward the sanctuary)
      const leftWallX =
        gy < 125
          ? 375 - (gy - 109) * 0.45
          : gy < 160
            ? 368 - (gy - 125) * 0.85
            : 338 - (gy - 160) * 0.92;
      const leftWallFade = smoothstep((gx - leftWallX) / 6.0);
      if (leftWallFade <= 0.005) continue;

      const corridorMask = rightEdgeFade * leftWallFade;

      // Cone geometry: starts precisely in the lancet window width [380..389] at y=109..132,
      // then widens gradually as it comes forward & slightly left toward the viewer
      if (gy >= WIN_Y0 && gy <= 224) {
        const distY = Math.max(0, gy - 118);
        const coneCenter = WIN_CX + distY * CONE_DRIFT;
        // Exact window half-width (4.5px) at the window, expanding softly toward the floor
        const coneHalfW = 4.6 + distY * 0.44;
        const normX = Math.abs(gx - coneCenter) / coneHalfW;

        if (normX < 1.08) {
          // Soft bell-shaped lateral edge (zero hard polygon line!)
          const radial = Math.pow(clamp01(1 - normX / 1.08), 1.45);
          // Top aperture fade right at gothic apex
          const topFade = smoothstep((gy - WIN_Y0) / 5.0);
          // Natural inverse-distance attenuation toward floor
          const depthFalloff = 1 / (1 + distY * 0.0155);
          const bottomFade = smoothstep((224 - gy) / 26);

          let baseCone = radial * topFade * depthFalloff * bottomFade * corridorMask;

          // Above the cross apex (y < 124), strictly confine light to the window glass & tight opening
          if (gy < 125) {
            const winHalf = isWindowGlassPixel(gx, gy) ? 1.0 : smoothstep((5.8 - Math.abs(gx - WIN_CX)) / 2.6);
            baseCone *= winHalf;
          }

          if (baseCone > 0.008 && !crossMask[i]) {
            // Area-light ray marching across the lancet window width to compute realistic shadow wedge + penumbra!
            let unblocked = 0;
            if (gy <= 125) {
              unblocked = 1;
            } else {
              // Spread increases gently with distance from cross -> softer penumbra farther down the corridor
              const spread = 3.2 + Math.max(0, gy - 140) * 0.045;
              const winTargetY = Math.max(WIN_Y0 + 2, Math.min(131, gy - 14 - distY * 0.25));
              for (let s = 0; s < RAY_SAMPLES; s++) {
                const frac = s / (RAY_SAMPLES - 1) - 0.5; // -0.5..+0.5
                const targetX = WIN_CX + frac * spread * 2;
                const targetY = winTargetY + Math.abs(frac) * 5;
                if (!rayBlockedByCross(gx, gy, targetX, targetY)) {
                  unblocked++;
                }
              }
              unblocked /= RAY_SAMPLES;
            }

            // Boost rays streaming through the gaps right under the arms & past the cross sides
            const underArmBoost =
              gy >= 133 && gy <= 168 && unblocked > 0.55 && Math.abs(gx - (WIN_CX + (gy - 134) * CONE_DRIFT)) < 14
                ? 1.18
                : 1.0;

            volumetricLit[i] = clamp01(baseCone * (0.08 + 0.92 * unblocked) * underArmBoost);
            // Air shadow wedge inside the cone directly cast by the cross
            if (gy >= 131) {
              const shadowWeight = (1 - unblocked) * radial * depthFalloff * bottomFade * corridorMask;
              volumetricShadow[i] = clamp01(shadowWeight * smoothstep((gy - 130) / 5));
            }
          }
        }
      }

      // 4) Sanctuary steps & corridor floor light footprint + projected cross shadow + bevel glints
      if (gy >= 144 && gy <= 228) {
        const floorDist = gy - 144; // 0 at cross pedestal base -> 84 near foreground flagstones
        // Elongated perspective light footprint stretching down-left from altar toward viewer
        const footCenter = 383.5 + floorDist * -0.44;
        const footHalfW = 13.5 + floorDist * 0.42;
        const fNormX = Math.abs(gx - footCenter) / footHalfW;

        if (fNormX < 1.0) {
          const lateral = Math.pow(1 - fNormX * fNormX, 1.35);
          const nearFade = smoothstep(floorDist / 3.5);
          const farFade = 1 / (1 + floorDist * 0.019) * smoothstep((228 - gy) / 22);
          const rawFoot = lateral * nearFade * farFade * corridorMask;

          if (rawFoot > 0.01) {
            // Projected elongated shadow of the cross onto steps & floor!
            // Sharp near pedestal (floorDist 0..14), widening & softening further down the corridor
            const penumbra = 0.65 + floorDist * 0.085;
            const shCenter = 383.5 + floorDist * -0.45;
            const dxSh = Math.abs(gx - shCenter);

            // Pedestal base shadow (floorDist 0..8)
            const baseW = 6.2 - floorDist * 0.32;
            const inBase = floorDist < 9 ? smoothstep((baseW + penumbra - dxSh) / (penumbra * 1.4)) * smoothstep((9 - floorDist) / 3) : 0;

            // Vertical stem shadow stretching down the steps & flagstones (floorDist 4..62)
            const stemW = 2.0 + floorDist * 0.045;
            const inStem =
              floorDist >= 3 && floorDist <= 68
                ? smoothstep((stemW + penumbra - dxSh) / (penumbra * 1.6)) *
                  smoothstep((floorDist - 2) / 3) *
                  smoothstep((68 - floorDist) / 14)
                : 0;

            // Projected horizontal crossbars shadow across mid-corridor flagstones (floorDist 26..40)
            const barCenterY = 32;
            const barHalfH = 3.2 + penumbra * 0.65;
            const barHalfW = 11.5 + floorDist * 0.14;
            const inBarY = smoothstep((barHalfH - Math.abs(floorDist - barCenterY)) / (penumbra * 1.3));
            const inBarX = smoothstep((barHalfW + penumbra - dxSh) / (penumbra * 1.6));
            const inArms = inBarX * inBarY;

            // Distance attenuation of floor shadow sharpness
            const shDecay = 1 / (1 + floorDist * 0.015);
            const projShadow = clamp01(Math.max(inBase, inStem, inArms) * shDecay);

            floorShadow[i] = clamp01(projShadow * rawFoot * 1.25);
            floorLit[i] = clamp01(rawFoot * (1 - projShadow * 0.86));

            // Window-facing stone step & flagstone bevel highlights (outside projected shadow!)
            if (lumGrid && projShadow < 0.45 && gy >= 145 && gy < VIRT_H - 1) {
              const curLum = lumGrid[gy * VIRT_W + gx];
              const aboveLum = lumGrid[(gy - 1) * VIRT_W + gx];
              const edgeDelta = curLum - aboveLum;
              // Crisp horizontal step risers / lit flagstone tops facing the window
              const isStepBand = gy === 145 || gy === 148 || gy === 151 || gy === 154;
              if (edgeDelta > 0.032 || (isStepBand && edgeDelta > 0.012)) {
                const glint = clamp01((edgeDelta - 0.012) * 9.5) * floorLit[i];
                bevelGlint[i] = clamp01(glint * (isStepBand ? 1.35 : 1.0));
              }
            }
          }
        }
      }

      // 5) Low sanctuary mist mask along steps & deep corridor floor
      if (gy >= 142 && gy <= 212) {
        const my = (gy - 166) / 32;
        const mx = (gx - 365) / 48;
        mistMask[i] = clamp01((1 - mx * mx * 0.65 - my * my * 0.85) * corridorMask);
      }
    }
  }

  return {
    crossMask,
    rimMask,
    haloMask,
    volumetricLit,
    volumetricShadow,
    floorLit,
    floorShadow,
    bevelGlint,
    windowGlow,
    mistMask,
  };
}

function targetLightForAtmosphere(atmo: TitleAtmosphere): LightPreset {
  const { dayPhase, weather, moonIllumination } = atmo;

  // Full 4 dayPhase × 6 weather = 24 physically differentiated lighting states:
  // Every combination has its own sky color temperature, window luminance, volumetric cone,
  // floor bounce, silhouette rim, precipitation/mist layers, votive candles, and torch contrast.

  // ── NIGHT (20:30 – 05:00) ─────────────────────────────────────────────────────────────────
  if (dayPhase === 'night') {
    if (weather === 'clear') {
      // Moon-phase responsive: subtle starlit sanctuary on new moon, crisp silver-cobalt shafts on full moon
      const moonFactor = 0.16 + moonIllumination * 0.84;
      return {
        dayPlateAlpha: 0.02 + moonFactor * 0.2,
        beamR: 146,
        beamG: 188,
        beamB: 242, // crisp cobalt-silver moonlight
        winStrength: 0.18 + moonFactor * 0.68,
        coneStrength: 0.12 + moonFactor * 0.84,
        floorStrength: 0.1 + moonFactor * 0.68,
        crossDarken: 0.68 + moonFactor * 0.26,
        rimStrength: 0.24 + moonFactor * 0.8,
        candleLevel: 0.94,
        mistLevel: 0.12,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.18 + moonFactor * 0.68,
        torchBoost: 1.14,
      };
    }

    if (weather === 'cloudy') {
      // Heavy overcast night ("noc zataženo"): muted slate-indigo glass glow, almost zero shaft, warm candles & torches lead
      return {
        dayPlateAlpha: 0.04,
        beamR: 92,
        beamG: 108,
        beamB: 136,
        winStrength: 0.22,
        coneStrength: 0.07,
        floorStrength: 0.08,
        crossDarken: 0.72,
        rimStrength: 0.22,
        candleLevel: 0.96,
        mistLevel: 0.16,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0,
        torchBoost: 1.16,
      };
    }

    if (weather === 'fog') {
      // Nocturnal sanctuary mist hugging the steps, pale diffused lancet glow, warm candles piercing haze
      return {
        dayPlateAlpha: 0.05,
        beamR: 122,
        beamG: 140,
        beamB: 158,
        winStrength: 0.28,
        coneStrength: 0.16,
        floorStrength: 0.12,
        crossDarken: 0.7,
        rimStrength: 0.26,
        candleLevel: 0.96,
        mistLevel: 0.92,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0,
        torchBoost: 1.14,
      };
    }

    if (weather === 'rain') {
      // Wet dark night with rain streaks behind dim glass and cool damp sheen on stone steps
      return {
        dayPlateAlpha: 0.03,
        beamR: 102,
        beamG: 126,
        beamB: 158,
        winStrength: 0.18,
        coneStrength: 0.06,
        floorStrength: 0.1,
        crossDarken: 0.76,
        rimStrength: 0.22,
        candleLevel: 0.96,
        mistLevel: 0.34,
        rainLevel: 0.82,
        snowLevel: 0,
        dustLevel: 0,
        torchBoost: 1.16,
      };
    }

    if (weather === 'snow') {
      // Crisp winter night: falling snow in the lancet & bright cold bounce off outdoor snowpack
      return {
        dayPlateAlpha: 0.14,
        beamR: 166,
        beamG: 198,
        beamB: 236,
        winStrength: 0.42,
        coneStrength: 0.28,
        floorStrength: 0.32,
        crossDarken: 0.74,
        rimStrength: 0.48,
        candleLevel: 0.92,
        mistLevel: 0.2,
        rainLevel: 0,
        snowLevel: 0.92,
        dustLevel: 0.16,
        torchBoost: 1.12,
      };
    }

    // Night + storm: pitch-dark tempest indigo so lightning bolts create maximum contrast
    return {
      dayPlateAlpha: 0.01,
      beamR: 82,
      beamG: 102,
      beamB: 138,
      winStrength: 0.1,
      coneStrength: 0.04,
      floorStrength: 0.05,
      crossDarken: 0.84,
      rimStrength: 0.18,
      candleLevel: 0.98,
      mistLevel: 0.4,
      rainLevel: 1.0,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.18,
    };
  }

  // ── DAWN (05:00 – 08:00) ──────────────────────────────────────────────────────────────────
  if (dayPhase === 'dawn') {
    if (weather === 'clear') {
      return {
        dayPlateAlpha: 0.82,
        beamR: 248,
        beamG: 208,
        beamB: 168, // warm rose-apricot sunrise
        winStrength: 1.08,
        coneStrength: 1.1,
        floorStrength: 0.98,
        crossDarken: 0.8,
        rimStrength: 1.08,
        candleLevel: 0,
        mistLevel: 0.22,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.88,
        torchBoost: 1.02,
      };
    }

    if (weather === 'cloudy') {
      return {
        dayPlateAlpha: 0.64,
        beamR: 186,
        beamG: 192,
        beamB: 212, // muted cool mauve-silver overcast dawn
        winStrength: 0.78,
        coneStrength: 0.68,
        floorStrength: 0.66,
        crossDarken: 0.78,
        rimStrength: 0.76,
        candleLevel: 0,
        mistLevel: 0.26,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.42,
        torchBoost: 1.05,
      };
    }

    if (weather === 'fog') {
      return {
        dayPlateAlpha: 0.62,
        beamR: 224,
        beamG: 206,
        beamB: 192, // pearlescent rose-mist morning
        winStrength: 0.82,
        coneStrength: 0.66,
        floorStrength: 0.56,
        crossDarken: 0.76,
        rimStrength: 0.78,
        candleLevel: 0.74,
        mistLevel: 0.92,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.35,
        torchBoost: 1.05,
      };
    }

    if (weather === 'rain') {
      return {
        dayPlateAlpha: 0.42,
        beamR: 160,
        beamG: 182,
        beamB: 208, // damp cool slate-blue rainy dawn
        winStrength: 0.56,
        coneStrength: 0.42,
        floorStrength: 0.46,
        crossDarken: 0.8,
        rimStrength: 0.58,
        candleLevel: 0.78,
        mistLevel: 0.42,
        rainLevel: 0.78,
        snowLevel: 0,
        dustLevel: 0,
        torchBoost: 1.08,
      };
    }

    if (weather === 'snow') {
      return {
        dayPlateAlpha: 0.68,
        beamR: 208,
        beamG: 216,
        beamB: 238, // pale frost-rose winter dawn
        winStrength: 0.86,
        coneStrength: 0.74,
        floorStrength: 0.72,
        crossDarken: 0.78,
        rimStrength: 0.86,
        candleLevel: 0.66,
        mistLevel: 0.28,
        rainLevel: 0,
        snowLevel: 0.9,
        dustLevel: 0.3,
        torchBoost: 1.06,
      };
    }

    // Dawn + storm
    return {
      dayPlateAlpha: 0.16,
      beamR: 126,
      beamG: 150,
      beamB: 188, // dark tempest daybreak
      winStrength: 0.32,
      coneStrength: 0.22,
      floorStrength: 0.2,
      crossDarken: 0.86,
      rimStrength: 0.4,
      candleLevel: 0.92,
      mistLevel: 0.46,
      rainLevel: 1.0,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.14,
    };
  }

  // ── DUSK / VESPERS (17:00 – 20:30) ────────────────────────────────────────────────────────
  if (dayPhase === 'dusk') {
    if (weather === 'clear') {
      return {
        dayPlateAlpha: 0.58,
        beamR: 246,
        beamG: 174,
        beamB: 124, // deep copper-amber Vespers sunset
        winStrength: 0.96,
        coneStrength: 1.0,
        floorStrength: 0.86,
        crossDarken: 0.84,
        rimStrength: 1.04,
        candleLevel: 0.78,
        mistLevel: 0.08,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.72,
        torchBoost: 1.08,
      };
    }

    if (weather === 'cloudy') {
      return {
        dayPlateAlpha: 0.36,
        beamR: 162,
        beamG: 166,
        beamB: 202, // moody twilight violet-slate overcast dusk
        winStrength: 0.6,
        coneStrength: 0.48,
        floorStrength: 0.46,
        crossDarken: 0.84,
        rimStrength: 0.62,
        candleLevel: 0.84,
        mistLevel: 0.16,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.24,
        torchBoost: 1.1,
      };
    }

    if (weather === 'fog') {
      return {
        dayPlateAlpha: 0.32,
        beamR: 172,
        beamG: 172,
        beamB: 196, // dusky lavender-grey evening mist
        winStrength: 0.54,
        coneStrength: 0.38,
        floorStrength: 0.34,
        crossDarken: 0.82,
        rimStrength: 0.54,
        candleLevel: 0.88,
        mistLevel: 0.92,
        rainLevel: 0,
        snowLevel: 0,
        dustLevel: 0.14,
        torchBoost: 1.1,
      };
    }

    if (weather === 'rain') {
      return {
        dayPlateAlpha: 0.22,
        beamR: 136,
        beamG: 158,
        beamB: 194, // dark evening rain slate
        winStrength: 0.42,
        coneStrength: 0.26,
        floorStrength: 0.3,
        crossDarken: 0.86,
        rimStrength: 0.44,
        candleLevel: 0.9,
        mistLevel: 0.38,
        rainLevel: 0.8,
        snowLevel: 0,
        dustLevel: 0,
        torchBoost: 1.12,
      };
    }

    if (weather === 'snow') {
      return {
        dayPlateAlpha: 0.4,
        beamR: 174,
        beamG: 196,
        beamB: 232, // icy twilight blue winter dusk
        winStrength: 0.66,
        coneStrength: 0.52,
        floorStrength: 0.52,
        crossDarken: 0.82,
        rimStrength: 0.68,
        candleLevel: 0.86,
        mistLevel: 0.24,
        rainLevel: 0,
        snowLevel: 0.9,
        dustLevel: 0.2,
        torchBoost: 1.1,
      };
    }

    // Dusk + storm
    return {
      dayPlateAlpha: 0.1,
      beamR: 108,
      beamG: 130,
      beamB: 170, // menacing dark tempest dusk
      winStrength: 0.24,
      coneStrength: 0.14,
      floorStrength: 0.14,
      crossDarken: 0.88,
      rimStrength: 0.32,
      candleLevel: 0.96,
      mistLevel: 0.44,
      rainLevel: 1.0,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.16,
    };
  }

  // ── DAYTIME (08:00 – 17:00) ───────────────────────────────────────────────────────────────
  if (weather === 'clear') {
    return {
      dayPlateAlpha: 1.0,
      beamR: 255,
      beamG: 234,
      beamB: 192, // radiant sunlit alabaster-gold shafts
      winStrength: 1.24,
      coneStrength: 1.26,
      floorStrength: 1.16,
      crossDarken: 0.88,
      rimStrength: 1.22,
      candleLevel: 0,
      mistLevel: 0,
      rainLevel: 0,
      snowLevel: 0,
      dustLevel: 1.0,
      torchBoost: 0.94,
    };
  }

  if (weather === 'storm') {
    return {
      dayPlateAlpha: 0.2,
      beamR: 138,
      beamG: 168,
      beamB: 208, // dark tempest slate-indigo
      winStrength: 0.38,
      coneStrength: 0.32,
      floorStrength: 0.28,
      crossDarken: 0.86,
      rimStrength: 0.48,
      candleLevel: 0.9,
      mistLevel: 0.42,
      rainLevel: 1.0,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.12,
    };
  }

  if (weather === 'fog') {
    return {
      dayPlateAlpha: 0.66,
      beamR: 184,
      beamG: 202,
      beamB: 218, // pale misty silver
      winStrength: 0.78,
      coneStrength: 0.72,
      floorStrength: 0.58,
      crossDarken: 0.74,
      rimStrength: 0.74,
      candleLevel: 0.35,
      mistLevel: 0.94,
      rainLevel: 0,
      snowLevel: 0,
      dustLevel: 0.24,
      torchBoost: 1.02,
    };
  }

  if (weather === 'rain') {
    return {
      dayPlateAlpha: 0.48,
      beamR: 154,
      beamG: 184,
      beamB: 218, // cool rainy steel-blue
      winStrength: 0.66,
      coneStrength: 0.58,
      floorStrength: 0.62,
      crossDarken: 0.8,
      rimStrength: 0.72,
      candleLevel: 0.45,
      mistLevel: 0.34,
      rainLevel: 0.8,
      snowLevel: 0,
      dustLevel: 0,
      torchBoost: 1.06,
    };
  }

  if (weather === 'snow') {
    return {
      dayPlateAlpha: 0.78,
      beamR: 196,
      beamG: 222,
      beamB: 248, // crisp winter glacial-blue
      winStrength: 0.94,
      coneStrength: 0.86,
      floorStrength: 0.82,
      crossDarken: 0.8,
      rimStrength: 0.94,
      candleLevel: 0.35,
      mistLevel: 0.24,
      rainLevel: 0,
      snowLevel: 0.92,
      dustLevel: 0.34,
      torchBoost: 1.03,
    };
  }

  // Cloudy day — classic cool silver-blue (#AFC4E0) contrasting warm torches
  return {
    dayPlateAlpha: 0.82,
    beamR: 175,
    beamG: 196,
    beamB: 224, // #AFC4E0
    winStrength: 0.94,
    coneStrength: 0.94,
    floorStrength: 0.88,
    crossDarken: 0.82,
    rimStrength: 0.96,
    candleLevel: 0,
    mistLevel: 0.1,
    rainLevel: 0,
    snowLevel: 0,
    dustLevel: 0.72,
    torchBoost: 1.0,
  };
}

/**
 * Builds two offscreen clean-plate copies of title-key-art.jpg once on load:
 * - dayPlate: wall flames erased, baked corridor haze calmed so dynamic ray-cast shafts & shadows own the lighting
 * - darkPlate: nocturnal sanctuary with baked cool daylight suppressed for moonlit/stormy/dark nights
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
  const lancetXStart = Math.floor(0.904 * w);
  const lancetXEnd = Math.floor(0.942 * w);
  const lancetYStart = Math.floor(0.458 * h);
  const lancetYEnd = Math.floor(0.605 * h);

  const sancX0 = Math.floor(0.72 * w);
  const sancX1 = Math.floor(0.946 * w);
  const sancY0 = Math.floor(0.42 * h);
  const sancY1 = Math.floor(0.94 * h);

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

      // Keep crisp diamond leaded glass bright in dayPlate, while slightly calming pre-baked corridor haze
      // so our ray-cast cross shadow & volumetric cone read with clean contrast
      if (inLancetY && x >= lancetXStart && x <= lancetXEnd && sB > sR + 6 && sB > 86) {
        const boost = Math.min(1, (sB - 86) / 90);
        dR = Math.min(255, Math.round(dR * (1 - boost * 0.35) + sR * (boost * 0.45)));
        dG = Math.min(255, Math.round(dG * (1 - boost * 0.42) + sG * (boost * 0.54)));
        dB = Math.min(255, Math.round(dB * (1 - boost * 0.5) + sB * (boost * 0.64)));
      } else if (inSancY && x >= sancX0 && x <= sancX1 && y > lancetYEnd && sB > sR + 4) {
        // Gently subdue baked cool shaft streaks below the window so our masked cross-shadow shafts take over
        const calm = Math.min(0.42, ((sB - sR - 4) / 34) * 0.42);
        dR = Math.round(dR * (1 - calm * 0.72));
        dG = Math.round(dG * (1 - calm * 0.78));
        dB = Math.round(dB * (1 - calm * 0.85));
      }

      dayOut[idx] = dR;
      dayOut[idx + 1] = dG;
      dayOut[idx + 2] = dB;
      dayOut[idx + 3] = 255;

      // Nocturnal plate: suppress baked cool daylight in window & sanctuary into deep night indigo
      if (inSancY && x >= sancX0 && x <= sancX1) {
        const coolness = sB - sR;
        const lum = (sR + sG + sB) / 3;
        const xFadeL = smoothstep((x - sancX0) / (w * 0.08));
        const xFadeR = smoothstep((sancX1 - x) / (w * 0.012));
        const coolMask = coolness > 2 ? Math.min(1, (coolness - 2) / 24) : 0;
        const brightGlass =
          x >= lancetXStart && x <= lancetXEnd && y >= lancetYStart && y <= Math.floor(0.62 * h) && lum > 88
            ? Math.min(1, (lum - 88) / 80)
            : 0;
        const suppress = Math.max(coolMask * 0.9, brightGlass * 0.95) * xFadeL * xFadeR;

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
    const dust: DustMote[] = Array.from({ length: 18 }, () => ({
      gx: 342 + Math.random() * 48,
      gy: 118 + Math.random() * 88,
      vx: -0.95 - Math.random() * 1.1,
      vy: 1.45 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
    }));
    const drops: WindowDrop[] = Array.from({ length: 24 }, () => ({
      gx: WIN_X0 + Math.random() * (WIN_X1 - WIN_X0),
      gy: WIN_Y0 + Math.random() * (WIN_Y1 - WIN_Y0),
      speed: 44 + Math.random() * 38,
      len: 2.5 + Math.random() * 3.0,
      alpha: 0.3 + Math.random() * 0.5,
      drift: -9 - Math.random() * 6,
    }));
    const fauna = new TitleFaunaSystem(atmoRef.current, TITLE_CAT_SPRITES);

    // Dedicated pixel-art offscreen layers (exact 418x235 native pixel block grid!)
    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.width = OPT_W;
    shadeCanvas.height = OPT_H;
    const shadeCtx = shadeCanvas.getContext('2d');
    const shadeImg = shadeCtx ? shadeCtx.createImageData(OPT_W, OPT_H) : null;

    const lightCanvas = document.createElement('canvas');
    lightCanvas.width = OPT_W;
    lightCanvas.height = OPT_H;
    const lightCtx = lightCanvas.getContext('2d');
    const lightImg = lightCtx ? lightCtx.createImageData(OPT_W, OPT_H) : null;

    let curLight: LightPreset = { ...targetLightForAtmosphere(atmoRef.current) };
    let dayPlate: HTMLCanvasElement | null = null;
    let darkPlate: HTMLCanvasElement | null = null;
    let optics: SanctuaryOptics | null = null;
    let lastOptKey = '';

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let loaded = false;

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

    /**
     * Renders the ordered pixel-art Sanctuary Optical Layers onto the 132x126 virtual pixel buffers:
     *   shadeCanvas (normal alpha darken):
     *     - Layer 2: Backlit front-face darkening of the cross & pedestal
     *     - Layer 3a: Projected elongated cross shadow on steps & floor
     *     - Layer 4a: Subtle volumetric shadow wedge inside the air cone
     *   lightCanvas (screen/add pixel-art luminance with 4x4 Bayer dithering):
     *     - Layer 3b: Floor & steps cool light footprint + window-facing stone bevel glints
     *     - Layer 4b: Volumetric light cone emerging strictly from window width with cross shadow masked out
     *     - Layer 5: 1-2px crisp silver-blue rim light on upper/side cross edges + tight silhouette wrap
     */
    const updateSanctuaryBuffers = (
      L: LightPreset,
      flash: number,
      breath: number,
      mistPhase: number
    ) => {
      if (!optics || !shadeCtx || !shadeImg || !lightCtx || !lightImg) return;

      const br = Math.round(lerp(L.beamR, 226, flash));
      const bg = Math.round(lerp(L.beamG, 240, flash));
      const bb = Math.round(lerp(L.beamB, 255, flash));

      const winS = Math.min(1.55, L.winStrength * breath + flash * 0.95);
      const coneS = Math.min(1.55, L.coneStrength * breath + flash * 0.78);
      const floorS = Math.min(1.5, L.floorStrength * breath + flash * 0.7);
      const darkS = Math.min(1.0, L.crossDarken + flash * 0.25);
      const rimS = Math.min(1.55, L.rimStrength * breath + flash * 0.9);
      const mistS = L.mistLevel;

      // Throttle pixel buffer rebuild to ~15 Hz when only breathing/mist shifts (instant on flash/preset change)
      const optKey = `${br},${bg},${bb}|${Math.round(winS * 40)},${Math.round(coneS * 40)},${Math.round(floorS * 40)},${Math.round(darkS * 25)},${Math.round(rimS * 40)},${Math.round(mistS * 20)},${Math.floor(mistPhase * 6)}`;
      if (optKey === lastOptKey) return;
      lastOptKey = optKey;

      const sData = shadeImg.data;
      const lData = lightImg.data;
      const {
        crossMask,
        rimMask,
        haloMask,
        volumetricLit,
        volumetricShadow,
        floorLit,
        floorShadow,
        bevelGlint,
        windowGlow,
        mistMask,
      } = optics;

      // Highlight rim color derived dynamically from the active atmospheric beam spectrum
      const rimR = Math.min(255, Math.round(br * 1.15 + 24));
      const rimG = Math.min(255, Math.round(bg * 1.14 + 22));
      const rimB = Math.min(255, Math.round(bb * 1.1 + 18));

      for (let ly = 0; ly < OPT_H; ly++) {
        const gy = OPT_Y0 + ly;
        for (let lx = 0; lx < OPT_W; lx++) {
          const gx = OPT_X0 + lx;
          const i = ly * OPT_W + lx;
          const p = i * 4;

          // ── 1) DARKENING / SHADOW BUFFER (Layer 2: Cross Silhouette + Floor Shadow + Air Shadow Wedge) ──
          let shade = 0;
          if (crossMask[i]) {
            // Backlit cross & pedestal face darkened for crisp silhouette contrast (preserve top rim pixels)
            const faceFactor = rimMask[i] > 0.6 ? 0.14 : 1.0;
            shade = Math.max(shade, 0.58 * darkS * faceFactor);
          } else {
            // Projected elongated cross shadow on steps & floor (sharp at pedestal, softer farther out)
            if (floorShadow[i] > 0.02 && floorS > 0.05) {
              const fSh = bayerQuantize(floorShadow[i] * Math.min(1.15, floorS * 1.02), gx, gy, 6);
              shade = Math.max(shade, fSh * 0.56);
            }
            // Volumetric shadow wedge inside the air cone directly behind the cross
            if (volumetricShadow[i] > 0.02 && coneS > 0.08) {
              const vSh = bayerQuantize(volumetricShadow[i] * Math.min(1.1, coneS * 0.92), gx, gy, 6);
              shade = Math.max(shade, vSh * 0.32);
            }
          }

          if (shade > 0.01) {
            sData[p] = 7;
            sData[p + 1] = 10;
            sData[p + 2] = 18;
            sData[p + 3] = Math.round(clamp01(shade) * 255);
          } else {
            sData[p + 3] = 0;
          }

          // ── 2) ADDITIVE / SCREEN PIXEL-ART LIGHT BUFFER (Floor + Volumetric Cone + Window + Rim + Mist) ──
          // Quantized with 4x4 Bayer ordered dithering so every transition stays true pixel-art!
          let lightVal = 0;
          let isRim = false;

          // Layer 3b: Elongated corridor floor & steps light footprint (already excludes projected cross shadow)
          if (floorLit[i] > 0.02 && floorS > 0.02) {
            const qFloor = bayerQuantize(floorLit[i] * floorS, gx, gy, 6);
            lightVal = Math.max(lightVal, qFloor * 0.36);
          }

          // Layer 3c: Crisp highlights on window-facing edges of steps & flagstones
          if (bevelGlint[i] > 0.04 && floorS > 0.08) {
            const qGlint = bayerQuantize(bevelGlint[i] * floorS, gx, gy, 4);
            lightVal = Math.max(lightVal, qGlint * 0.54);
          }

          // Layer 4b: Volumetric cone emerging strictly from window width with cross shadow carved out
          if (volumetricLit[i] > 0.02 && coneS > 0.02) {
            const qCone = bayerQuantize(volumetricLit[i] * coneS, gx, gy, 7);
            lightVal = Math.max(lightVal, qCone * 0.38);
          }

          // Window glass aperture luminance (radiant on clear sunny days, silvery on cloudy/moonlit nights)
          if (windowGlow[i] > 0.02 && winS > 0.02) {
            const qWin = bayerQuantize(windowGlow[i] * winS, gx, gy, 6);
            lightVal = Math.max(lightVal, qWin * 0.62);
          }

          // Tight atmospheric glow hugging the outside of the backlit cross silhouette
          if (haloMask[i] > 0.02 && rimS > 0.05) {
            const qHalo = bayerQuantize(haloMask[i] * rimS, gx, gy, 4);
            lightVal = Math.max(lightVal, qHalo * 0.42);
          }

          // Low creeping pixel-art mist along steps & floor in fog / dawn / rain
          if (mistS > 0.05 && mistMask[i] > 0.04) {
            const wave =
              0.5 +
              0.32 * Math.sin(gx * 0.11 + mistPhase * 1.6 + gy * 0.05) +
              0.18 * Math.cos(gx * 0.19 - mistPhase * 1.1);
            const qMist = bayerQuantize(mistMask[i] * mistS * wave, gx, gy, 5);
            lightVal = Math.max(lightVal, qMist * 0.26);
          }

          // Layer 5: Crisp 1-2px Rim Light on top crown & upper sides of the cross
          if (rimMask[i] > 0.01 && rimS > 0.05) {
            const qRim = bayerQuantize(rimMask[i] * rimS, gx, gy, 4);
            if (qRim * 0.86 > lightVal) {
              lightVal = qRim * 0.86;
              isRim = true;
            }
          }

          if (lightVal > 0.008) {
            lData[p] = isRim ? rimR : br;
            lData[p + 1] = isRim ? rimG : bg;
            lData[p + 2] = isRim ? rimB : bb;
            lData[p + 3] = Math.round(clamp01(lightVal) * 255);
          } else {
            lData[p + 3] = 0;
          }
        }
      }

      shadeCtx.putImageData(shadeImg, 0, 0);
      lightCtx.putImageData(lightImg, 0, 0);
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

    /** Restrained pixel-art votive candles on the steps flanking the cross (tight warm glow so cross silhouette stays crisp). */
    const drawCrossCandles = (
      drawX: number,
      drawY: number,
      drawW: number,
      drawH: number,
      t: number,
      level: number
    ) => {
      if (level <= 0.02) return;
      const cellW = drawW / VIRT_W;
      const cellH = drawH / VIRT_H;

      // Tight, warm amber glow localized right around each candle (never washes out the dark cross silhouette)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const c of CROSS_CANDLES) {
        const f = flickerValue(t * 1.15, c.phase);
        const cx = drawX + (c.gx + 0.5) * cellW;
        const cy = drawY + (c.gy - c.waxH) * cellH;
        const r = drawW * (0.017 + f * 0.003);
        const a = level * (0.21 + f * 0.12);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(255, 224, 148, ${a.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(236, 138, 46, ${(a * 0.42).toFixed(3)})`);
        g.addColorStop(1, 'rgba(155, 58, 16, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      ctx.restore();

      // Exact native-pixel-size wax stubs & tiny living flames
      ctx.imageSmoothingEnabled = false;
      for (const c of CROSS_CANDLES) {
        const f = flickerValue(t * 1.15, c.phase);
        const s = swayValue(t * 0.85, c.phase);
        const x = drawX + c.gx * cellW;
        const yBase = drawY + c.gy * cellH;
        const topY = yBase - c.waxH * cellH;

        // Wax body (1.5 virtual pixels wide)
        ctx.fillStyle = `rgba(168, 142, 108, ${(0.86 * level).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(topY), Math.max(2, Math.round(cellW * 1.4)), Math.max(3, Math.round(c.waxH * cellH)));
        ctx.fillStyle = `rgba(230, 202, 152, ${(0.92 * level).toFixed(3)})`;
        ctx.fillRect(Math.round(x), Math.round(topY), Math.max(2, Math.round(cellW * 1.1)), Math.max(2, Math.round(cellH * 1.5)));

        // Crisp 1-2 virtual pixel teardrop flame
        const fx = Math.round(x + cellW * 0.25);
        const fy = Math.round(topY - cellH * 1.4);
        const pw = Math.max(2, Math.round(cellW));
        const ph = Math.max(2, Math.round(cellH));
        ctx.fillStyle = `rgba(236, 128, 36, ${(0.92 * level).toFixed(3)})`;
        ctx.fillRect(fx - Math.round(pw * 0.3), fy, Math.round(pw * 1.5), Math.round(ph * 1.5));
        ctx.fillStyle = `rgba(255, 244, 188, ${Math.min(1, (0.88 + f * 0.22) * level).toFixed(3)})`;
        ctx.fillRect(fx, fy + Math.round(ph * 0.2), pw, ph);
        if (f > 0.44) {
          ctx.fillStyle = `rgba(255, 194, 86, ${(0.85 * level).toFixed(3)})`;
          ctx.fillRect(fx + Math.round(s * pw * 0.5), fy - ph, pw, ph);
        }
      }
    };

    const drawFrame = (t: number, dt: number) => {
      if (!loaded || width <= 0 || height <= 0) return;

      const target = targetLightForAtmosphere(atmoRef.current);
      const blend = dt > 0 ? Math.min(1, dt * 3.4) : 1;
      (Object.keys(curLight) as (keyof LightPreset)[]).forEach((k) => {
        curLight[k] = lerp(curLight[k], target[k], blend);
      });

      // Storm lightning scheduler with double-flicker envelope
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
      const cellW = drawW / VIRT_W;
      const cellH = drawH / VIRT_H;

      // ── LAYER 1: Original scene without artificial shafts (blended nocturnal/daytime clean plates) ──
      const effectiveDayAlpha = clamp01(curLight.dayPlateAlpha + flashIntensity * 0.88);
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

      // Warm wall torch bounce on masonry & chest (strictly warm, separate from cool window cone)
      const flickers = TORCHES.map((torch) => flickerValue(t, torch.phase));
      const sways = TORCHES.map((torch) => swayValue(t, torch.phase));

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
      ctx.restore();

      // ── LAYERS 2–5: Pixel-art Cross Darkening, Floor Footprint + Shadow, Volumetric Ray-Cast Cone + Rim Light ──
      const breath = 0.94 + 0.06 * Math.sin(t * 0.55);
      updateSanctuaryBuffers(curLight, flashIntensity, breath, t * 0.32);

      const optDstX = drawX + OPT_X0 * cellW;
      const optDstY = drawY + OPT_Y0 * cellH;
      const optDstW = OPT_W * cellW;
      const optDstH = OPT_H * cellH;

      // Rain / snow pixels visible strictly inside the lancet window glass (behind the cross silhouette!)
      if (curLight.rainLevel > 0.04 || curLight.snowLevel > 0.04) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        const isSnow = curLight.snowLevel > curLight.rainLevel;
        const activeCount = Math.round(drops.length * Math.max(curLight.rainLevel, curLight.snowLevel));
        for (let i = 0; i < activeCount; i++) {
          const d = drops[i];
          if (isSnow) {
            d.gy += d.speed * 0.14 * dt;
            d.gx += Math.sin(t * 1.4 + i) * 1.4 * dt;
          } else {
            d.gy += d.speed * (0.85 + curLight.rainLevel * 0.55) * dt;
            d.gx += d.drift * dt;
          }
          if (d.gy > WIN_Y1 || d.gx < WIN_X0 - 1) {
            d.gy = WIN_Y0 + Math.random() * 4;
            d.gx = WIN_X0 + Math.random() * (WIN_X1 - WIN_X0 + 1);
          }
          const igx = Math.round(d.gx);
          const igy = Math.round(d.gy);
          if (!isWindowGlassPixel(igx, igy) || isCrossPixel(igx, igy)) continue;

          const px = Math.round(drawX + igx * cellW);
          const py = Math.round(drawY + igy * cellH);
          const pw = Math.max(2, Math.round(cellW));
          const ph = Math.max(2, Math.round(cellH));
          if (isSnow) {
            ctx.fillStyle = `rgba(218, 236, 255, ${(d.alpha * curLight.snowLevel * 0.92).toFixed(3)})`;
            ctx.fillRect(px, py, pw, ph);
          } else {
            const bright = clamp01(0.36 + effectiveDayAlpha * 0.52 + flashIntensity * 0.8);
            ctx.fillStyle = `rgba(175, 196, 224, ${(d.alpha * curLight.rainLevel * bright).toFixed(3)})`;
            ctx.fillRect(px, py, Math.max(1, Math.round(pw * 0.65)), Math.round(ph * 2.2));
          }
        }
        ctx.restore();
      }

      // Blit Layer 2 + 3a + 4a (Cross face darkening + projected floor shadow + air shadow wedge) with crisp pixel blocks
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(shadeCanvas, optDstX, optDstY, optDstW, optDstH);

      // Blit Layer 3b + 4b + 5 (Floor light + step/tile bevel glints + ray-cast volumetric cone + 1-2px cross rim light)
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(lightCanvas, optDstX, optDstY, optDstW, optDstH);
      ctx.restore();

      // Votive wax candles on steps flanking the cross (restrained warm glow, never overwhelms silhouette)
      drawCrossCandles(drawX, drawY, drawW, drawH, t, curLight.candleLevel);

      // Crisp pixel-art flickering wall torch flames
      ctx.imageSmoothingEnabled = false;
      TORCHES.forEach((torch, i) => {
        drawPixelFlame(drawX, drawY, drawW, drawH, torch, t, flickers[i], sways[i]);
      });

      // Delicate foreground heat-bloom halo around hero wall torch core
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

      // Ambient pixel-art corridor fauna (nocturnal bats/moths/roaches, diurnal flies/cat, mice day & night)
      fauna.update(dt, t, atmoRef.current);
      fauna.draw(ctx, drawX, drawY, drawW, drawH, t, atmoRef.current, flickers[0]);

      // Rising pixel-art embers from wall torches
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

      // ── LAYER 6: Pixel-art dust motes strictly illuminated inside the unshadowed parts of the light cone ──
      if (curLight.dustLevel > 0.04 && optics) {
        const dr = Math.min(255, Math.round(curLight.beamR + 28));
        const dg = Math.min(255, Math.round(curLight.beamG + 24));
        const db = Math.min(255, Math.round(curLight.beamB + 18));
        const pw = Math.max(2, Math.round(cellW * 0.72));
        const ph = Math.max(2, Math.round(cellH * 0.72));

        for (const m of dust) {
          m.gx += m.vx * dt;
          m.gy += m.vy * dt;
          if (m.gx < 312 || m.gy > 214) {
            m.gx = 376 + Math.random() * 14;
            m.gy = 114 + Math.random() * 34;
          }
          const lx = Math.round(m.gx) - OPT_X0;
          const ly = Math.round(m.gy) - OPT_Y0;
          if (lx < 0 || lx >= OPT_W || ly < 0 || ly >= OPT_H) continue;
          // Dust catches light ONLY when drifting through unshadowed volumetric rays!
          const rayLit = optics.volumetricLit[ly * OPT_W + lx];
          if (rayLit < 0.14) continue;

          const twinkle = 0.55 + 0.45 * Math.sin(t * 2.0 + m.phase);
          const a = clamp01(m.alpha * rayLit * 1.45 * twinkle * curLight.dustLevel);
          if (a <= 0.06) continue;
          ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, ${a.toFixed(3)})`;
          ctx.fillRect(Math.round(drawX + Math.round(m.gx) * cellW), Math.round(drawY + Math.round(m.gy) * cellH), pw, ph);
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
      optics = buildSanctuaryOptics(img);
      lastOptKey = '';
      resize();
      if (reducedMotion) drawFrame(0, 0);
      else startLoop();
    };

    img.onload = onReady;
    if (img.complete && img.naturalWidth > 0) onReady();

    return () => {
      stopLoop();
      fauna.dispose();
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
