/** Stairs between two floors, seen as a place: a way up behind a pointed arch with light at its head, and a way down
 * that opens in the floor, with the cold shine of the flooded crypt at its foot. View only, no game rules.
 * Local frame: the square is 3 m, -Z is the wall the stairs belong to, +Z the side the party stands on.
 * Light is baked into the vertex colours of the stone; `userData.lights` asks the renderer for real lamps. */
import * as THREE from 'three';
import { CELL_SIZE, WALL_HEIGHT, createHangingLanternGroup, createLightShaftGroup, type SharedPropMaterials } from './gothicVaultGeo';

export type Way = 0 | 1 | 2 | 3;

/** Which side the stairs take: the end wall of a dead end, else a wall beside the way through; never a special wall.
 * `open` = a square to walk to, `rock` = plain wall with nothing hidden in it. Null when there is no such wall. */
export function stairSide(open: (d: Way) => boolean, rock: (d: Way) => boolean): Way | null {
  const all: Way[] = [0, 3, 2, 1], ways = all.filter(open);
  if (ways.length === 1) {
    const back = ((ways[0] + 2) % 4) as Way;
    if (rock(back)) return back;
  }
  const beside = (d: Way) => open(((d + 1) % 4) as Way) && open(((d + 3) % 4) as Way);
  return all.find((d) => rock(d) && beside(d)) ?? all.find(rock) ?? null;
}
/** Turn that points the local -Z of a stair group to `side`. */
export const stairYaw = (side: Way): number => [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];

export interface StairArt {
  wall: THREE.Material;
  floor: THREE.Material;
  /** Stone of the arch mouldings and curbs. */
  trim: THREE.Material;
  props: SharedPropMaterials;
  /** Masonry of the place the stairs lead to; it is drawn unlit beyond them. */
  beyond: THREE.Texture | null;
}
export interface StairLamp { x: number; y: number; z: number; color: number; intensity: number; distance: number; kind: 'sconce' | 'moon' }

type V = [number, number, number];
type Light = (p: V) => V;
type Map2 = (p: V) => [number, number];
const HALF = CELL_SIZE / 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const by = (c: V, k: number): V => [c[0] * k, c[1] * k, c[2] * k];
const flat = (c: V): Light => () => c;
/** Texture laid out like on the walls of the dungeon, so the joints match. */
const onX: Map2 = (p) => [p[0] / CELL_SIZE + 0.5, p[1] / WALL_HEIGHT];
const onZ: Map2 = (p) => [p[2] / CELL_SIZE + 0.5, p[1] / WALL_HEIGHT];
const onY: Map2 = (p) => [p[0] / CELL_SIZE + 0.5, -p[2] / CELL_SIZE + 0.5];

/** Quads of one material. Each is turned to face `to`, whatever order its corners come in. */
class Quads {
  private readonly pos: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  add(corners: [V, V, V, V], to: V, uv: Map2, light: Light): void {
    const tri = (a: V, b: V, c: V) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const size = Math.hypot(n[0], n[1], n[2]);
      if (size < 1e-9) return;
      let list = [a, b, c];
      if (n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0) {
        list = [a, c, b];
        n = [-n[0], -n[1], -n[2]];
      }
      for (const p of list) {
        this.pos.push(...p);
        this.normal.push(n[0] / size, n[1] / size, n[2] / size);
        this.uv.push(...uv(p));
        this.color.push(...light(p));
      }
    };
    const [a, b, c, d] = corners;
    tri(a, b, c);
    tri(a, c, d);
  }
  /** A block of stone or iron, lit by the same rule as the walls around it. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, light: Light, turn = 0, axis: 'x' | 'y' | 'z' = 'z'): void {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (axis === 'x') geo.rotateX(turn);
    else if (axis === 'z') geo.rotateZ(turn);
    else geo.rotateY(turn);
    geo.translate(x, y, z);
    const src = geo.toNonIndexed(), p = src.getAttribute('position'), n = src.getAttribute('normal'), uv = src.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.normal.push(n.getX(i), n.getY(i), n.getZ(i));
      this.uv.push(uv.getX(i) * Math.max(0.2, w / CELL_SIZE), uv.getY(i) * Math.max(0.2, h / WALL_HEIGHT));
      this.color.push(...light([p.getX(i), p.getY(i), p.getZ(i)]));
    }
    geo.dispose();
    src.dispose();
  }
  mesh(mat: THREE.Material, into: THREE.Group, name: string): void {
    if (!this.pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    into.add(m);
  }
}

/** Pointed arch from the left springing over the apex to the right one. */
export function pointedArch(half: number, spring: number, apex: number, steps = 6): [number, number][] {
  const rise = apex - spring, c = (rise * rise - half * half) / (2 * half), r = half + c;
  const top = Math.atan2(rise, -c), left: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + (top - Math.PI) * (i / steps);
    left.push([c + Math.cos(a) * r, spring + Math.sin(a) * r]);
  }
  return [...left, ...left.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}
