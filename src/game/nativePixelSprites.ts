/**
 * 100% NATIVE Sculpted Dark-Fantasy Pixel-Art Sprites ("Sanctus Carbunculus 36" Palette)
 * - ZERO blurry downscaled JPGs & ZERO blocky geometric rectangles!
 * - Organic tapered silhouettes, draped cloth folds, gritty medieval colors (charcoal-slate,
 *   weathered russet leather, rusted iron, bone, dark abbey wool — never cartoon bright teal!).
 * - Menacing hooded chiaroscuro faces, dynamic crouched combat stances, realistic anatomy,
 *   and 4 smooth animation frames per creature.
 * - Emissive predator/spectral eye pixels preserved in renderer25d.ts so eyes glint in deep shadows!
 *
 * Pure TypeScript (zero React dependencies) — ready for direct vanilla JS porting.
 */

import { PALETTE_U32 } from './pixelPalette';
import { PixelSprite } from './pixelTextures';

function P(idx: number): number {
  return PALETTE_U32[idx];
}

interface PixelPainter {
  w: number;
  h: number;
  pixels: Uint32Array;
  px: (x: number, y: number, col: number) => void;
  get: (x: number, y: number) => number;
  poly: (pts: [number, number][], colFn: (x: number, y: number) => number) => void;
  taperedLimb: (
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
    colFn: (x: number, y: number, t: number, side: number) => number
  ) => void;
  ellipse: (cx: number, cy: number, rx: number, ry: number, colFn: (x: number, y: number, nx: number, ny: number) => number) => void;
  line: (x0: number, y0: number, x1: number, y1: number, col: number, thick?: number) => void;
  outline: (col?: number) => Uint32Array;
}

function createPainter(w: number, h: number): PixelPainter {
  const pixels = new Uint32Array(w * h);

  const px = (x: number, y: number, col: number) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= w || iy < 0 || iy >= h) return;
    pixels[iy * w + ix] = col;
  };

  const get = (x: number, y: number): number => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= w || iy < 0 || iy >= h) return 0;
    return pixels[iy * w + ix];
  };

  /** Scanline polygon fill with per-pixel shading callback for natural draped cloth & armor shapes */
  const poly = (pts: [number, number][], colFn: (x: number, y: number) => number) => {
    let minY = h;
    let maxY = 0;
    for (const [, py] of pts) {
      if (py < minY) minY = Math.floor(py);
      if (py > maxY) maxY = Math.ceil(py);
    }
    minY = Math.max(0, minY);
    maxY = Math.min(h - 1, maxY);

    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          const t = (y - y1) / (y2 - y1);
          xs.push(x1 + t * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const sx = Math.max(0, Math.floor(xs[i]));
        const ex = Math.min(w - 1, Math.ceil(xs[i + 1]));
        for (let x = sx; x <= ex; x++) {
          pixels[y * w + x] = colFn(x, y);
        }
      }
    }
  };

  /** Organic tapered limb/muscle capsule between (x0,y0,r0) and (x1,y1,r1) with directional shading */
  const taperedLimb = (
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
    colFn: (x: number, y: number, t: number, side: number) => number
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lenSq = Math.max(0.001, dx * dx + dy * dy);
    const len = Math.sqrt(lenSq);
    const nx = -dy / len;
    const ny = dx / len;
    const maxR = Math.max(r0, r1) + 1;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1) - maxR));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + maxR));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1) - maxR));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + maxR));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px0 = x - x0;
        const py0 = y - y0;
        const t = Math.max(0, Math.min(1, (px0 * dx + py0 * dy) / lenSq));
        const cx = x0 + dx * t;
        const cy = y0 + dy * t;
        const dist = Math.hypot(x - cx, y - cy);
        const rad = r0 + (r1 - r0) * t;
        if (dist <= rad) {
          const side = ((x - cx) * nx + (y - cy) * ny) / Math.max(0.5, rad);
          pixels[y * w + x] = colFn(x, y, t, side);
        }
      }
    }
  };

  const ellipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    colFn: (x: number, y: number, nx: number, ny: number) => number
  ) => {
    const x0 = Math.max(0, Math.floor(cx - rx));
    const x1 = Math.min(w - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(h - 1, Math.ceil(cy + ry));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) {
          pixels[y * w + x] = colFn(x, y, nx, ny);
        }
      }
    }
  };

  const line = (x0: number, y0: number, x1: number, y1: number, col: number, thick = 1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (thick <= 1) {
        px(x, y, col);
      } else {
        for (let oy = 0; oy < thick; oy++) {
          for (let ox = 0; ox < thick; ox++) px(x + ox, y + oy, col);
        }
      }
    }
  };

  const outline = (col = P(0)): Uint32Array => {
    const out = new Uint32Array(pixels);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if ((pixels[y * w + x] >>> 24) > 0) continue;
        const adj =
          (pixels[y * w + (x - 1)] >>> 24) > 0 ||
          (pixels[y * w + (x + 1)] >>> 24) > 0 ||
          (pixels[(y - 1) * w + x] >>> 24) > 0 ||
          (pixels[(y + 1) * w + x] >>> 24) > 0;
        if (adj) out[y * w + x] = col;
      }
    }
    return out;
  };

  return { w, h, pixels, px, get, poly, taperedLimb, ellipse, line, outline };
}

function detectFootRow(pixels: Uint32Array, w: number, h: number): number {
  for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x++) {
      if ((pixels[y * w + x] >>> 24) > 0) return y;
    }
  }
  return h - 1;
}

/**
 * 1. PAŠERÁK VÍT (Sculpted Dark-Fantasy 68x86 Pixel Art — 4 animated combat frames!)
 * Gritty weathered dark-charcoal/slate monastic smuggler cloak (draped natural folds),
 * riveted russet-leather brigandine & crimson baldric, deeply shadowed hooded face
 * (stern brow shadow, stubble jaw — NO cartoon dots!), crouched combat stance in angled
 * cuffed medieval leather boots, swinging spiked iron flail + curved steel poniard!
 */
