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
    v.set(x, y, z, next - best < 0.44 ? crease : limb.color(x, y, z), [face[0] / n, face[1] / n, face[2] / n]);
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
/** The scribe: warm weathered linen strips round the hand, braided twine cuff, dark monastic sleeve. */
export const SCRIBE: Glove = {
  skin: [0xab7e5b, 0xc4956f, 0x8a6143], wrap: [0x967656, 0xa07f5e, 0x8a6b4d], seam: 0x4b3424, edge: 0xb99365,
  sleeve: [0x4b3632, 0x543d38, 0x402d2a], sleeveFold: 0x241716, cord: [0xad7a40, 0x85582c], crease: 0x24160e,
};
/** Hanuš: a worn leather glove cut off at the fingers, a quilted sleeve. */
export const SOLDIER: Glove = {
  skin: [0xaa7b57, 0xbe8e67, 0x8f6444], wrap: [0x6f4c36, 0x77523b, 0x674631], seam: 0x3b261b, edge: 0x946b46,
  sleeve: [0x74664f, 0x7c6e56, 0x6c5e48], sleeveFold: 0x3d3326, cord: [0x583925, 0x472d1d], crease: 0x1e120c,
};

/** A right fist round a bar that runs along Y through the origin; `bar` is the half width of the bar in fine cubes.
 * The palm lies to the right of the bar, the fingers go round behind it and come back on the left, the thumb crosses in front.
 * `left` mirrors it. The wrist joins smoothly at the heel of the palm (WRIST_AT). */
export function fistVoxels(glove: Glove, bar: number, left = false): Voxels {
  const at = (deg: number, r: number, y: number): P => [Math.cos((deg * Math.PI) / 180) * r, y, Math.sin((deg * Math.PI) / 180) * r];
  const cloth = (x: number, y: number, z: number): number => {
    // Diagonal linen bandage strips wound cleanly round the metacarpals
    const band = Math.floor(y * 1.45 - x * 0.72 + z * 0.48);
    const n = ((band % 6) + 6) % 6;
    return n === 0 ? glove.seam : n === 1 ? glove.edge : pick(glove.wrap, x >> 2, band >> 1, z >> 2);
  };
  const flesh = (tip: P) => (x: number, y: number, z: number): number => {
    const d = Math.hypot(x - tip[0], y - tip[1], z - tip[2]);
    return d < 1.5 ? glove.skin[1] : d < 3.2 ? glove.skin[0] : glove.skin[2];
  };
  const ring = bar + 1.95;
  // Compact curled fingers tucked cleanly against the oak haft, knuckles wrapped in linen
  const fingers = [5.9, 2.0, -1.8, -5.4].map((y, i): Limb[] => {
    const r = [2.05, 2.1, 2.0, 1.8][i], long = [0.2, 0.8, 0.4, -0.5][i];
    const knuckle = at(-24, ring + 1.9, y + 0.3), middle = at(-96, ring + 0.8, y), end = at(-166, ring + 0.45, y - 0.25), tip = at(-218 - long * 8, ring + 0.15, y - 0.5);
    return [
      { a: knuckle, b: middle, ra: r + 0.25, rb: r + 0.05, color: cloth },
      { a: middle, b: end, ra: r, rb: r - 0.12, color: flesh(end) },
      { a: end, b: tip, ra: r - 0.12, rb: r - 0.45, color: flesh(tip) },
    ];
  });
  const wrist = WRIST_AT(bar);
  const palm: Limb[] = [
    { a: at(-10, ring + 2.0, 5.4), b: at(-10, ring + 1.9, -4.8), ra: 3.0, rb: 2.8, color: cloth },
    { a: at(18, ring + 2.3, 4.2), b: at(24, ring + 2.4, -4.6), ra: 3.3, rb: 3.3, color: cloth },
    { a: at(22, ring + 2.7, -0.8), b: wrist, ra: 4.1, rb: 4.3, color: cloth },
  ];
  // Wrapped thumb crossing firmly over the front of the haft, locking the grip
  const base = at(42, ring + 2.0, 2.4), joint = at(78, ring + 1.6, 7.2), nail = at(132, ring + 1.0, 7.6);
  const thumb: Limb[] = [
    { a: base, b: joint, ra: 2.7, rb: 2.25, color: cloth },
    { a: joint, b: nail, ra: 2.2, rb: 1.75, color: flesh(nail) },
  ];
  const v = carve([...fingers, palm, thumb], glove.crease);
  return left ? v.mirrored() : v;
}
/** Where the forearm joins the fist at the natural heel of the palm, in fine cubes. */
export function WRIST_AT(bar: number): P {
  return [bar + 5.8, -5.8, 2.8];
}
/** A forearm from the wrist at the origin down along -Y: linen cuff, braided twine binding, then sculptural dark sleeve folds. */
export function forearmVoxels(glove: Glove, long = 60): Voxels {
  const v = new Voxels();
  for (let y = 3; y >= -long; y--) {
    const down = -y;
    // Linen wrap under the cuff (0..6), twin braided twine cords (6..13), collared cuff trim (13..17), heavy folded sleeve (17..)
    const wave = down > 16 ? Math.sin(down * 0.44 + Math.sin(down * 0.17) * 1.6) : 0;
    const cordBump = down >= 6 && down <= 12 ? (down === 7 || down === 8 || down === 11 || down === 12 ? 0.55 : -0.2) : 0;
    const cuffRim = down >= 14 && down <= 17 ? 0.85 : 0;
    const r = down < 6 ? 4.4 + Math.max(0, down) * 0.12
      : down <= 12 ? 5.15 + cordBump
      : down <= 17 ? 6.1 + cuffRim
      : Math.min(10.2, 6.7 + (down - 17) * 0.095) + wave * 0.55;
    const n = Math.ceil(r) + 1;
    for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
      const ang = Math.atan2(z, x);
      const braid = Math.sin(ang * 7 + down * 1.4) > 0 ? 0 : 1;
      const d = Math.hypot(x, z * 1.06);
      if (d > r) continue;
      const aslant = Math.round(x * 0.28 + z * 0.22);
      const row = down + aslant;
      let color: number;
      if (down < 6) {
        color = ((row % 5) + 5) % 5 === 0 ? glove.seam : ((row % 5) + 5) % 5 === 1 ? glove.edge : pick(glove.wrap, x >> 2, y >> 1, z >> 2);
      } else if (down <= 12) {
        color = (down === 7 || down === 8 || down === 11 || down === 12) ? glove.cord[braid] : glove.seam;
      } else if (down <= 17) {
        color = down === 14 || down === 15 ? glove.edge : down === 17 ? glove.sleeveFold : pick(glove.wrap, x >> 2, y >> 1, z >> 2);
      } else {
        const pleat = Math.sin(ang * 3 + down * 0.11);
        color = wave < -0.72 || pleat < -0.82 ? glove.sleeveFold : down === 23 || down === 24 ? glove.cord[braid] : pick(glove.sleeve, x >> 2, y >> 2, z >> 2);
      }
      const flat = Math.hypot(x, z) || 1;
      const dip = down < 6 ? 0 : down <= 12 ? (cordBump > 0 ? 0 : 0.18) : Math.cos(down * 0.44 + Math.sin(down * 0.17) * 1.6) * 0.32;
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
