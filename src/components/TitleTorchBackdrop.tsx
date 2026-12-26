import React, { useEffect, useRef } from 'react';
import titleBg from '../assets/subterraneum/interface/title-key-art.jpg';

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
  /** Normalized image coordinates (0..1) of the flame base just above the iron basket rim */
  bx: number;
  by: number;
  /** Normalized half-width and nominal height of the living flame */
  halfW: number;
  height: number;
  /** Glow halo radius relative to image width */
  glowR: number;
  /** Glow strength (0..1) */
  glowAlpha: number;
  /** Extra wide warm radiance multiplier (hero foreground torch) */
  heroRadiance: number;
  /** Independent phase offset so the three torches never pulse in lockstep */
  phase: number;
  /** Pixel-art block scale multiplier */
  cellScale: number;
  /** Relative ember spawn weight */
  emberWeight: number;
  /** Static baked-in flame & spark erase region */
  clean: CleanPatch;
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

/**
 * Builds an offscreen clean-plate copy of title-key-art.jpg where:
 * 1) Static baked-in flame tongues & sparks above each iron basket are seamlessly replaced with adjacent masonry.
 * 2) A subtle unsharp-mask pass sharpens brickwork, ironwork, cobwebs and distant gothic details.
 * 3) Overall brightness is gently lowered with deeper shadows while preserving cool daylight in the rear lancet window.
 */
function buildCleanPlate(img: HTMLImageElement, eraseStaticFlames = true): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const plate = document.createElement('canvas');
  plate.width = w;
  plate.height = h;
  const pctx = plate.getContext('2d');
  if (!pctx) return plate;

  pctx.drawImage(img, 0, 0, w, h);
  const srcData = pctx.getImageData(0, 0, w, h);
  const src = srcData.data;
  const cleaned = new Uint8ClampedArray(src);

  const clampX = (x: number) => Math.max(0, Math.min(w - 1, x));
  const clampY = (y: number) => Math.max(0, Math.min(h - 1, y));

  if (eraseStaticFlames) {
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
  }

  // Tone LUT: slightly darker moody brightness + richer shadow contrast (gamma 1.15, gain 0.87)
  const toneLut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const n = i / 255;
    toneLut[i] = Math.round(Math.pow(n, 1.15) * 255 * 0.87);
  }

  // Crisp 3x3 unsharp-mask + moody chiaroscuro pass (preserving cool daylight in the distant lancet arch)
  const out = new Uint8ClampedArray(cleaned.length);
  const sharpen = 0.54;
  const lancetXStart = Math.floor(0.875 * w);
  const lancetYStart = Math.floor(0.43 * h);
  const lancetYEnd = Math.floor(0.76 * h);

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    const inLancetY = y >= lancetYStart && y <= lancetYEnd;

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

      // Protect & subtly lift cool daylight pouring through the rear lancet window behind the cross
      if (inLancetY && x >= lancetXStart && sB > sR + 4 && sB > 72) {
        const boost = Math.min(1, (sB - 72) / 95);
        out[idx] = Math.min(255, Math.round(toneLut[sR] * (1 - boost * 0.45) + sR * (boost * 0.56)));
        out[idx + 1] = Math.min(255, Math.round(toneLut[sG] * (1 - boost * 0.52) + sG * (boost * 0.65)));
        out[idx + 2] = Math.min(255, Math.round(toneLut[sB] * (1 - boost * 0.58) + sB * (boost * 0.74)));
      } else {
        out[idx] = toneLut[sR];
        out[idx + 1] = toneLut[sG];
        out[idx + 2] = toneLut[sB];
      }
      out[idx + 3] = 255;
    }
  }

  srcData.data.set(out);
  pctx.putImageData(srcData, 0, 0);
  return plate;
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