export function buildNativeSmugglerSprite(): PixelSprite {
  const W = 68;
  const H = 86;

  const drawFrame = (fIdx: number): Uint32Array => {
    const g = createPainter(W, H);
    const breath = fIdx === 1 ? -1 : fIdx === 3 ? 1 : 0;
    const flailSwing = fIdx === 0 ? 0 : fIdx === 1 ? -3 : fIdx === 2 ? -1 : 3;
    const cloakShift = fIdx === 1 ? 1.5 : fIdx === 3 ? -1.5 : 0;
    const cx = 34;

    // ── 1. Tattered dark woolen back cloak draped behind crouched legs ──
    g.poly(
      [
        [cx - 11, 27 + breath],
        [cx + 12, 27 + breath],
        [cx + 21 + cloakShift, 75],
        [cx + 15 + cloakShift, 79],
        [cx + 9, 74],
        [cx - 8, 75],
        [cx - 17 + cloakShift, 78],
        [cx - 20 + cloakShift, 72],
      ],
      (x, y) => {
        const fold = Math.sin((x - cx) * 0.42 + y * 0.05);
        if (y > 68 && ((x * 3 + y) & 3) === 0) return P(1);
        return fold > 0.35 ? P(5) : fold > -0.25 ? P(2) : P(1);
      }
    );

    // ── 2. Dynamic crouched combat legs & angled medieval riding boots (locked to y=83!) ──
    // Viewer's left leg (planted forward-left, knee bent slightly outward)
    g.taperedLimb(cx - 5, 51 + breath, 4.8, cx - 10, 65, 3.8, (x, y, _t, side) => {
      return side > 0.25 ? P(7) : side > -0.35 ? P(6) : P(2);
    });
    // Left cuffed leather boot + angled sole
    g.taperedLimb(cx - 10, 65, 4.1, cx - 12, 79, 3.4, (_x, y, t, side) => {
      if (t < 0.16) return side > 0 ? P(33) : P(31); // Turned leather boot cuff
      if (y > 76) return P(30);
      return side > 0.3 ? P(32) : side > -0.25 ? P(31) : P(30);
    });
    g.poly(
      [
        [cx - 15, 78],
        [cx - 8, 78],
        [cx - 8, 83],
        [cx - 20, 83],
        [cx - 19, 80],
      ],
      (x, y) => (y === 83 ? P(0) : x < cx - 13 && y < 81 ? P(33) : P(31))
    );

    // Viewer's right leg (braced back-right, catching right-hand torch warm rim!)
    g.taperedLimb(cx + 5, 51 + breath, 4.8, cx + 11, 65, 3.9, (_x, _y, _t, side) => {
      return side < -0.2 ? P(8) : side < 0.35 ? P(6) : P(2);
    });
    // Right cuffed leather boot + warm firelit side
    g.taperedLimb(cx + 11, 65, 4.1, cx + 13, 79, 3.4, (_x, y, t, side) => {
      if (t < 0.16) return P(33);
      if (y > 76) return P(30);
      return side < -0.25 ? P(33) : side < 0.25 ? P(32) : P(31);
    });
    g.poly(
      [
        [cx + 9, 78],
        [cx + 16, 78],
        [cx + 21, 81],
        [cx + 20, 83],
        [cx + 9, 83],
      ],
      (x, y) => (y === 83 ? P(0) : x > cx + 14 && y < 81 ? P(34) : P(32))
    );

    // ── 3. Layered Tunic Split Skirt & Riveted Leather Brigandine Torso ──
    const ty = 24 + breath;
    // Lower weathered linen/wool tabard hanging between legs
    g.poly(
      [
        [cx - 9, ty + 23],
        [cx + 9, ty + 23],
        [cx + 11, ty + 38],
        [cx + 2, ty + 35],
        [cx, ty + 30],
        [cx - 3, ty + 36],
        [cx - 11, ty + 37],
      ],
      (x, y) => {
        if (Math.abs(x - cx) <= 1 && y > ty + 27) return P(1);
        return x > cx + 2 ? P(9) : x > cx - 4 ? P(7) : P(6);
      }
    );

    // Tapered athletic chest & riveted russet brigandine armor
    g.poly(
      [
        [cx - 12, ty + 4],
        [cx + 12, ty + 4],
        [cx + 10, ty + 23],
        [cx - 10, ty + 23],
      ],
      (x, y) => {
        const localY = y - ty;
        // Subtle quilted diamond stitching + right-side warm torch catch-light
        const seam = ((x + y) & 5) === 0;
        if (seam) return P(30);
        if (x > cx + 4) return localY < 14 ? P(33) : P(32);
        if (x > cx - 4) return P(32);
        return P(31);
      }
    );

    // Tarnished iron brigandine studs
    for (let ry = ty + 7; ry <= ty + 18; ry += 4) {
      for (const rx of [cx - 6, cx, cx + 6]) {
        g.px(rx, ry, P(34));
        g.px(rx + 1, ry + 1, P(30));
      }
    }

    // Diagonal dark-crimson leather baldric strap across torso
    g.taperedLimb(cx - 10, ty + 5, 2.0, cx + 8, ty + 21, 1.9, (_x, _y, _t, side) =>
      side < 0 ? P(14) : P(13)
    );

    // Heavy iron-buckled belt & leather smuggler's satchel
    g.poly(
      [
        [cx - 11, ty + 20],
        [cx + 11, ty + 20],
        [cx + 11, ty + 24],
        [cx - 11, ty + 24],
      ],
      (_x, y) => (y === ty + 20 || y === ty + 24 ? P(0) : P(30))
    );
    // Tarnished brass belt buckle
    g.poly(
      [
        [cx - 3, ty + 19],
        [cx + 3, ty + 19],
        [cx + 3, ty + 24],
        [cx - 3, ty + 24],
      ],
      (x, y) => (x === cx && (y === ty + 21 || y === ty + 22) ? P(30) : x > cx ? P(12) : P(11))
    );
    // Side hip pouch
    g.ellipse(cx + 8, ty + 26, 3.6, 4.2, (_x, _y, nx, ny) =>
      ny < -0.2 ? P(33) : nx > 0.2 ? P(32) : P(31)
    );

    // ── 4. Draped Medieval Hooded Shoulder Mantle (gritty dark slate-olive & leather trim!) ──
    g.poly(
      [
        [cx - 16, ty + 6],
        [cx - 12, ty - 1],
        [cx + 12, ty - 1],
        [cx + 16, ty + 6],
        [cx + 14, ty + 11],
        [cx + 5, ty + 8],
        [cx, ty + 11],
        [cx - 6, ty + 8],
        [cx - 14, ty + 11],
      ],
      (x, y) => {
        const fold = Math.sin((x - cx) * 0.55 + (y - ty) * 0.25);
        if (y > ty + 9) return P(1);
        if (x > cx + 4) return fold > 0.1 ? P(8) : P(6); // Torchlit weathered wool
        if (fold > 0.25) return P(7);
        return fold > -0.35 ? P(5) : P(2);
      }
    );
    // Iron cloak clasp at throat
    g.ellipse(cx, ty + 4, 2.2, 1.8, (_x, _y, nx) => (nx > 0 ? P(12) : P(34)));

    // ── 5. Menacing Deeply Hooded Head (Chiaroscuro shadowed eyes, weathered jaw & dark stubble!) ──
    const hy = 15 + breath;
    // Draped pointed medieval cowl
    g.poly(
      [
        [cx, hy - 11],
        [cx + 6, hy - 7],
        [cx + 10, hy],
        [cx + 9, hy + 8],
        [cx - 9, hy + 8],
        [cx - 10, hy],
        [cx - 6, hy - 7],
      ],
      (x, y) => {
        const dx = x - cx;
        const dy = y - hy;
        if (dx > 4 && dy < 3) return P(8); // Right warm rim on hood edge
        if (dx > 1 && dy < -1) return P(7);
        if (dx < -4) return P(2);
        return ((dx + dy) & 3) === 0 ? P(5) : P(6);
      }
    );
    // Deep black cowl opening shadow
    g.ellipse(cx, hy + 1, 5.6, 6.8, () => P(0));
    // Sculpted human lower face catching torchlight from right (upper brow stays IN DEEP SHADOW!)
    g.poly(
      [
        [cx - 4, hy - 1],
        [cx + 4, hy - 1],
        [cx + 4, hy + 4],
        [cx + 2, hy + 7],
        [cx - 2, hy + 7],
        [cx - 4, hy + 4],
      ],
      (x, y) => {
        const dy = y - hy;
        if (dy <= 0) return P(1); // Heavy hood brow shadow over forehead & eyes!
        if (dy >= 4) return x > cx ? P(31) : P(30); // Dark unshaven jaw & beard!
        if (x > cx + 1) return P(35); // Torchlit right cheekbone
        if (x >= cx - 1) return P(33); // Weathered nose bridge
        return P(31); // Shadowed left cheek
      }
    );
    // Subtle deep-set sinister eye glints under hood brow (muted warm amber-steel, NEVER big cartoon dots!)
    g.px(cx - 2, hy + 1, P(1));
    g.px(cx + 2, hy + 1, P(1));
    g.px(cx - 2, hy + 1, P(11)); // Faint cold glint in left shadow
    g.px(cx + 2, hy + 1, P(12)); // Faint firelight catch in right eye
    g.px(cx, hy + 2, P(33)); // Nose tip
    g.px(cx + 1, hy + 3, P(13)); // Faint old cheek scar!

    // ── 6. Viewer's Right Arm: Muscular Leather Bracer + Curved Steel Poniard Dagger ──
    const rShY = ty + 5;
    g.taperedLimb(cx + 12, rShY, 3.8, cx + 17, rShY + 11, 3.1, (_x, _y, _t, side) =>
      side < 0 ? P(8) : P(5)
    );
    g.taperedLimb(cx + 17, rShY + 11, 3.0, cx + 14, rShY + 17, 2.5, (_x, _y, _t, side) =>
      side < 0 ? P(33) : P(31)
    );
    // Gauntleted fist
    g.ellipse(cx + 13, rShY + 17, 2.6, 2.4, (_x, _y, nx) => (nx > 0 ? P(35) : P(32)));
    // Curved steel dagger blade angled across lower chest
    g.line(cx + 12, rShY + 18, cx + 2, rShY + 23, P(34), 2);
    g.line(cx + 11, rShY + 18, cx + 1, rShY + 23, P(29), 1);
    g.px(cx + 1, rShY + 23, P(18)); // Razor tip glint
    g.line(cx + 11, rShY + 15, cx + 15, rShY + 20, P(12), 1); // Brass crossguard

    // ── 7. Viewer's Left Arm: Brandishing Heavy Forged Spiked IRON FLAIL! ──
    const lShY = ty + 5 + (fIdx === 2 ? -1 : 0);
    g.taperedLimb(cx - 12, lShY, 3.8, cx - 18, lShY + 10, 3.1, (_x, _y, _t, side) =>
      side > 0 ? P(7) : P(2)
    );
    g.taperedLimb(cx - 18, lShY + 10, 2.9, cx - 21, lShY + 15, 2.4, (_x, _y, _t, side) =>
      side > 0 ? P(32) : P(30)
    );
    // Iron-studded grip hand
    g.ellipse(cx - 21, lShY + 15, 2.5, 2.3, () => P(33));
    // Flail oak haft thrust outward-left
    const tipX = cx - 28;
    const tipY = lShY + 10 + (flailSwing >> 1);
    g.line(cx - 20, lShY + 15, tipX, tipY, P(31), 2);
    g.line(cx - 20, lShY + 14, tipX + 1, tipY, P(33), 1);
    // Forged iron chain links swaying with weight
    const ballX = Math.max(6, tipX + flailSwing);
    const ballY = tipY + 17;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const lx = tipX + (ballX - tipX) * t;
      const ly = tipY + (ballY - tipY) * t;
      g.ellipse(lx, ly, 1.4, 1.6, (_x, _y, nx) => (nx > 0 ? P(34) : P(30)));
    }
    // Heavy iron morningstar ball & steel spikes
    g.ellipse(ballX, ballY, 4.4, 4.4, (_x, _y, nx, ny) => {
      if (nx > 0.1 && ny < 0.1) return P(34);
      if (nx < -0.35 || ny > 0.4) return P(1);
      return P(30);
    });
    g.px(ballX + 1, ballY - 2, P(29)); // Specular glint on iron ball
    for (const [sx, sy] of [
      [-6, 0],
      [6, 0],
      [0, -6],
      [0, 6],
      [-4, -4],
      [4, -4],
      [-4, 4],
      [4, 4],
    ]) {
      g.line(ballX + sx * 0.5, ballY + sy * 0.5, ballX + sx, ballY + sy, P(29), 1);
    }

    return g.outline(P(0));
  };

  const frames = [0, 1, 2, 3].map(drawFrame);
  return {
    w: W,
    h: H,
    pixels: frames[0],
    frames,
    footBottomY: detectFootRow(frames[0], W, H),
  };
}