/** Dressed stones around an arch and down its jambs, standing proud of the wall at `z`. */
function moulding(q: Quads, half: number, spring: number, apex: number, z: number, light: Light, jambs = true): void {
  const arc = pointedArch(half + 0.09, spring, apex + 0.1);
  for (let i = 0; i < arc.length - 1; i++) {
    const [x0, y0] = arc[i], [x1, y1] = arc[i + 1];
    q.box(Math.hypot(x1 - x0, y1 - y0) - 0.008, i % 2 ? 0.2 : 0.23, i % 2 ? 0.2 : 0.24, (x0 + x1) / 2, (y0 + y1) / 2, z, light, Math.atan2(y1 - y0, x1 - x0));
  }
  q.box(0.2, 0.3, 0.3, 0, apex + 0.12, z + 0.02, light);
  for (const s of [-1, 1]) {
    if (jambs) for (let i = 0; i < 4; i++) q.box(i % 2 ? 0.2 : 0.25, spring / 4 - 0.008, i % 2 ? 0.2 : 0.24, s * (half + (i % 2 ? 0.1 : 0.12)), spring * (i + 0.5) / 4, z, light);
    q.box(0.3, 0.09, 0.3, s * (half + 0.1), spring + 0.02, z, light);
  }
}
const mapOf = (m: THREE.Material) => (m as THREE.MeshStandardMaterial).map ?? null;
const unlit = (map: THREE.Texture | null, extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false, fog: false, ...extra });

const UP = { half: 1.0, spring: 1.55, apex: 2.45, tread: 0.3, rise: 0.18, foot: -0.6, head: -4.2, end: -4.45 };

