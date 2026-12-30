import * as THREE from 'three';

/** Weapons in the hand, carved from small cubes: every cube one flat colour, as a painted sprite given a third dimension.
 * One geometry and one material per piece; the shapes are those of the 15th century, only the grain is coarse. */
type RGB = readonly [number, number, number];
const hex = (c: number): RGB => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
export const pick = (list: readonly number[], x: number, y: number, z: number, seed = 0): number => {
  let n = Math.imul(x + 41, 374761393) ^ Math.imul(y + 97, 668265263) ^ Math.imul(z + 13, 1274126177) ^ Math.imul(seed + 5, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return list[((n ^ (n >>> 16)) >>> 0) % list.length];
};

/** One number for a cube; no piece reaches further than 512 cubes from its origin. */
const cell = (x: number, y: number, z: number): number => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
export class Voxels {
  private readonly cells = new Map<number, { at: RGB; color: number; round?: RGB }>();
  /** `round` is the way the surface of a curved thing faces here: such a cube is lit as a part of the curve, not side by side. */
  set(x: number, y: number, z: number, color: number, round?: RGB): this {
    this.cells.set(cell(x, y, z), { at: [x, y, z], color, round });
    return this;
  }
  has(x: number, y: number, z: number): boolean {
    return this.cells.has(cell(x, y, z));
  }
  mirrored(): Voxels {
    const v = new Voxels();
    for (const { at: [x, y, z], color, round: r } of this.cells.values()) v.set(-x, y, z, color, r && [-r[0], r[1], r[2]]);
    return v;
  }
  get size(): number {
    return this.cells.size;
  }
  /** Only the faces that can be seen. Tops are lighter and undersides darker, so the cubes read even in flat light. */
  geometry(unit: number): THREE.BufferGeometry {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], index: number[] = [];
    const color = new THREE.Color();
    for (const { at: [x, y, z], color: c, round } of this.cells.values()) {
      const rgb = hex(c);
      const curved = round ? 0.9 + 0.16 * round[1] : 0;
      for (const [n, u, v, flat] of FACES) {
        const shade = curved || flat;
        if (this.has(x + n[0], y + n[1], z + n[2])) continue;
        color.setRGB(rgb[0] * shade, rgb[1] * shade, rgb[2] * shade, THREE.SRGBColorSpace);
        const base = pos.length / 3;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          for (let k = 0; k < 3; k++) pos.push(([x, y, z][k] + (n[k] + u[k] * a + v[k] * b) * 0.5) * unit);
          nor.push(...(round ?? n));
          col.push(color.r, color.g, color.b);
        }
        index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(index);
    return g;
  }
}
/** normal, right, up, brightness; right × up = normal */
const FACES: readonly (readonly [RGB, RGB, RGB, number])[] = [
  [[0, 0, 1], [1, 0, 0], [0, 1, 0], 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 0.9],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0], 0.86], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 0.8],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1], 1.08], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 0.66],
];

const OAK = [0x7d6547, 0x89704f, 0x6f583c, 0x82694a, 0x64503a], OAK_DARK = [0x5e4a35, 0x52402d, 0x67523b];
const LEATHER = [0x5a3d2e, 0x684838, 0x4b3226], IRON = [0x6d7178, 0x7a7f86, 0x62666e, 0x71767c, 0x585c64], IRON_DARK = [0x474b53, 0x3f434a, 0x51555c];
const RUST = 0x7b5238, BRASS = [0xc0943f, 0xd0a550, 0xa87e33], RED = [0x8f2a26, 0x9d312b, 0x7f2320];
const SILVER = [0xa9bccd, 0xb6c8d6, 0x9db1c4], STEEL = [0x8d9cab, 0x9aa8b5, 0x808f9f];
const iron = (x: number, y: number, z: number) => (pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], x, y, z, 7) === 0 ? RUST : pick(IRON, x, y, z));

/** The unit of every weapon, in metres of the hand rig. */
export const VOXEL = 0.0135;