/**
 * 2. MORAVSKÝ VLK (Anatomically Clean Predatory 68x48 Pixel Art — 4 stalking/snarling frames!)
 * Proper canine anatomy: deep chest, tucked waist, angled muscular hind hocks, slim tapered
 * dark-ash/silver winter coat legs (NO boxy tubes!), fierce narrow wolf snout with crisp fangs
 * and glowing amber eyes piercing the twilight!
 */
export function buildNativeWolfSprite(): PixelSprite {
  const W = 68;
  const H = 48;

  const drawFrame = (fIdx: number): Uint32Array => {
    const g = createPainter(W, H);
    const crouch = fIdx === 1 || fIdx === 2 ? 1 : 0;
    const tailSway = fIdx === 1 ? -2 : fIdx === 3 ? 2 : 0;
    const jawOpen = fIdx === 1 || fIdx === 2 ? 1 : 0;
    const stride = fIdx === 1 ? -1 : fIdx === 3 ? 1 : 0;

    // ── 1. Flowing low bushy wolf tail (natural downward-sweeping timber wolf curve!) ──
    g.taperedLimb(48, 20 + crouch, 2.4, 57, 25 + crouch + tailSway * 0.5, 3.2, (_x, _y, _t, side) =>
      side < 0 ? P(7) : P(5)
    );
    g.taperedLimb(57, 25 + crouch + tailSway * 0.5, 3.0, 62, 31 + tailSway, 1.4, (_x, _y, t, side) =>
      t > 0.65 ? P(2) : side < 0 ? P(8) : P(6)
    );

    // ── 2. Far legs (subtle shadowed dark charcoal-brown, naturally positioned behind body!) ──
    // Far hind leg (proper canine hock angle!)
    g.taperedLimb(43, 24 + crouch, 2.6, 46, 33, 1.8, () => P(5));
    g.taperedLimb(46, 33, 1.7, 43 + stride, 42, 1.4, () => P(5));
    g.ellipse(41 + stride, 43, 2.4, 1.3, () => P(6));
    // Far front leg (graceful slender foreleg)
    g.taperedLimb(24, 25 + crouch, 2.5, 25, 34, 1.7, () => P(5));
    g.taperedLimb(25, 34, 1.6, 23 - stride, 42, 1.4, () => P(5));
    g.ellipse(21 - stride, 43, 2.5, 1.3, () => P(6));

    // ── 3. Sleek Predatory Canine Torso: deep chest -> tucked belly -> strong hindquarters ──
    // Hindquarters
    g.ellipse(44, 21 + crouch, 7.5, 6.2, (_x, _y, _nx, ny) =>
      ny < -0.35 ? P(5) : ny > 0.45 ? P(9) : P(7)
    );
    // Mid-ribcage & tucked predator waist
    g.poly(
      [
        [20, 14 + crouch],
        [45, 16 + crouch],
        [47, 25 + crouch],
        [37, 26 + crouch],
        [29, 28 + crouch],
        [19, 27 + crouch],
      ],
      (x, y) => {
        const ny = (y - (14 + crouch)) / 14;
        const tuft = ((x * 5 + y * 3) & 7) === 0;
        if (ny < 0.24) return tuft ? P(2) : P(5); // Dark dorsal ridge
        if (ny > 0.78) return P(10); // Pale silver-grey winter belly
        return tuft ? P(8) : P(7);
      }
    );
    // Thick bristling shoulder & neck ruff
    g.ellipse(22, 18 + crouch, 7.8, 7.2, (x, y, nx, ny) => {
      const tuft = ((x + y * 2) & 5) === 0;
      if (ny < -0.45) return P(5);
      if (ny > 0.4) return P(10);
      return tuft ? P(9) : nx < 0 ? P(8) : P(7);
    });
    // Subtle dark-silver hackle tips along upper neck
    for (const [hx0, hy0] of [[19, 10], [23, 11], [27, 12]]) {
      g.px(hx0, hy0 + crouch, P(8));
      g.px(hx0 + 1, hy0 + 1 + crouch, P(5));
    }

    // ── 4. Near Muscular Canine Legs (classic angled hind hock + slender foreleg, paws at y=44!) ──
    // Near Hind Leg: muscular thigh -> backward-angled hock -> vertical metatarsus -> paw
    g.taperedLimb(46, 22 + crouch, 4.2, 51, 32, 2.3, (_x, _y, _t, side) =>
      side < 0 ? P(8) : P(6)
    );
    g.taperedLimb(51, 32, 2.1, 49 - stride, 43, 1.6, (_x, _y, _t, side) =>
      side < 0 ? P(9) : P(6)
    );
    g.ellipse(47 - stride, 44, 3.0, 1.5, (_x, _y, _nx, ny) => (ny < 0 ? P(10) : P(6)));

    // Near Front Leg: strong shoulder -> tapered forearm -> forward-braced paw
    g.taperedLimb(20, 23 + crouch, 3.6, 17, 34, 2.1, (_x, _y, _t, side) =>
      side < 0 ? P(9) : P(6)
    );
    g.taperedLimb(17, 34, 1.9, 15 + stride, 43, 1.5, (_x, _y, _t, side) =>
      side < 0 ? P(10) : P(7)
    );
    g.ellipse(13 + stride, 44, 3.2, 1.5, (_x, _y, nx, ny) => (ny < 0 || nx < -0.2 ? P(10) : P(7)));

    // ── 5. Fierce Tapered Timber Wolf Head, Sharp Pointed Ears, Narrow Snarling Jaws & Glowing Eyes! ──
    const hx = 14;
    const hy = 15 + crouch;
    // Pointed wolf ears
    g.poly(
      [
        [hx + 2, hy - 3],
        [hx + 4, hy - 10],
        [hx + 7, hy - 3],
      ],
      (x) => (x === hx + 4 ? P(9) : P(5))
    );
    g.poly(
      [
        [hx + 7, hy - 3],
        [hx + 9, hy - 9],
        [hx + 11, hy - 3],
      ],
      (x) => (x === hx + 9 ? P(8) : P(2))
    );
    // Cranium & pale winter cheek ruff
    g.ellipse(hx + 4, hy, 6.8, 5.2, (_x, _y, nx, ny) => {
      if (ny > 0.3) return P(10); // Pale wolf cheeks
      if (ny < -0.35) return P(5); // Dark wolf crown
      return nx < 0 ? P(8) : P(7);
    });
    // Tapered upper wolf muzzle (narrow & predatory!)
    g.poly(
      [
        [hx - 9, hy - 1],
        [hx, hy - 3],
        [hx + 1, hy + 1],
        [hx - 8, hy + 1],
      ],
      (_x, y) => (y <= hy - 1 ? P(7) : P(9))
    );
    // Wet black wolf nose at snout tip
    g.px(hx - 9, hy - 1, P(0));
    g.px(hx - 10, hy, P(0));
    g.px(hx - 9, hy, P(0));
    // Narrow dark snarl line + subtle crimson inner mouth + sharp white fangs (NO chunky red rectangle!)
    g.line(hx - 8, hy + 2, hx - 1, hy + 2, P(13), 1);
    if (jawOpen > 0) {
      g.line(hx - 7, hy + 3, hx - 2, hy + 3, P(13), 1);
    }
    // Lower chin & jaw
    g.line(hx - 7, hy + 3 + jawOpen, hx, hy + 3 + jawOpen, P(8), 1);
    g.line(hx - 5, hy + 4 + jawOpen, hx + 1, hy + 4 + jawOpen, P(10), 1);
    // Razor-sharp white fangs
    g.px(hx - 7, hy + 2, P(29));
    g.px(hx - 4, hy + 2, P(29));
    if (jawOpen > 0) g.px(hx - 6, hy + 3, P(29));

    // Fierce narrow EMISSIVE GLOWING AMBER PREDATOR EYES (pierce night darkness!)
    g.px(hx - 1, hy - 2, P(17));
    g.px(hx, hy - 2, P(18));
    g.px(hx + 4, hy - 2, P(17));
    g.px(hx + 5, hy - 2, P(18));

    return g.outline(P(0));
  };

  const frames = [0, 1, 2, 3].map(drawFrame);
  return {
    w: W,
    h: H,
    pixels: frames[0],
    frames,
    footBottomY: detectFootRow(frames[0], W, H),
  };
}

