import * as THREE from 'three';
import { pick, VOXEL, Voxels } from './voxelWeapons';

/** Hands that hold what the party carries, carved from cubes half the size of those of the weapons, so that every finger
 * can be told apart. A hand is a set of tapering limbs; a cube takes the colour of the limb it lies in, and where two
 * limbs meet it is dark, as in the painted torch hand the models are drawn after. */
export const FINE = VOXEL / 2;
type P = readonly [number, number, number];
interface Limb { a: P; b: P; ra: number; rb: number; color: (x: number, y: number, z: number) => number }

/** Signed distance to a limb: a line with a radius at each end. */
function reach(l: Limb, x: number, y: number, z: number): number {
  const [ax, ay, az] = l.a, dx = l.b[0] - ax, dy = l.b[1] - ay, dz = l.b[2] - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - l.ra - (l.rb - l.ra) * t;
}
/** `parts` are lists of limbs that flow into each other; only different parts are parted by a dark crease. */
function carve(parts: readonly Limb[][], crease: number): Voxels {
  const v = new Voxels(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const l of parts.flat()) for (const [p, r] of [[l.a, l.ra], [l.b, l.rb]] as const) for (let k = 0; k < 3; k++) {
    lo[k] = Math.min(lo[k], Math.floor(p[k] - r));
    hi[k] = Math.max(hi[k], Math.ceil(p[k] + r));
  }
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
    let best = 1e9, next = 1e9, limb: Limb | null = null;
    for (const part of parts) {
      let near = 1e9, mine: Limb | null = null;
      for (const l of part) {
        const d = reach(l, x, y, z);
        if (d < near) [near, mine] = [d, l];
      }
      if (near < best) [next, best, limb] = [best, near, mine];
      else if (near < next) next = near;
    }
    if (best > 0 || !limb) continue;
    const face: [number, number, number] = [reach(limb, x + 0.5, y, z) - reach(limb, x - 0.5, y, z), reach(limb, x, y + 0.5, z) - reach(limb, x, y - 0.5, z), reach(limb, x, y, z + 0.5) - reach(limb, x, y, z - 0.5)];
    const n = Math.hypot(...face) || 1;
    v.set(x, y, z, next - best < 0.75 ? crease : limb.color(x, y, z), [face[0] / n, face[1] / n, face[2] / n]);
  }
  return v;
}

export interface Glove {
  /** Bare fingers, or null when the glove covers them. */
  skin: readonly number[];
  wrap: readonly number[];
  seam: number;
  edge: number;
  sleeve: readonly number[];
  sleeveFold: number;
  cord: readonly number[];
  crease: number;
}
/** The scribe: linen strips round the palm, a dark habit tied with twine. */
export const SCRIBE: Glove = {
  skin: [0xc09068, 0xd2a57c, 0xab7a55], wrap: [0x8e7152, 0x947656, 0x886b4d], seam: 0x4e3727, edge: 0xa98558,
  sleeve: [0x4a3634, 0x4e3937, 0x463331], sleeveFold: 0x261a1b, cord: [0x9c6a36, 0x85582c], crease: 0x24160f,
};
/** Hanuš: a worn leather glove cut off at the fingers, a quilted sleeve. */
export const SOLDIER: Glove = {
  skin: [0xba8a63, 0xcb9d75, 0xa57450], wrap: [0x74503a, 0x7a553d, 0x6e4b36], seam: 0x402a1f, edge: 0x966c47,
  sleeve: [0x7b6d55, 0x807259, 0x766851], sleeveFold: 0x43392b, cord: [0x553725, 0x482e1f], crease: 0x20130d,
};

/** A right fist round a bar that runs along Y through the origin; `bar` is the half width of the bar in fine cubes.
 * The palm lies to the right of the bar, the fingers go round behind it and come back on the left, the thumb crosses in front.
 * `left` mirrors it. The wrist is at WRIST. */