export const TitleTorchBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    let cleanPlate: HTMLCanvasElement | null = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTs = 0;
    let elapsed = 0;
    let loaded = false;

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
        const u = r / rows; // 0 at iron basket rim -> 1 at flame tip
        const rowY = snapBaseY - (r + 1) * cell;

        // Teardrop + organic licking contour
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
          // Skip occasional outer pixels near top for crisp jagged pixel-art flame silhouette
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

      // Detached flickering pixel tongue right above the tip on bright crackle peaks
      if (flicker > 0.54) {
        const tongueH = Math.round((rows + 1 + Math.floor((flicker - 0.54) * 6)) * cell);
        const tongueX = Math.round((snapX + sway * halfW * 0.95) / cell) * cell;
        ctx.fillStyle = flicker > 0.7 ? '#f7ad3e' : '#d2561c';
        ctx.fillRect(tongueX, snapBaseY - tongueH, cell, cell);
      }

      // Warm coal pulse visible through the iron basket slots just below the rim
      ctx.fillStyle = `rgba(255, 204, 102, ${(0.22 + flicker * 0.28).toFixed(3)})`;
      ctx.fillRect(snapX - cell * 2, snapBaseY + cell, cell * 4, cell);
    };

    const drawFrame = (t: number, dt: number) => {
      if (!loaded || width <= 0 || height <= 0) return;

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

      // Draw sharpened, darker clean-plate stone wall (static flames & sparks seamlessly erased)
      ctx.drawImage(cleanPlate ?? img, drawX, drawY, drawW, drawH);

      const flickers = TORCHES.map((torch) => flickerValue(t, torch.phase));
      const sways = TORCHES.map((torch) => swayValue(t, torch.phase));

      // 1) Restrained warm firelight on masonry & distant cool daylight from the rear lancet window
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      TORCHES.forEach((torch, i) => {
        const f = flickers[i];
        const cx = drawX + (torch.bx + sways[i] * torch.halfW * 0.2) * drawW;
        const cy = drawY + (torch.by - torch.height * 0.42) * drawH;
        const radius = torch.glowR * drawW * (0.94 + f * 0.12);
        const alpha = torch.glowAlpha * (0.76 + f * 0.48);

        const grad = ctx.createRadialGradient(cx, cy, radius * 0.03, cx, cy, radius);
        grad.addColorStop(0, `rgba(255, 206, 114, ${(alpha * 0.92).toFixed(3)})`);
        grad.addColorStop(0.28, `rgba(232, 126, 38, ${(alpha * 0.58).toFixed(3)})`);
        grad.addColorStop(0.62, `rgba(158, 58, 16, ${(alpha * 0.22).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(100, 32, 10, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        // Hero foreground torch: controlled warm architectural spill without hazing the dark arch recesses
        if (torch.heroRadiance > 0) {
          const spillR = radius * 1.18;
          const spillA = (0.1 + f * 0.09) * torch.heroRadiance;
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
        const alpha = b.alpha * (0.7 + f * 0.6);

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(242, 148, 56, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(176, 78, 22, ${(alpha * 0.32).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(110, 38, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      });

      // Distant cool daylight streaming through the gothic lancet window behind the stone cross
      const daylightBreath = 0.9 + 0.1 * Math.sin(t * 0.55);
      const winX = drawX + 0.922 * drawW;
      const winY = drawY + 0.515 * drawH;
      const winR = 0.095 * drawW;
      const winGrad = ctx.createRadialGradient(winX, winY, winR * 0.06, winX, winY, winR);
      winGrad.addColorStop(0, `rgba(222, 238, 255, ${(0.34 * daylightBreath).toFixed(3)})`);
      winGrad.addColorStop(0.35, `rgba(164, 202, 238, ${(0.22 * daylightBreath).toFixed(3)})`);
      winGrad.addColorStop(0.72, `rgba(108, 148, 196, ${(0.09 * daylightBreath).toFixed(3)})`);
      winGrad.addColorStop(1, 'rgba(80, 118, 166, 0)');
      ctx.fillStyle = winGrad;
      ctx.fillRect(winX - winR, winY - winR, winR * 2, winR * 2);

      // Two crisp diagonal volumetric daylight shafts descending past the stone cross onto the steps & flagstones
      const drawShaft = (
        topL: [number, number],
        topR: [number, number],
        botR: [number, number],
        botL: [number, number],
        strength: number
      ) => {
        const sx0 = drawX + ((topL[0] + topR[0]) * 0.5) * drawW;
        const sy0 = drawY + ((topL[1] + topR[1]) * 0.5) * drawH;
        const sx1 = drawX + ((botL[0] + botR[0]) * 0.5) * drawW;
        const sy1 = drawY + ((botL[1] + botR[1]) * 0.5) * drawH;
        const shaftGrad = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
        shaftGrad.addColorStop(0, 'rgba(210, 232, 252, 0)');
        shaftGrad.addColorStop(0.14, `rgba(210, 232, 252, ${(strength * daylightBreath).toFixed(3)})`);
        shaftGrad.addColorStop(0.46, `rgba(160, 196, 232, ${(strength * 0.62 * daylightBreath).toFixed(3)})`);
        shaftGrad.addColorStop(0.82, `rgba(116, 156, 202, ${(strength * 0.2 * daylightBreath).toFixed(3)})`);
        shaftGrad.addColorStop(1, 'rgba(92, 132, 178, 0)');
        ctx.fillStyle = shaftGrad;
        ctx.beginPath();
        ctx.moveTo(drawX + topL[0] * drawW, drawY + topL[1] * drawH);
        ctx.lineTo(drawX + topR[0] * drawW, drawY + topR[1] * drawH);
        ctx.lineTo(drawX + botR[0] * drawW, drawY + botR[1] * drawH);
        ctx.lineTo(drawX + botL[0] * drawW, drawY + botL[1] * drawH);
        ctx.closePath();
        ctx.fill();
      };

      drawShaft([0.908, 0.452], [0.933, 0.462], [0.922, 0.79], [0.844, 0.76], 0.16);
      drawShaft([0.913, 0.462], [0.929, 0.47], [0.905, 0.78], [0.86, 0.755], 0.12);
      drawShaft([0.904, 0.486], [0.924, 0.496], [0.878, 0.77], [0.822, 0.742], 0.1);

      // Cool daylight pool across the sanctuary steps and distant corridor stones
      const poolX = drawX + 0.892 * drawW;
      const poolY = drawY + 0.71 * drawH;
      const poolR = 0.088 * drawW;
      const poolGrad = ctx.createRadialGradient(poolX, poolY, 0, poolX, poolY, poolR);
      poolGrad.addColorStop(0, `rgba(176, 210, 242, ${(0.2 * daylightBreath).toFixed(3)})`);
      poolGrad.addColorStop(0.55, `rgba(118, 158, 202, ${(0.09 * daylightBreath).toFixed(3)})`);
      poolGrad.addColorStop(1, 'rgba(84, 120, 168, 0)');
      ctx.fillStyle = poolGrad;
      ctx.fillRect(poolX - poolR, poolY - poolR, poolR * 2, poolR * 2);

      ctx.restore();

      // 2) Crisp pixel-art flickering flames (drawn over wall light so flame palette stays deeply saturated)
      ctx.imageSmoothingEnabled = false;
      TORCHES.forEach((torch, i) => {
        drawPixelFlame(drawX, drawY, drawW, drawH, torch, t, flickers[i], sways[i]);
      });

      // Delicate foreground heat-bloom halo around the flame core without hazing the stone wall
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

      // 3) Rising pixel-art embers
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

      // 4) Sunlit dust motes drifting through the distant lancet window daylight shafts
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
        ctx.fillStyle = `rgba(206, 228, 250, ${(m.alpha * 1.35 * twinkle).toFixed(3)})`;
        ctx.fillRect(px, py, 2, 2);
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
      cleanPlate = buildCleanPlate(img);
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