/**
 * 3. PŘÍZRAK HROBKY (Sculpted Gothic Abbey Wraith 62x86 — 4 undulating spectral frames!)
 * Hovering tattered monastic burial cowl in deep crypt-indigo & cold slate-teal,
 * faint skeletal jaw & glowing ribcage, piercing spectral ghost eyes (P(24)/P(18)) & rusted censer!
 */
export function buildNativeWraithSprite(): PixelSprite {
  const W = 62;
  const H = 86;

  const drawFrame = (fIdx: number): Uint32Array => {
    const g = createPainter(W, H);
    const phase = fIdx * 1.57;
    const cx = 31;

    // ── 1. Undulating tattered monastic burial shroud trailing into wisps ──
    for (let y = 26; y <= 80; y++) {
      const t = (y - 26) / 54;
      const sway = Math.sin(t * 4.8 + phase) * (3.2 * t);
      const halfW = 11 + t * 7.5;
      for (let dx = -Math.ceil(halfW); dx <= Math.ceil(halfW); dx++) {
        // Organic tattered cloth strips at bottom
        if (y > 60) {
          const shred = Math.sin(dx * 0.85 + fIdx * 0.7) + Math.cos(dx * 1.4);
          if (shred > 0.65 - (y - 60) * 0.065) continue;
        }
        const x = Math.round(cx + dx + sway);
        const fold = Math.sin(dx * 0.52 + t * 2);
        const rim = Math.abs(dx) > halfW - 2.3;
        const col = rim ? P(23) : fold > 0.35 ? P(21) : fold > -0.25 ? P(2) : P(1);
        g.px(x, y, col);
      }
    }

    // ── 2. Faint spectral ribcage emerging from tattered chest slit ──
    for (let i = 0; i < 4; i++) {
      const ry = 32 + i * 4;
      const wRib = 5 - Math.floor(i * 0.6);
      g.line(cx - wRib, ry, cx + wRib, ry, P(24), 1);
      g.px(cx, ry + 1, P(28));
    }

    // ── 3. Pointed Gothic Monastic Cowl & Abyssal Hollow Void ──
    g.poly(
      [
        [cx, 5],
        [cx + 8, 11],
        [cx + 12, 22],
        [cx + 9, 30],
        [cx - 9, 30],
        [cx - 12, 22],
        [cx - 8, 11],
      ],
      (x, y) => {
        const dx = x - cx;
        if (Math.abs(dx) > 8) return P(23); // Eerie rim light
        if (dx > 2 && y < 18) return P(21);
        return P(2);
      }
    );
    // Hollow abyssal face shadow
    g.ellipse(cx, 19, 6.0, 7.6, () => P(0));
    // Faint bone jaw hint inside darkness
    g.line(cx - 2, 24, cx + 2, 24, P(28), 1);
    // Piercing EMISSIVE spectral ghost eyes!
    g.px(cx - 3, 17, P(24));
    g.px(cx - 2, 17, P(18));
    g.px(cx + 2, 17, P(24));
    g.px(cx + 3, 17, P(18));

    // ── 4. Draped Sleeves, Skeletal Claw & Swinging Ghostly Abbey Censer ──
    const lift = fIdx === 1 ? -2 : fIdx === 3 ? 2 : 0;
    // Viewer's left arm reaching forward menacingly
    g.taperedLimb(cx - 10, 29, 3.8, cx - 21, 38 + lift, 2.2, (_x, _y, _t, side) =>
      side < 0 ? P(21) : P(2)
    );
    // Long bony fingers
    g.line(cx - 21, 38 + lift, cx - 26, 35 + lift, P(29), 1);
    g.line(cx - 21, 39 + lift, cx - 26, 39 + lift, P(29), 1);
    g.line(cx - 20, 40 + lift, cx - 25, 42 + lift, P(24), 1);

    // Viewer's right arm suspending rusted iron censer with cold spectral flame
    g.taperedLimb(cx + 10, 29, 3.8, cx + 19, 36 - lift, 2.2, (_x, _y, _t, side) =>
      side < 0 ? P(22) : P(2)
    );
    g.line(cx + 19, 37 - lift, cx + 21, 49 - lift, P(28), 1);
    g.ellipse(cx + 21, 52 - lift, 4.0, 4.8, (_x, _y, nx, ny) =>
      Math.hypot(nx, ny) < 0.45 ? P(18) : Math.hypot(nx, ny) < 0.78 ? P(24) : P(30)
    );

    return g.outline(P(0));
  };

  const frames = [0, 1, 2, 3].map(drawFrame);
  return {
    w: W,
    h: H,
    pixels: frames[0],
    frames,
    footBottomY: detectFootRow(frames[0], W, H),
  };
}