/** A straight double-edged blade: bright edges, a fuller down the middle, silver worn off here and there. */
function blade(v: Voxels, from: number, rows: number, half: (t: number) => number, metal: readonly number[], fuller: number): void {
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), w = Math.max(0, Math.round(half(t))), y = from + i;
    for (let x = -w; x <= w; x++) {
      const edge = Math.abs(x) === w, mid = x === 0;
      const nick = edge && w > 0 && pick([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], x, i, 3) === 0;
      // Slanting gleams, as a painter of small sprites would set them
      const gleam = ((i - x * 2) % 17 + 17) % 17 < 3;
      const body = x < 0 ? pick(metal, x, i, 0) : darker(pick(metal, x, i, 1), 0.72);
      const color = edge && w > 0 ? (nick ? 0x6f7b88 : x < 0 ? 0xf3f8fb : 0xc3d0db) : mid && w > 0 && t < fuller ? 0x4d5a68 : gleam ? 0xe4eef5 : body;
      v.set(x, y, 0, color);
      // A flat ridge on both sides makes the blade thicker in the middle, and leaves the fuller sunk between them
      if (!edge && !(mid && t < fuller)) for (const z of [-1, 1]) if (w > 1) v.set(x, y, z, color);
    }
  }
}
const darker = (c: number, k: number): number => {
  const [r, g, b] = hex(c);
  return (Math.round(r * 255 * k) << 16) | (Math.round(g * 255 * k) << 8) | Math.round(b * 255 * k);
};
/** A round bar along Y; radius in cubes. */
function bar(v: Voxels, y0: number, y1: number, r: number, color: (x: number, y: number, z: number) => number, cx = 0, cz = 0): void {
  const n = Math.ceil(r);
  for (let y = y0; y <= y1; y++) for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) if (x * x + z * z <= r * r + 0.3) v.set(cx + x, y, cz + z, color(x, y, z));
}
const wrap = (x: number, y: number, z: number) => ((y + x + z) % 3 === 0 ? 0x2f1a10 : pick(LEATHER, x, y, z));
const grain = (list: readonly number[]) => (x: number, y: number, z: number) => pick(list, x, Math.floor(y / (3 + ((x * 7 + z * 5) & 1))), z);