/** Stairs climbing through a pointed arch in the wall towards a lit door. Takes the place of that wall face. */
export function createStairUp(art: StairArt): THREE.Group {
  const g = new THREE.Group();
  g.name = 'stair-up';
  const wall = new Quads(), floor = new Quads(), trim = new Quads(), far = new Quads(), wood = new Quads(), iron = new Quads();
  const inner = new Quads(), treads = new Quads();
  const { half, spring, apex, tread, rise, foot, head, end } = UP;
  const steps = Math.round((foot - head) / tread), top = steps * rise, slope = rise / tread, face = -HALF;
  /** Warm light falls from the head of the stairs. */
  const glow: Light = (p) => {
    const t = clamp((foot - p[2]) / (foot - head));
    return by(mix([0.82, 0.8, 0.8], [1.0, 0.82, 0.58], t), 0.8 + t * t * 1.25);
  };
  /** Behind the wall nothing but the light from above: from nearly dark at the arch to amber at the door. */
  const above: Light = (p) => {
    const t = clamp((face - p[2]) / (face - head));
    return by(mix([0.8, 0.66, 0.55], [1.25, 0.66, 0.26], t), 0.085 + 1.05 * t ** 1.35);
  };
  // The wall around the opening, shaded like every other wall, warmed at the reveal.
  const low = -0.03, high = low + WALL_HEIGHT + 0.06;
  const ao: Light = (p) => {
    const base = 1 - 0.32 * clamp(1 - p[1] / 0.3), cornice = 1 - 0.27 * clamp(1 - (high - p[1]) / 0.25);
    const side = 1 - 0.19 * clamp(1 - (HALF - Math.abs(p[0])) / 0.24);
    const warm = clamp(1 - (Math.abs(p[0]) - half) / 0.45) * 0.22;
    return by([1 + warm, 1 + warm * 0.55, 1], Math.max(0.6, base * cornice * side));
  };
  const faceUv: Map2 = (p) => [p[0] / CELL_SIZE + 0.5, (p[1] - low) / (high - low)];
  const front: V = [0, 0, 1];
  for (const s of [-1, 1]) {
    const xs = [s * half, s * (HALF - 0.24), s * HALF], ys = [low, 0.3, spring, high - 0.25, high];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
      wall.add([[xs[i], ys[j], face], [xs[i + 1], ys[j], face], [xs[i + 1], ys[j + 1], face], [xs[i], ys[j + 1], face]], front, faceUv, ao);
    }
  }
  const arc = pointedArch(half, spring, apex);
  for (let i = 0; i < arc.length - 1; i++) {
    const [x0, y0] = arc[i], [x1, y1] = arc[i + 1];
    wall.add([[x0, y0, face], [x1, y1, face], [x1, high, face], [x0, high, face]], front, faceUv, ao);
  }
  moulding(trim, half, spring, apex, face + 0.02, (p) => by([1.12, 1.0, 0.88], 0.8 + 0.35 * clamp(p[1] / apex)));
  // The steps: dark risers, lit treads and a bright worn edge on each.
  for (let i = 0; i < steps; i++) {
    const zf = foot - i * tread, zb = zf - tread, y = (i + 1) * rise, out = zf > face;
    const lamp = out ? glow : above;
    (out ? wall : inner).add([[-half, y - rise, zf], [half, y - rise, zf], [half, y, zf], [-half, y, zf]], front, onX, (p) => by(lamp(p), p[1] < y - 0.001 ? 0.3 : 0.5));
    (out ? floor : treads).add([[-half, y, zf], [half, y, zf], [half, y, zb], [-half, y, zb]], [0, 1, 0], onY, (p) => by(lamp(p), p[2] > zf - 0.001 ? 1.3 : 0.8));
    (out ? trim : inner).box(half * 2, 0.03, 0.06, 0, y - 0.01, zf, (p) => by(lamp(p), out ? 1.4 : 2.6));
    // Cheeks of the steps that stand out into the square.
    if (out) for (const s of [-1, 1]) {
      const zc = Math.max(zb, face);
      wall.add([[s * half, 0, zf], [s * half, 0, zc], [s * half, y, zc], [s * half, y, zf]], [s, 0, 0], onZ, (p) => by(glow(p), 0.55 + 0.3 * clamp(p[1] / y)));
    }
  }
  treads.add([[-half, top, head], [half, top, head], [half, top, end], [-half, top, end]], [0, 1, 0], onY, above);
  // The passage behind the wall rises with the stairs.
  const lift = (z: number) => slope * Math.max(0, face - Math.max(z, head));
  const zs = [face];
  for (let z = foot - tread * 4; z > head + 0.01; z -= tread) zs.push(z);
  zs.push(head, end);
  const section: [number, number][] = [[-half, 0], ...arc, [half, 0]];
  for (let k = 0; k < zs.length - 1; k++) {
    for (let j = 0; j < section.length - 1; j++) {
      const at = (i: number, z: number): V => [section[i][0], section[i][1] + (i === 0 || i === section.length - 1 ? 0 : lift(z)), z];
      const mx = (section[j][0] + section[j + 1][0]) / 2, my = (section[j][1] + section[j + 1][1]) / 2;
      const upright = Math.abs(section[j][0] - section[j + 1][0]) < 1e-6;
      inner.add([at(j, zs[k]), at(j, zs[k + 1]), at(j + 1, zs[k + 1]), at(j + 1, zs[k])], [-mx, upright ? 0 : spring - my - 0.5, 0],
        upright ? onZ : (p) => [p[2] / CELL_SIZE, p[0] / CELL_SIZE], (p) => by(above(p), upright ? 0.5 + 0.25 * clamp((p[1] - lift(p[2])) / 1.6) : 0.38));
    }
  }
  // Ribs across the passage keep its depth readable.
  for (const z of [-2.45, -3.45]) {
    const d = lift(z);
    for (let i = 0; i < arc.length - 1; i++) {
      const [x0, y0] = arc[i], [x1, y1] = arc[i + 1];
      inner.box(Math.hypot(x1 - x0, y1 - y0) + 0.01, 0.14, 0.18, (x0 + x1) / 2, (y0 + y1) / 2 + d - 0.05, z, (p) => by(above(p), 0.85), Math.atan2(y1 - y0, x1 - x0));
    }
    for (const s of [-1, 1]) inner.box(0.14, spring + d - (foot - z) * slope + 0.2, 0.18, s * (half - 0.05), (spring + d + (foot - z) * slope) / 2 - 0.05, z, (p) => by(above(p), 0.8));
  }
  // The room above: unlit masonry of the upper floor in warm light, and its door standing ajar.
  const beyond: Light = (p) => by([1.9, 0.95, 0.3], 1.5 - 0.7 * clamp(Math.abs(p[0]) / half) - 0.45 * clamp((p[1] - top) / 1.6));
  const lit = lift(end);
  for (let i = 0; i < arc.length - 1; i++) {
    const [x0, y0] = arc[i], [x1, y1] = arc[i + 1];
    far.add([[x0, top, end + 0.01], [x1, top, end + 0.01], [x1, y1 + lit, end + 0.01], [x0, y0 + lit, end + 0.01]], front, onX, beyond);
  }
  const stone: Light = () => [0.3, 0.16, 0.08];
  for (const s of [-1, 1]) inner.box(0.22, 1.5, 0.16, s * 0.72, top + 0.75, end + 0.09, stone);
  const door = pointedArch(0.66, top + 1.15, top + 1.72);
  for (let i = 0; i < door.length - 1; i++) {
    const [x0, y0] = door[i], [x1, y1] = door[i + 1];
    inner.box(Math.hypot(x1 - x0, y1 - y0) + 0.02, 0.2, 0.16, (x0 + x1) / 2, (y0 + y1) / 2 + 0.06, end + 0.09, stone, Math.atan2(y1 - y0, x1 - x0));
  }
  const leaf = 0.78, open = 1.3, hx = -0.66, cos = Math.cos(open), sin = Math.sin(open);
  const along = (t: number, y: number, w: number, h: number, d: number, out: number, q: Quads, c: V) =>
    q.box(w, h, d, hx + cos * t + sin * out, y, end + 0.12 + sin * t - cos * out, flat(c), -open, 'y');
  for (let i = 0; i < 4; i++) along((i + 0.5) * leaf / 4, top + 0.68, leaf / 4 - 0.012, 1.36, 0.06, 0, wood, i % 2 ? [0.2, 0.09, 0.03] : [0.13, 0.055, 0.02]);
  for (const y of [0.25, 1.05]) along(leaf * 0.45, top + y, leaf * 0.9, 0.06, 0.09, 0, iron, [0.05, 0.035, 0.025]);

  wall.mesh(art.wall, g, 'stair-wall');
  floor.mesh(art.floor, g, 'stair-treads');
  trim.mesh(art.trim, g, 'stair-trim');
  inner.mesh(unlit(art.beyond ?? mapOf(art.wall)), g, 'stair-passage');
  treads.mesh(unlit(mapOf(art.floor)), g, 'stair-passage-treads');
  wood.mesh(unlit(art.props.oakWood.map), g, 'stair-door');
  iron.mesh(unlit(null), g, 'stair-iron');
  far.mesh(unlit(art.beyond, { side: THREE.DoubleSide }), g, 'stair-beyond');
  const shaft = createLightShaftGroup(0xf0be7a, 4.0, 1.5, 0.1);
  shaft.position.set(0, 0.35, -0.75);
  shaft.rotation.x = -Math.atan2(tread, rise);
  g.add(shaft);
  g.userData.lights = [
    // Spills out of the arch onto the wall, the lowest steps and the floor.
    { x: 0, y: 2.45, z: -1.05, color: 0xffb870, intensity: 4.5, distance: 5.5, kind: 'sconce' },
  ] satisfies StairLamp[];
  return g;
}