/** V6.3 cave animals. Four original, high-pixel-density silhouettes with grounded
 * feet/coils. Palette and frame contract match the existing native creatures. */
export function buildNativeGiantRatSprite(): PixelSprite {
 const W=104,H=66;
 const frames=[0,1,2,3].map(f=>{
  const g=createPainter(W,H),c=f===2?3:0,headX=f===2?21:26;
  const fur=(x:number,y:number,nx:number,ny:number)=>{
   const n=(x*17+y*29+x*y)%17;
   return P(ny>.48?6:ny<-.45?(n<5?10:9):n<3?10:n>13?7:8);
  };
  // Long, tapering, scaly hairless tail; bent ground contact and subtle idle sweep.
  const tail:[[number,number],...Array<[number,number]>]=[[67,37],[82,44],[93,50],[97,55-f],[91,59-f],[83,59-f]];
  for(let i=0;i<tail.length-1;i++){
   const [x,y]=tail[i],[a,b]=tail[i+1];g.taperedLimb(x,y,2.8-i*.36,a,b,2.5-i*.38,(px,py,t,side)=>P((px+py)%4===0?32:side<0?33:7));
  }
  // Opposite limbs, then broad humped body and visible muscled fore/hind legs.
  g.taperedLimb(45,40,5,39,56,2,()=>P(6));g.ellipse(36,58,8,2,()=>P(7));
  g.taperedLimb(67,40,6,73,55,2.5,()=>P(6));g.ellipse(73,58,7,2,()=>P(7));
  g.ellipse(54,34+c,24,17,fur);g.ellipse(65,36+c,15,14,fur);g.ellipse(38,36+c,14,12,fur);
  g.taperedLimb(39,44+c,6,31,56,2.6,(x,y,t,side)=>P(side<0?10:7));g.ellipse(28,58,8,2.5,()=>P(9));
  g.ellipse(62,43+c,11,10,fur);g.taperedLimb(66,48,5,57,56,2.8,()=>P(8));g.ellipse(55,58,8,2.5,()=>P(9));
  // Ragged ears and tapering rodent head, nose, jaw, whiskers.
  g.ellipse(headX+10,23+c,9,10,(x,y,nx,ny)=>P(ny<-.5?9:7));
  g.ellipse(headX+10,22+c,5,6,(x,y,nx,ny)=>P(ny<-.4?35:32));
  g.ellipse(headX+1,36+c,14,10,fur);g.poly([[headX+1,31+c],[headX-16,38+c],[headX-19,42+c],[headX-4,46+c],[headX+10,42+c]],(x,y)=>P(y<37+c?9:y>42+c?7:8));
  g.ellipse(headX-18,41+c,3,2.5,()=>P(30));g.ellipse(headX-1,34+c,3.8,2.8,()=>P(30));g.px(headX-1,34+c,P(17));g.px(headX,33+c,P(12));
  if(f===2){g.poly([[headX-15,44+c],[headX-3,43+c],[headX-9,51+c]],()=>P(13));g.line(headX-13,45+c,headX-11,49+c,P(12),2);}
  else g.line(headX-14,44+c,headX-8,43+c,P(6));
  for(let n=0;n<3;n++){g.line(headX-13,42+c+n,headX-23,36+c+n*5,P(10));}
  for(let j=0;j<44;j++){const x=37+(j*13)%37,y=23+(j*7)%21;if(g.get(x,y)!==0)g.line(x,y,x+2,y+((j%3)-1),P(j%4===0?10:7));}
  for(const x of [25,28,31,51,54,57])g.line(x,58,x-2,60,P(11));
  return g.outline(P(0));
 });
 return {w:W,h:H,pixels:frames[0],frames,footBottomY:detectFootRow(frames[0],W,H)};
}
export function buildNativeGiantSnakeSprite(): PixelSprite {
 const W=102,H=91;
 const frames=[0,1,2,3].map(f=>{
  const g=createPainter(W,H),s=f===2?8:f===1?2:0;
  const scale=(x:number,y:number,t:number,side:number)=>P(side>.45?19:side<-.4?23:((x+Math.floor(y/2)*3)%9<2?21:22));
  // Overlapping coiled body with visible mottled scales, then rising S-neck.
  const coil=(cx:number,cy:number,rx:number,ry:number,r:number)=>{
   let prev:[number,number]=[cx+rx,cy];
   for(let j=1;j<=36;j++){
    const a=j/36*Math.PI*2,next:[number,number]=[cx+Math.cos(a)*rx,cy+Math.sin(a)*ry];
    g.taperedLimb(...prev,r,...next,r,scale);prev=next;
   }
  };
  coil(54,70,37,11,7);coil(46,66,23,9,7);
  g.taperedLimb(68,73,7,83,76,5,scale);g.taperedLimb(83,76,5,94,80,2,scale);g.taperedLimb(94,80,2,98,79,1,scale);
  const pts:[number,number,number][]=[[49,65,8],[42,53,8],[52,42,7],[64,29,7],[61-s,20+s*.4,6],[48-s,19+s*.6,7]];
  for(let i=0;i<pts.length-1;i++){const [x,y,r]=pts[i],[a,b,k]=pts[i+1];g.taperedLimb(x,y,r,a,b,k,scale);}
  g.ellipse(43-s,21+s*.6,14,8,(x,y,nx,ny)=>P(ny<-.4?23:ny>.55?20:(x+y)%5===0?21:22));
  g.poly([[34-s,16+s*.6],[23-s,21+s*.6],[26-s,27+s*.6],[43-s,29+s*.6],[53-s,22+s*.6]],(x,y)=>P(y<23+s*.6?22:21));
  g.ellipse(34-s,20+s*.6,3,2.7,()=>P(30));g.px(33-s,20+s*.6,P(17));g.px(34-s,19+s*.6,P(12));
  g.px(24-s,22+s*.6,P(30));
  if(f===2){g.poly([[24-s,25+s*.6],[43-s,26+s*.6],[29-s,39+s*.6]],()=>P(13));g.line(25-s,27+s*.6,27-s,33+s*.6,P(12),2);g.line(33-s,28+s*.6,33-s,33+s*.6,P(12));}
  else {g.line(24-s,26+s*.6,40-s,27+s*.6,P(19));if(f===1){g.line(24-s,25,17-s,27,P(14));g.line(17-s,27,13-s,24,P(14));g.line(17-s,27,12-s,28,P(14));}}
  return g.outline(P(0));
 });
 return {w:W,h:H,pixels:frames[0],frames,footBottomY:detectFootRow(frames[0],W,H)};
}
export function buildNativeGiantToadSprite(): PixelSprite {
 const W=104,H=79;
 const frames=[0,1,2,3].map(f=>{
  const g=createPainter(W,H),c=f===2?-6:f===1?2:0;
  const skin=(x:number,y:number,nx:number,ny:number)=>P(ny>.52?7:ny<-.4?((x+y)%7===0?11:10):(x*7+y*13)%11<2?21:9);
  // Wide crouching toad, folded muscular legs and long spread toes.
  g.ellipse(77,47+c,19,17,skin);g.ellipse(26,48+c,19,16,skin);
  g.taperedLimb(81,50+c,7,88,64,3,()=>P(7));g.ellipse(86,65,11,3,()=>P(8));
  g.taperedLimb(25,51+c,7,14,65,3,()=>P(7));g.ellipse(14,66,11,3,()=>P(9));
  g.ellipse(52,41+c,35,25,skin);
  g.ellipse(52,39+c,29,22,(x,y,nx,ny)=>P(ny>.53?9:ny<-.3?10:((x*13+y*7)%11<2?21:8)));
  g.ellipse(52,49+c,23,15,(x,y,nx,ny)=>P(ny>.55?10:9));
  g.ellipse(35,25+c,11,12,skin);g.ellipse(69,25+c,11,12,skin);
  for(const x of [35,69]){g.ellipse(x,25+c,7,5,()=>P(30));g.ellipse(x,25+c,5.3,3.5,(a,b,nx,ny)=>P(ny<-.1?17:10));g.line(x,23+c,x+1,27+c,P(30),2);g.px(x-2,23+c,P(12));}
  g.ellipse(52,39+c,21,10,skin);
  g.px(46,34+c,P(7));g.px(58,34+c,P(7));
  if(f===2){g.ellipse(52,46+c,19,8,(x,y,nx,ny)=>P(ny>.4?14:13));g.ellipse(52,50+c,12,3,()=>P(14));}
  else g.line(32,45+c,72,45+c,P(6),2);
  // Bumpy wart clusters with one light-facing pixel and dark underside.
  for(let i=0;i<45;i++){const x=22+(i*19)%62,y=28+c+(i*13)%26;if(g.get(x,y)!==0 && (y<36+c||x<34||x>70||y>49+c)){g.ellipse(x,y,1.8+i%2,1.55,(a,b,nx,ny)=>P(ny<-.15?11:7));}}
  for(const side of [-1,1]){let x=52+side*25;g.taperedLimb(x,48+c,6,x+side*5,65,3.3,(x,y,t,side)=>skin(x,y,side,t-.5));for(let n=0;n<4;n++){g.line(x+side*5,65,x+side*(4+n*3),70-n%2,P(10),2);}}
  return g.outline(P(0));
 });
 return {w:W,h:H,pixels:frames[0],frames,footBottomY:detectFootRow(frames[0],W,H)};
}