export function fistVoxels(glove: Glove, bar: number, left = false): Voxels {
  const at = (deg: number, r: number, y: number): P => [Math.cos((deg * Math.PI) / 180) * r, y, Math.sin((deg * Math.PI) / 180) * r];
  const cloth = (x: number, y: number, z: number): number => {
    // Strips wound aslant: a shadow under each, a worn edge above it
    const n = (((y * 2 + x + z) % 13) + 13) % 13;
    return n < 2 ? glove.seam : n < 4 ? glove.edge : pick(glove.wrap, x >> 2, y >> 1, z >> 2);
  };
  const flesh = (tip: P) => (x: number, y: number, z: number): number => {
    const d = Math.hypot(x - tip[0], y - tip[1], z - tip[2]);
    return d < 1.5 ? glove.skin[1] : d < 3.4 ? glove.skin[0] : glove.skin[2];
  };
  const ring = bar + 2.1;
  const fingers = [6.6, 2.3, -2, -6].map((y, i): Limb[] => {
    const r = [2.25, 2.3, 2.25, 2][i], long = [0, 1, 0.6, -0.8][i];
    const knuckle = at(-28, ring + 2.2, y + 0.4), middle = at(-100, ring + 0.9, y), end = at(-168, ring + 0.6, y - 0.3), tip = at(-222 - long * 9, ring + 0.2, y - 0.6);
    return [
      { a: knuckle, b: middle, ra: r + 0.25, rb: r, color: cloth },
      { a: middle, b: end, ra: r, rb: r - 0.1, color: flesh(end) },
      { a: end, b: tip, ra: r - 0.1, rb: r - 0.45, color: flesh(tip) },
    ];
  });
  const palm: Limb[] = [
    { a: at(-12, ring + 2.4, 6), b: at(-12, ring + 2.2, -5.4), ra: 3.1, rb: 2.9, color: cloth },
    { a: at(22, ring + 2.6, 4.4), b: at(30, ring + 2.8, -5), ra: 3.3, rb: 3.4, color: cloth },
    { a: at(26, ring + 3.4, 0), b: WRIST_AT(bar), ra: 4.6, rb: 4.3, color: cloth },
  ];
  const base = at(48, ring + 2.2, 3.4), joint = at(74, ring + 1.9, 8.4), nail = at(136, ring + 1.1, 8.9);
  const thumb: Limb[] = [
    { a: base, b: joint, ra: 3, rb: 2.5, color: cloth },
    { a: joint, b: nail, ra: 2.45, rb: 1.95, color: flesh(nail) },
  ];
  const v = carve([...fingers, palm, thumb], glove.crease);
  return left ? v.mirrored() : v;
}
/** Where the forearm joins the fist, in fine cubes. */
export function WRIST_AT(bar: number): P {
  return [bar + 11.5, -5.5, 8.5];
}
/** A forearm from the wrist at the origin down along -Y: the cuff tied with a cord, then the sleeve growing wider. */
export function forearmVoxels(glove: Glove, long = 58): Voxels {
  const v = new Voxels();
  for (let y = 3; y >= -long; y--) {
    const down = -y;
    // The cloth under the cord, the cord itself in two turns, and the sleeve with its folds
    const fold = down > 13 ? Math.sin(down * 0.52 + Math.sin(down * 0.21) * 2) : 0;
    const r = down < 6 ? 4.5 + Math.max(0, down) * 0.12 : down < 13 ? 5.2 + (down % 3 === 0 ? 0.5 : 0) : Math.min(9.2, 6.6 + (down - 13) * 0.075) + fold * 0.45;
    const n = Math.ceil(r);
    for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
      const aslant = Math.round(x * 0.35 + z * 0.2), d = Math.hypot(x, z * 1.08);
      if (d > r) continue;
      const row = down + aslant;
      const color = down < 6 ? (((row % 5) + 5) % 5 === 0 ? glove.seam : pick(glove.wrap, x >> 2, y >> 1, z >> 2))
        : down < 13 ? (down % 3 === 0 ? pick(glove.cord, x, y, z) : glove.seam)
        : down === 13 || down === 14 ? pick(glove.cord, x, 0, z)
        : ((row % 9) + 9) % 9 === 0 || fold < -0.88 ? glove.sleeveFold : pick(glove.sleeve, x >> 2, y >> 2, z >> 2);
      const flat = Math.hypot(x, z) || 1, dip = down < 6 ? 0 : down < 13 ? (down % 3 === 0 ? 0 : 0.15) : Math.cos(down * 0.52 + Math.sin(down * 0.21) * 2) * 0.35;
      const k = Math.hypot(1, dip);
      v.set(x, y, z, color, [x / flat / k, dip / k, z / flat / k]);
    }
  }
  return v;
}

const DOWN = new THREE.Vector3(0, -1, 0);
/** One arm: the fist is fixed to what it holds, the forearm follows between it and an elbow that stays with the body. */
export class Arm {
  readonly fist: THREE.Mesh;
  readonly forearm: THREE.Mesh;
  private readonly wrist = new THREE.Vector3();
  private readonly line = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();

  /** `held` is the piece in the hand, `grip` the height of the fist on it in metres; both sit in `rig`, the frame of the body. */
  /** Arms in the same sleeve share its geometry; `parts` belongs to whoever owns the arms, and disposes of it with them. */
  constructor(private readonly rig: THREE.Object3D, private readonly held: THREE.Object3D, glove: Glove, material: THREE.Material, bar: number, grip: THREE.Vector3, readonly elbow: THREE.Vector3, left = false, private readonly parts = new Map<string, THREE.BufferGeometry>()) {
    const shared = (key: string, make: () => Voxels) => {
      let g = parts.get(key);
      if (!g) parts.set(key, (g = make().geometry(FINE)));
      return g;
    };
    const who = glove === SCRIBE ? 'scribe' : 'soldier';
    this.fist = new THREE.Mesh(shared(who + bar + left, () => fistVoxels(glove, bar, left)), material);
    this.fist.position.copy(grip);
    held.add(this.fist);
    this.forearm = new THREE.Mesh(shared(who, () => forearmVoxels(glove)), material);
    this.forearm.visible = false;
    rig.add(this.forearm);
    const w = WRIST_AT(bar);
    this.wrist.set(left ? -w[0] : w[0], w[1], w[2]).multiplyScalar(FINE);
  }
  /** After the piece has been placed for this frame. */
  follow(): void {
    this.forearm.visible = this.held.visible;
    if (!this.held.visible) return;
    this.held.updateMatrix();
    this.fist.updateMatrix();
    const at = this.forearm.position.copy(this.wrist).applyMatrix4(this.fist.matrix).applyMatrix4(this.held.matrix);
    this.forearm.scale.copy(this.held.scale);
    this.forearm.quaternion.copy(this.turn.setFromUnitVectors(DOWN, this.line.copy(this.elbow).sub(at).normalize()));
  }
  dispose(): void {
    this.rig.remove(this.forearm);
    for (const g of this.parts.values()) g.dispose();
    this.parts.clear();
  }
}
