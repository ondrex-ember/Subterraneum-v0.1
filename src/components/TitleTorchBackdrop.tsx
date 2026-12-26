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
    glowR: 0.295,
    glowAlpha: 0.42,
    heroRadiance: 1.0,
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
    glowR: 0.092,
    glowAlpha: 0.2,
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
    glowR: 0.056,
    glowAlpha: 0.17,
    heroRadiance: 0.0,
    phase: 4.8,
    cellScale: 0.45,
    emberWeight: 0.09,
    clean: { x0: 0.845, x1: 0.858, y0: 0.483, y1: 0.525, leftSampleW: 0.005, rightSampleW: 0.005 },
  },
];

/** Warm secondary bounce points (iron chest rim & wet stone corridor reflections). */
const BOUNCE_LIGHTS = [
  { nx: 0.562, ny: 0.735, r: 0.145, alpha: 0.155, torchIndex: 0 },
  { nx: 0.768, ny: 0.845, r: 0.135, alpha: 0.185, torchIndex: 0 },
  { nx: 0.818, ny: 0.735, r: 0.078, alpha: 0.11, torchIndex: 1 },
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
 * Builds an offscreen clean-plate copy of title-key-art.jpg where the baked-in static flame
 * tongues and floating static sparks above each iron basket are seamlessly replaced with
 * matching adjacent stone-masonry pixels, keeping the iron baskets and gothic arches crisp.
 */
function buildCleanPlate(img: HTMLImageElement): HTMLCanvasElement {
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
  const out = new Uint8ClampedArray(src);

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
      // Gently feather the very top edge into untouched masonry above the sparks.
      const topBlend = smoothstep((y - y0) / featherTop);
      // Keep bottom edge crisp right at the iron basket rim (y1).
      const yFactor = topBlend;

      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / boxW;
        const leftBlend = smoothstep((x - x0) / featherX);
        const rightBlend = smoothstep((x1 - x) / featherX);
        const mask = yFactor * leftBlend * rightBlend;
        if (mask <= 0.001) continue;

        // Sample authentic neighboring masonry pixels from left and right walls at the same scanline.
        // Mirroring across the sample span avoids hard tiling seams while preserving brick grain.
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

        // Smoothly interpolate left masonry into right wall/arch across the flame column.
        const lr = smoothstep(u);
        const repR = src[idxL] * (1 - lr) + src[idxR] * lr;
        const repG = src[idxL + 1] * (1 - lr) + src[idxR + 1] * lr;
        const repB = src[idxL + 2] * (1 - lr) + src[idxR + 2] * lr;

        // Preserve any dark wrought-iron silhouette if a basket prong extends into the last 2 rows.
        const origR = src[idx];
        const origG = src[idx + 1];
        const origB = src[idx + 2];
        if (y >= y1 - 3 && origR < 55 && origG < 45 && origB < 40) continue;

        // Keep darker stone shadow pixels intact if they aren't flame/spark orange-yellow;
        // fully replace anything brighter than the local wall or strongly orange/yellow.
        const isWarmFlame =
          (origR > 145 && origR - origB > 52) ||
          origR > repR + 14 ||
          origG > repG + 12;

        const strength = isWarmFlame ? mask : mask * 0.55;
        out[idx] = Math.round(origR * (1 - strength) + repR * strength);
        out[idx + 1] = Math.round(origG * (1 - strength) + repG * strength);
        out[idx + 2] = Math.round(origB * (1 - strength) + repB * strength);
      }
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

      if (reducedMotion) {
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        return;
      }

      // Draw clean-plate stone wall (static flames & sparks seamlessly erased)
      ctx.drawImage(cleanPlate ?? img, drawX, drawY, drawW, drawH);

      const flickers = TORCHES.map((torch) => flickerValue(t, torch.phase));
      const sways = TORCHES.map((torch) => swayValue(t, torch.phase));

      // 1) Warm firelight pulsation on masonry, pillar, chest & wet flagstones (behind crisp pixel flames)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      TORCHES.forEach((torch, i) => {
        const f = flickers[i];
        const cx = drawX + (torch.bx + sways[i] * torch.halfW * 0.22) * drawW;
        const cy = drawY + (torch.by - torch.height * 0.42) * drawH;
        const radius = torch.glowR * drawW * (0.93 + f * 0.16);
        const alpha = torch.glowAlpha * (0.72 + f * 0.56);

        const grad = ctx.createRadialGradient(cx, cy, radius * 0.03, cx, cy, radius);
        grad.addColorStop(0, `rgba(255, 210, 120, ${(alpha * 0.96).toFixed(3)})`);
        grad.addColorStop(0.26, `rgba(240, 134, 44, ${(alpha * 0.72).toFixed(3)})`);
        grad.addColorStop(0.6, `rgba(176, 66, 18, ${(alpha * 0.34).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(120, 38, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        // Hero foreground torch: stronger warm architectural light spill across pillar, arch & stonework
        if (torch.heroRadiance > 0) {
          const spillR = radius * 1.55;
          const spillA = (0.18 + f * 0.18) * torch.heroRadiance;
          const spillGrad = ctx.createRadialGradient(cx, cy + drawH * 0.03, radius * 0.08, cx, cy + drawH * 0.03, spillR);
          spillGrad.addColorStop(0, `rgba(244, 132, 42, ${spillA.toFixed(3)})`);
          spillGrad.addColorStop(0.5, `rgba(176, 68, 20, ${(spillA * 0.48).toFixed(3)})`);
          spillGrad.addColorStop(1, 'rgba(110, 34, 10, 0)');
          ctx.fillStyle = spillGrad;
          ctx.fillRect(cx - spillR, cy + drawH * 0.03 - spillR, spillR * 2, spillR * 2);
        }
      });

      BOUNCE_LIGHTS.forEach((b) => {
        const f = flickers[b.torchIndex];
        const cx = drawX + b.nx * drawW;
        const cy = drawY + b.ny * drawH;
        const radius = b.r * drawW * (0.95 + f * 0.1);
        const alpha = b.alpha * (0.65 + f * 0.72);

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(248, 158, 66, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(186, 86, 26, ${(alpha * 0.38).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(120, 42, 14, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      });
      ctx.restore();

      // 2) Crisp pixel-art flickering flames (drawn over wall light so flame palette stays deeply saturated)
      ctx.imageSmoothingEnabled = false;
      TORCHES.forEach((torch, i) => {
        drawPixelFlame(drawX, drawY, drawW, drawH, torch, t, flickers[i], sways[i]);
      });

      // Subtle foreground heat-bloom halo around the flame core without washing out pixel edges
      const hero = TORCHES[0];
      const hf = flickers[0];
      const hcx = drawX + (hero.bx + sways[0] * hero.halfW * 0.22) * drawW;
      const hcy = drawY + (hero.by - hero.height * 0.36) * drawH;
      const hCoreR = hero.glowR * drawW * 0.28;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const coreGrad = ctx.createRadialGradient(hcx, hcy, 0, hcx, hcy, hCoreR);
      coreGrad.addColorStop(0, `rgba(255, 224, 146, ${(0.11 + hf * 0.11).toFixed(3)})`);
      coreGrad.addColorStop(0.55, `rgba(242, 138, 44, ${(0.07 + hf * 0.06).toFixed(3)})`);
      coreGrad.addColorStop(1, 'rgba(200, 82, 20, 0)');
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

      // 4) Subtle cool dust motes drifting through the distant lancet window beam
      for (const m of dust) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < 0.875 || m.y > 0.69) {
          m.x = 0.915 + Math.random() * 0.038;
          m.y = 0.455 + Math.random() * 0.09;
        }
        const twinkle = 0.55 + 0.45 * Math.sin(t * 1.9 + m.phase);
        const px = Math.round(drawX + m.x * drawW);
        const py = Math.round(drawY + m.y * drawH);
        ctx.fillStyle = `rgba(176, 198, 224, ${(m.alpha * twinkle).toFixed(3)})`;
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