/** Emergency fallback only: dark horned plates and a glowing square hammer.
 * The authored fire-guardian sprites replace this independently. */
export function buildNativeFireGuardianSprite():PixelSprite{
 const W=68,H=80;
 const g=createPainter(W,H);
 const plate=(x:number,y:number,rx:number,ry:number)=>g.ellipse(x,y,rx,ry,(x,y,nx,ny)=>P(nx<-.55||ny<-.7?16:nx>.7||ny>.65?30:14));
 for(const side of [-1,1]){
  const x=34+side*9;
  g.taperedLimb(x,51,6,x+side*3,72,5,(_x,_y,_t,s)=>P(s<-.4?15:30));
  g.ellipse(x+side*5,73,8,4,()=>P(31));plate(x+side*2,62,5,5);
  g.taperedLimb(34+side*14,31,5,34+side*15,49,4,(_x,_y,_t,s)=>P(s<-.5?16:30));
  plate(34+side*17,27,11,9);g.line(34+side*14,23,34+side*20,30,P(17),2);
  g.line(34+side*8,15,34+side*12,8,P(30),5);g.line(34+side*12,8,34+side*8,3,P(30),4);
 }
 g.poly([[23,29],[45,29],[43,51],[25,51]],(x,y)=>P(x<27||y<33?15:30));
 g.line(34,31,34,48,P(16),2);g.ellipse(34,18,9,13,()=>P(30));g.ellipse(34,19,5,8,()=>P(14));
 g.line(31,17,37,17,P(18),2);g.line(34,17,34,24,P(17),1);
 g.line(18,50,59,48,P(31),4);g.poly([[53,39],[65,39],[66,55],[53,55]],(x,y)=>P(y<42||x>62?16:30));
 const pixels=g.outline();
 return {w:W,h:H,pixels,frames:[pixels],footBottomY:detectFootRow(pixels,W,H)};
}