const DOWN = { half: 1.38, near: -0.46, tread: 0.3, rise: 0.22, depth: 2.5, water: -1.72 };

/** A stairwell in the floor along the wall, going down towards local +X (`to` = 1) or -X. It replaces the floor of the
 * square: the rest of the square stays to walk on. `closed` tells which other sides are walls, for the floor shading;
 * `yaw` keeps the flagstones turned like in the other squares. */
export function createStairDown(art: StairArt, to: 1 | -1, closed: { left: boolean; right: boolean; front: boolean }, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'stair-down';
  const wall = new Quads(), floor = new Quads(), treads = new Quads(), trim = new Quads(), far = new Quads(), iron = new Quads(), water = new Quads(), halo = new Quads();
  const { half, near, tread, rise, depth } = DOWN;
  const back = -HALF, x0 = -to * half, x1 = to * half, steps = Math.round((2 * half) / tread), run = (2 * half) / steps;
  // Floor of the square around the opening.
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const floorUv: Map2 = (p) => [(p[0] * cos + p[2] * sin) / CELL_SIZE + 0.5, -(-p[0] * sin + p[2] * cos) / CELL_SIZE + 0.5];
  const shade: Light = (p) => {
    const dim = (on: boolean, d: number) => (on ? 1 - 0.29 * clamp(1 - d / 0.38) : 1);
    const v = Math.max(0.6, dim(closed.left, p[0] + HALF) * dim(closed.right, HALF - p[0]) * dim(closed.front, HALF - p[2]) * dim(true, p[2] - back));
    return [v, v, v];
  };
  const slab = (ax: number, bx: number, az: number, bz: number) =>
    floor.add([[ax, 0, az], [bx, 0, az], [bx, 0, bz], [ax, 0, bz]], [0, 1, 0], floorUv, shade);
  const xs = [-HALF, -half, half, HALF], zs = [near, 0.5, HALF - 0.38, HALF];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) slab(xs[i], xs[i + 1], zs[j], zs[j + 1]);
  slab(-HALF, -half, back, near);
  slab(half, HALF, back, near);
  /** Warm torchlight at the lip turns into the cold shine of the flooded crypt rising from below. */
  const deep: Light = (p) => {
    const t = clamp(-p[1] / 1.9);
    return mix([0.3, 0.215, 0.145], [0.075, 0.4, 0.45], t ** 0.8);
  };
  const bottom = -depth;
  wall.add([[-half, bottom, back], [half, bottom, back], [half, 0, back], [-half, 0, back]], [0, 0, 1], onX, deep);
  wall.add([[-half, bottom, near], [half, bottom, near], [half, 0, near], [-half, 0, near]], [0, 0, -1], onX, (p) => by(deep(p), 0.8));
  wall.add([[x1, bottom, back], [x1, bottom, near], [x1, 0, near], [x1, 0, back]], [-to, 0, 0], onZ, (p) => by(deep(p), 0.85));
  wall.add([[x0, bottom, back], [x0, bottom, near], [x0, 0, near], [x0, 0, back]], [to, 0, 0], onZ, (p) => by(deep(p), 0.7));
  for (let i = 0; i < steps; i++) {
    const a = x0 + to * i * run, b = x0 + to * (i + 1) * run, y = -(i + 1) * rise;
    treads.add([[a, y, back], [b, y, back], [b, y, near], [a, y, near]], [0, 1, 0], onY,
      (p) => by(deep(p), (p[0] - a) * to < 0.001 ? 0.75 : 1.25));
    wall.add([[a, y, back], [a, y, near], [a, y + rise, near], [a, y + rise, back]], [to, 0, 0], onZ, (p) => by(deep(p), p[1] > y + 0.001 ? 0.62 : 0.3));
    wall.box(0.06, 0.03, near - back, a + to * 0.012, y + rise - 0.012, (near + back) / 2, (p) => by(deep(p), 2.4));
  }
  // The way goes on under the far wall: a low pointed arch with the crypt shining through it.
  const mid = (back + near) / 2, wide = (near - back) / 2 - 0.06;
  const arc = pointedArch(wide, -1.15, -0.55, 5);
  const shine: Light = (p) => by([0.2, 0.82, 0.9], 1.35 - 0.8 * clamp((p[1] - bottom) / 1.9) - 0.4 * clamp(Math.abs(p[2] - mid) / wide));
  for (let i = 0; i < arc.length - 1; i++) {
    const [u0, y0] = arc[i], [u1, y1] = arc[i + 1], x = x1 - to * 0.012;
    far.add([[x, bottom, mid + u0], [x, bottom, mid + u1], [x, y1, mid + u1], [x, y0, mid + u0]], [-to, 0, 0], onZ, shine);
    trim.box(0.14, Math.hypot(u1 - u0, y1 - y0) + 0.01, 0.13, x1 - to * 0.05, (y0 + y1) / 2 + 0.03, mid + (u0 + u1) / 2,
      (p) => by(deep(p), 1.1), 0);
  }
  // Water over the lowest steps.
  const wet = DOWN.water, shore = x0 + to * run * Math.floor(-wet / rise);
  water.add([[shore, wet, back], [x1, wet, back], [x1, wet, near], [shore, wet, near]], [0, 1, 0], onY, flat([0.06, 0.42, 0.5]));
  for (let i = 0; i < 6; i++) {
    const u = shore + (x1 - shore) * ((i * 0.37 + 0.12) % 1), v = back + (near - back) * ((i * 0.61 + 0.2) % 1);
    water.add([[u - 0.09, wet + 0.004, v], [u + 0.09, wet + 0.004, v], [u + 0.09, wet + 0.004, v + 0.014], [u - 0.09, wet + 0.004, v + 0.014]], [0, 1, 0], onY, flat([0.9, 1.6, 1.6]));
  }
  // A curb of dressed stone on the open sides with a low post at each corner; the head of the stairs stays free.
  const curb: Light = (p) => by([1.12, 1.02, 0.9], 0.75 + 2.2 * clamp(p[1] / 0.45) * 0.2);
  for (let i = 0; i < 6; i++) trim.box((2 * half) / 6 - 0.012, 0.13, 0.17, -half + (i + 0.5) * half / 3, 0.065, near + 0.085, curb);
  for (let i = 0; i < 3; i++) trim.box(0.11, 0.13, (near - back) / 3 - 0.012, x1 + to * 0.055, 0.065, back + (i + 0.5) * (near - back) / 3, curb);
  for (const x of [x1 + to * 0.04]) {
    trim.box(0.17, 0.42, 0.19, x, 0.21, near + 0.085, curb);
    trim.box(0.22, 0.07, 0.24, x, 0.455, near + 0.085, curb);
  }
  // An iron ring of a rope handrail along the wall leads the eye down.
  const rail: Light = () => [0.16, 0.12, 0.09];
  const slopeLen = Math.hypot(2 * half, steps * rise);
  iron.box(slopeLen, 0.045, 0.045, 0, 0.78 - (steps * rise) / 2, back + 0.09, rail, -to * Math.atan2(steps * rise, 2 * half));
  for (let i = 0; i < 4; i++) {
    const t = i / 3, x = x0 + (x1 - x0) * t;
    iron.box(0.06, 0.06, 0.1, x, 0.78 - steps * rise * t, back + 0.05, rail);
  }
  // A stone portal stands over the head of the stairs: seen along the way, it says from afar where one goes down.
  const pier = near + 0.09, inner = pier - 0.1, centre = (back + inner) / 2, span = (inner - back) / 2, gate = x0 - to * 0.05;
  const stone: Light = (p) => mix([0.8, 1.02, 1.05], [1.18, 1.04, 0.9], clamp(p[1] / 1.5));
  for (let i = 0; i < 5; i++) trim.box(i % 2 ? 0.24 : 0.28, 1.5 / 5 - 0.008, i % 2 ? 0.2 : 0.23, gate, 1.5 * (i + 0.5) / 5, pier, stone);
  trim.box(0.34, 0.09, 0.29, gate, 1.52, pier, stone);
  const bow = pointedArch(span + 0.09, 1.55, 2.2);
  for (let i = 0; i < bow.length - 1; i++) {
    const [u0, y0] = bow[i], [u1, y1] = bow[i + 1];
    trim.box(i % 2 ? 0.24 : 0.28, i % 2 ? 0.19 : 0.22, Math.hypot(u1 - u0, y1 - y0) - 0.006, gate, (y0 + y1) / 2, centre + (u0 + u1) / 2, stone, -Math.atan2(y1 - y0, u1 - u0), 'x');
  }
  trim.box(0.3, 0.28, 0.2, gate, 2.32, centre, stone);
  // Cold light from below lies on the wall and on the edge of the floor.
  const none: V = [0, 0, 0], cold: V = [0.012, 0.092, 0.115];
  const at = (x: number): V => by(cold, Math.sin(Math.PI * clamp((x + half) / (2 * half))) ** 0.7);
  for (let i = 0; i < 10; i++) {
    const a0 = -half + (2 * half * i) / 10, a1 = -half + (2 * half * (i + 1)) / 10;
    halo.add([[a0, 0.001, back + 0.035], [a1, 0.001, back + 0.035], [a1, 1.7, back + 0.035], [a0, 1.7, back + 0.035]], [0, 0, 1], onX,
      (p) => (p[1] > 0.1 ? none : at(p[0])));
    halo.add([[a0, 0.012, near + 0.17], [a1, 0.012, near + 0.17], [a1, 0.012, near + 1.0], [a0, 0.012, near + 1.0]], [0, 1, 0], onY,
      (p) => (p[2] > near + 0.5 ? none : by(at(p[0]), 0.8)));
  }

  wall.mesh(unlit(mapOf(art.wall)), g, 'stair-well');
  floor.mesh(art.floor, g, 'stair-floor');
  treads.mesh(unlit(mapOf(art.floor)), g, 'stair-well-treads');
  trim.mesh(art.trim, g, 'stair-trim');
  iron.mesh(unlit(null), g, 'stair-iron');
  far.mesh(unlit(art.beyond, { side: THREE.DoubleSide }), g, 'stair-beyond');
  halo.mesh(unlit(null, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), g, 'stair-halo');
  water.mesh(unlit(null, { transparent: true, opacity: 0.55, depthWrite: false }), g, 'stair-water');
  // Cold vapour of the flooded crypt stands over the opening.
  const vapour = createLightShaftGroup(0x3fb8c4, 2.4, 2.3, 0.11);
  vapour.position.set(to * 0.35, -1.1, mid);
  g.add(vapour);
  const lantern = createHangingLanternGroup(art.props);
  lantern.position.set(to * 0.55, -0.12, centre);
  g.add(lantern);
  g.userData.lights = [
    { x: to * 0.55, y: -0.85, z: mid, color: 0x58c4cc, intensity: 5.5, distance: 4.2, kind: 'moon' },
    { x: to * 0.45, y: 1.8, z: centre + 0.1, color: 0xffb468, intensity: 6, distance: 6, kind: 'sconce' },
  ] satisfies StairLamp[];
  return g;
}