export function swordVoxels(): Voxels {
  const v = new Voxels();
  bar(v, -19, -3, 1, wrap);
  // Quillons bent a little towards the blade, brass caps
  for (let x = -9; x <= 9; x++) for (const z of [-1, 0, 1]) {
    const y = Math.abs(x) > 6 ? -1 : -2;
    v.set(x, y, z, Math.abs(x) >= 8 ? pick(BRASS, x, y, z) : pick(STEEL, x, y, z));
    if (Math.abs(x) <= 2) v.set(x, -1, z, pick(BRASS, x, -1, z));
  }
  // Wheel pommel with a small cross
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if (x * x + y * y <= 11) for (const z of [-1, 0, 1]) v.set(x, -22 + y, z, pick(BRASS, x, y, z));
  for (const z of [-2, 2]) for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) v.set(x, -22 + y, z, 0x7a2320);
  blade(v, 0, 58, (t) => (t < 0.86 ? 2 : 2.4 * (1 - (t - 0.86) / 0.14)), SILVER, 0.62);
  return v;
}
/** A rondel dagger: two discs and a stiff narrow blade. */
export function daggerVoxels(): Voxels {
  const v = new Voxels();
  bar(v, -14, -2, 1, wrap);
  for (const [y, r] of [[-1, 3], [-15, 3]] as const) bar(v, y, y, r, (x, yy, z) => (x * x + z * z >= 7 ? pick(BRASS, x, yy, z) : pick(STEEL, x, yy, z)));
  bar(v, -16, -16, 1, (x, y, z) => pick(BRASS, x, y, z));
  blade(v, 0, 32, (t) => (t < 0.88 ? 1 : 0), STEEL, 0.5);
  return v;
}
export function haftVoxels(): Voxels {
  const v = new Voxels();
  bar(v, -54, 4, 1.5, grain(OAK));
  bar(v, -31, -14, 1.5, wrap);
  for (const y of [-13, -32]) bar(v, y, y, 2, (x, yy, z) => pick(BRASS, x, yy, z));
  bar(v, 0, 1, 2, iron);
  bar(v, 5, 8, 2, iron);
  bar(v, 9, 9, 1, (x, y, z) => pick(IRON_DARK, x, y, z));
  return v;
}
/** One link lying in the XY plane, its length along Y. */
export function linkVoxels(): Voxels {
  const v = new Voxels();
  for (let x = -1; x <= 1; x++) for (let y = -2; y <= 2; y++) if (Math.abs(x) === 1 ? Math.abs(y) < 2 : Math.abs(y) === 2) v.set(x, y, 0, x < 0 || y > 0 ? pick(IRON, x, y, 0) : pick(IRON_DARK, x, y, 0));
  return v;
}
/** The ball, its loop upwards: riveted iron with a band and fourteen spikes. */
export function ballVoxels(): Voxels {
  const v = new Voxels(), r = 5;
  for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
    const d = x * x + y * y + z * z;
    if (d > 27 || d < 9) continue;
    v.set(x, y, z, y === 0 ? pick(IRON_DARK, x, y, z) : y > 2 ? darkerOrLighter(iron(x, y, z), 1.12) : iron(x, y, z));
  }
  const spike = (dx: number, dy: number, dz: number, long: number) => {
    const n = Math.hypot(dx, dy, dz);
    for (let i = 0; i <= long * 2; i++) {
      const at = 4.6 + i / 2, c = i > long * 2 - 2 ? 0xe9edf0 : i > long ? 0xb9c1c8 : 0x8d949c;
      const p = [dx, dy, dz].map((k) => Math.round((k / n) * at));
      if (i < 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = Math.abs(dx) > 0.5 * n ? [p[0], p[1] + a, p[2] + b] : Math.abs(dy) > 0.5 * n ? [p[0] + a, p[1], p[2] + b] : [p[0] + a, p[1] + b, p[2]];
        v.set(q[0], q[1], q[2], 0x737a82);
      }
      v.set(p[0], p[1], p[2], c);
    }
  };
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) spike(x, y, z, 4);
  for (const y of [1, -1]) for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) spike(x, y * 0.8, z, 3);
  for (const [x, y] of [[-1, 6], [1, 6], [-1, 7], [1, 7], [0, 8]]) v.set(x, y, 0, pick(IRON_DARK, x, y, 0));
  return v;
}
const darkerOrLighter = (c: number, k: number): number => {
  const [r, g, b] = hex(c), f = (n: number) => Math.min(255, Math.round(n * 255 * k));
  return (f(r) << 16) | (f(g) << 8) | f(b);
};
/** `foot` is the lowest cube of the shaft: the hand's staff is cut short below the view, a figure's reaches the ground. */
export function staffVoxels(foot = -28): Voxels {
  const v = new Voxels();
  bar(v, foot, 38, 1.4, grain(OAK));
  for (const y of [-12, -4, 9, 21]) v.set(1, y, 1, 0x4a2e18).set(1, y + 1, 1, 0x55361d);
  bar(v, 32, 33, 2, (x, y, z) => pick(BRASS, x, y, z));
  bar(v, 39, 43, 1.6, iron);
  return v;
}
/** The abbey shield; its back with the straps is what the bearer sees. */
export function shieldVoxels(): Voxels {
  const v = new Voxels(), W = 16, H = 21;
  // Flat on top, drawn to a blunt point below
  const half = (y: number) => (y > -6 ? W : Math.round(W * Math.sqrt(Math.max(0, 1 - ((-6 - y) / 16.5) ** 2))));
  for (let y = -H; y <= H; y++) {
    const w = half(y);
    if (w < 2) continue;
    for (let x = -w; x <= w; x++) {
      const rim = Math.abs(x) >= w - 0 || y === H || half(y - 1) < Math.abs(x) || half(y - 1) < 2;
      const seam = (x + 40) % 8 === 0, wood = seam ? 0x3b2513 : pick((Math.floor((x + 40) / 8) & 1) ? OAK : OAK_DARK, Math.floor((x + 40) / 8), Math.floor(y / 4), x & 3);
      const cross = Math.abs(x) <= 2 || Math.abs(y - 5) <= 2;
      v.set(x, y, 0, rim ? iron(x, y, 0) : wood);
      v.set(x, y, 1, rim ? iron(x, y, 1) : wood);
      v.set(x, y, -1, rim ? iron(x, y, 2) : cross ? pick(RED, x, y, 0) : pick(OAK, x >> 1, y >> 2, 0));
      if (rim && (x + y) % 6 === 0) v.set(x, y, 2, 0x9aa1a8);
    }
  }
  // Iron band with rivets and two straps for the arm
  for (let x = -W + 1; x < W; x++) for (const y of [13, -4]) v.set(x, y, 2, x % 5 === 0 ? 0xa9b0b6 : iron(x, y, 2));
  for (const x of [-7, 6]) for (let y = -2; y <= 11; y++) v.set(x, y, y === -2 || y === 11 ? 2 : 3, pick(LEATHER, x, y, 0)).set(x + 1, y, y === -2 || y === 11 ? 2 : 3, pick(LEATHER, x + 1, y, 0));
  for (let x = -2; x <= 2; x++) for (let y = 3; y <= 7; y++) if (x * x + (y - 5) ** 2 <= 5) v.set(x, y, -2, pick(IRON, x, y, 0));
  return v;
}

/** Diffuse light plus a little of the piece's own colour, so that the side turned from the torch is dark and not black. */
export function createWeaponMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.12 });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;')
      // The torch is an arm's length away: its light is held back, or steel turns into a white blot
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	vec3 lit = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.001));
	float glare = dot(lit, vec3(0.3, 0.59, 0.11));
	reflectedLight.directDiffuse = diffuseColor.rgb * mix(lit, vec3(glare), 0.45) / (1.0 + glare * 1.5);`);
  };
  m.customProgramCacheKey = () => 'voxel-weapon';
  return m;
}