/** Software/25D fallback. The main view uses the full-volume SpiderModel. */
export function buildNativeSpiderSprite(mother:boolean):PixelSprite{
 const W=120,H=75,frames=[0,1,2,3].map(f=>{
  const g=createPainter(W,H),a=f===2?5:0;
  for(let i=0;i<8;i++){const side=i<4?-1:1,k=i%4,hip=60+side*12,y=38-k*2,knee=60+side*(27+k*3),foot=60+side*(43+3*(k%2));
   g.taperedLimb(hip,y,4,knee,15+k*4,3,()=>P(7));g.taperedLimb(knee,15+k*4,3,foot,41+k*7,1.6,()=>P(6));g.line(foot,41+k*7,foot+side*3,45+k*7,P(7),2);}
  g.ellipse(60,30,20,19,(x,y,nx,ny)=>P(ny<-.4?9:ny>.5?6:8));g.ellipse(60,43+a,13,10,()=>P(7));
  for(let k=0;k<8;k++){const x=50+(k%4)*7,y=40+a+Math.floor(k/4)*4;g.px(x,y,P(10));g.px(x,y-1,P(12));}
  g.taperedLimb(53,50+a,3,50,59+a,0.8,()=>P(10));g.taperedLimb(67,50+a,3,70,59+a,0.8,()=>P(10));
  if(!mother){g.line(55,20,55,33,P(15),3);g.line(65,20,65,33,P(15),3);g.line(55,32,65,32,P(15),3);g.line(60,32,60,37,P(15),3);}
  return g.outline(P(0));
 });return {w:W,h:H,pixels:frames[0],frames,footBottomY:detectFootRow(frames[0],W,H)};
}

/** Emergency silhouette only until the authored Musca sprite/mesh has loaded. */
export function buildNativeGiantFlySprite(): PixelSprite {
 const w=48,h=40,pixels=new Uint32Array(w*h);
 const oval=(cx:number,cy:number,rx:number,ry:number,c:number)=>{
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(((x-cx)/rx)**2+((y-cy)/ry)**2<=1)pixels[y*w+x]=P(c);
 };
 oval(12,13,10,5,13);oval(36,13,10,5,13);
 oval(24,18,8,11,5);oval(24,26,7,6,9);
 oval(19,25,4,4,17);oval(29,25,4,4,17);
 for(let i=0;i<3;i++){for(let j=0;j<9;j++){let y=27+i*3+Math.floor(j/3);if(y<h){pixels[y*w+18-j]=P(4);pixels[y*w+29+j]=P(4);}}}
 return {w,h,pixels,footBottomY:detectFootRow(pixels,w,h)};
}

/** Visible if a winged GLB cannot be fetched, and in the classic renderer. */
export function buildNativeWingedSprite(bat:boolean):PixelSprite{
 const w=64,h=40,pixels=new Uint32Array(w*h);
 const oval=(cx:number,cy:number,rx:number,ry:number,c:number)=>{
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(((x-cx)/rx)**2+((y-cy)/ry)**2<=1)pixels[y*w+x]=P(c);
 };
 for(let i=0;i<2;i++){
  const sign=i===0?-1:1;
  for(let x=2;x<29;x++){
   const y0=9+Math.floor(x*.16),y1=bat?21+Math.floor(4*Math.sin(x*.45)):19+Math.floor(x*.28);
   for(let y=y0;y<y1;y++)pixels[y*w+32+sign*x]=P(y===y0?6:5);
  }
 }
 oval(32,22,bat?5:6,bat?8:11,bat?8:6);oval(32,13,5,5,bat?8:5);
 if(bat){oval(28,7,2,5,8);oval(36,7,2,5,8);}
 else {for(let y=13;y<17;y++)for(let x=30;x<35;x++)pixels[y*w+x]=P(4);}
 pixels[12*w+29]=P(20);pixels[12*w+35]=P(20);
 return {w,h,pixels,footBottomY:detectFootRow(pixels,w,h)};
}
