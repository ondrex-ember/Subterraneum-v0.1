import * as THREE from 'three';
import { torchFlicker, type TorchAppearance } from './torchAppearance';
import { Arm, FINE, SCRIBE } from './voxelHands';
import { pick, Voxels } from './voxelWeapons';

const OAK = [0x6b4328, 0x774a2c, 0x5c3821, 0x805332], BARK = 0x351e12, RIDGE = 0x8e5e39;
const IRON = [0x6d503d, 0x795944, 0x614635, 0x735440], DARK = [0x3d2c23, 0x473328], WORN = 0xb88956, BRASS = 0xe0aa4c;
/** Half width of the haft in fine cubes, and where the hand holds it. */
const HAFT = 3.2, GRIP = -27 * FINE;
/** The basket: height and half width at the bottom and at the rim. */
const CAGE = { from: 3, to: 23, foot: 5.8, rim: 9.6 };

/** The torch of the scribe: straight hand-hewn oak haft, riveted iron collar and bold crenelated fire-basket. The ember bed lies at the origin. */
export function torchVoxels(): Voxels {
  const v = new Voxels();
  const disc = (y: number, out: number, inner: number, color: (x: number, z: number) => number) => {
    const n = Math.ceil(out);
    for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
      const d = Math.hypot(x, z);
      if (d <= out && d > inner) v.set(x, y, z, color(x, z));
    }
  };
  const bed = CAGE.from + 5;
  const at = (y: number) => y - bed;
  // Straight, sturdy hand-hewn oak haft with crisp longitudinal grain & torchlit ridges (no crooked branch wobble)
  for (let y = -76; y < -4; y++) {
    const taper = HAFT + (y < -48 ? 0.15 : y > -16 ? 0.25 : 0);
    const n = Math.ceil(taper);
    for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
      if (Math.hypot(x, z) > taper + 0.15) continue;
      const facet = Math.round(Math.atan2(z, x) * 3.8);
      const grain = ((facet * 5 + Math.floor((y + facet) / 6)) % 7 + 7) % 7;
      const col = grain === 0 ? BARK : grain === 4 && (y & 3) !== 0 ? RIDGE : pick(OAK, facet, Math.floor(y / 5), 0);
      v.set(x, at(y), z, col);
    }
  }
  // Forged iron collar directly above the grip: riveted lower band, recessed neck, flaring basket cup
  const iron = (y: number) => (x: number, z: number) => pick(IRON, x >> 1, y, z >> 1);
  for (let y = -12; y <= -9; y++) disc(at(y), 5.1, 0, (x, z) => (y === -9 ? WORN : y === -12 ? pick(DARK, x, y, z) : pick(IRON, x, y, z)));
  for (let y = -8; y <= -5; y++) disc(at(y), 4.2, 0, (x, z) => pick(DARK, x, y, z));
  for (let y = -4; y <= 1; y++) disc(at(y), 4.6 + (y + 4) * 0.24, 0, (x, z) => pick(IRON, x >> 1, y, z >> 1));
  disc(at(2), 6.2, 0, () => WORN);
  for (let k = 0; k < 6; k++) v.set(Math.round(Math.cos(k * 1.047) * 5.4), at(-10), Math.round(Math.sin(k * 1.047) * 5.4), BRASS);
  const half = (y: number) => CAGE.foot + ((CAGE.rim - CAGE.foot) * (y - CAGE.from)) / (CAGE.to - CAGE.from);
  // Three stout horizontal wrought-iron hoops with bright worn top edges
  for (const y0 of [CAGE.from, 11, 19]) for (let y = y0; y < y0 + 3; y++) {
    disc(at(y), half(y) + 1.0, half(y) - 1.25, (x, z) => (y === y0 + 2 ? WORN : y === y0 ? pick(DARK, x, y, z) : iron(y)(x, z)));
  }
  // Eight bold crenelated iron staves flaring evenly outward, brass-riveted at every hoop
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.35, top = CAGE.to + 3;
    for (let y = CAGE.from; y <= top; y++) {
      const r = half(y) + (y > CAGE.to ? (y - CAGE.to) * 0.18 : 0);
      for (const side of [-0.8, 0.0, 0.8]) for (const deep of [0, -1]) {
        const x = Math.round(Math.cos(a) * (r + deep) - Math.sin(a) * side), z = Math.round(Math.sin(a) * (r + deep) + Math.cos(a) * side);
        v.set(x, at(y), z, y === top ? WORN : side > 0.4 ? pick(DARK, k, y, 0) : pick(IRON, k, y, deep));
      }
    }
    for (const y of [CAGE.from + 1, 12, 20]) v.set(Math.round(Math.cos(a) * (half(y) + 1.45)), at(y), Math.round(Math.sin(a) * (half(y) + 1.45)), BRASS);
  }
  return v;
}
/** What burns in the basket: pitch-soaked wood, black outside and glowing in the cracks. */
export function emberVoxels(): Voxels {
  const v = new Voxels();
  for (let x = -7; x <= 7; x++) for (let z = -7; z <= 7; z++) for (let y = -4; y <= 5; y++) {
    const bump = 1.6 * Math.sin(x * 1.3 + z * 0.7) + 1.3 * Math.cos(z * 1.7 - x * 0.4);
    if (Math.hypot(x, z) > 6.2 + y * 0.12 || y > 2.6 + bump * 0.7) continue;
    v.set(x, y, z, pick([0xffd76a, 0xff9a2e, 0xf0641c, 0xc23a14, 0x5a1c10, 0x2a1510, 0x2a1510], x, y, z, 3));
  }
  return v;
}

export const FLAME_W = 34, FLAME_H = 74;
/** Rows of the picture that lie inside the basket: there the flame is held in by the iron. */
const HELD = 15;
/** From the dark red edge to the white heart; the same steps as the flames of the title screen, with one darker added. */
const WARM = [[0x8c, 0x24, 0x10], [0xc2, 0x42, 0x16], [0xe8, 0x74, 0x22], [0xf9, 0xb4, 0x40], [0xff, 0xe2, 0x86], [0xff, 0xf6, 0xcf]] as const;
const GAS = [[0x1c, 0x34, 0x7a], [0x2a, 0x5c, 0xb4], [0x4a, 0x8e, 0xe0], [0x86, 0xbe, 0xf6], [0xbe, 0xe2, 0xff], [0xf0, 0xfa, 0xff]] as const;
const spot = (x: number, y: number): number => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const soft = (x: number, y: number): number => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w);
  return (spot(i, j) * (1 - s) + spot(i + 1, j) * s) * (1 - t) + (spot(i, j + 1) * (1 - s) + spot(i + 1, j + 1) * s) * t;
};
/** One picture of the flame, a square per cube of the torch. `clock` is the flame's own time in seconds, `lean` bends the tip
 * (−1 to 1). Tongues are holes torn into a rising column of heat, so they climb, part from it and go out as real ones do. */
export function paintFlame(out: Uint8Array, clock: number, width: number, height: number, lean: number, gas: boolean): void {
  out.fill(0);
  const ramp = gas ? GAS : WARM, mid = (FLAME_W - 1) / 2, tall = Math.max(1, height), wide = Math.max(1.2, width / 2);
  const breath = 1 + 0.07 * Math.sin(clock * 2.3) + 0.05 * Math.sin(clock * 3.9 + 1.2);
  const top = Math.min(FLAME_H - 1, tall * breath);
  for (let y = 0; y < top; y++) {
    const u = y / top;
    // Held in by the basket, full just above its rim, then drawn out to a tip
    const open = Math.min(1, y / HELD), free = Math.max(0, (y - HELD) / Math.max(1, top - HELD));
    const body = Math.min(0.52 + 0.24 * open, 1) * (1 - free) + Math.sin(Math.min(1, free * 3 + 0.5) * Math.PI * 0.5) * Math.pow(1 - free, 0.7) * Math.min(1, free * 5);
    const bend = lean * wide * 1.7 * Math.pow(u, 1.5) + Math.sin(clock * 2.9 - u * 4.6) * wide * 0.34 * u + Math.sin(clock * 5.3 - u * 8.5 + 0.8) * wide * 0.13 * u;
    for (let x = 0; x < FLAME_W; x++) {
      const side = (x - mid - bend) / (wide * body + 0.35), d = Math.abs(side);
      if (d > 1.25) continue;
      const torn = soft(x * 0.23 + 9, y * 0.13 - clock * 4.1) * 0.62 + soft(x * 0.47 + 40, y * 0.27 - clock * 7.2) * 0.38;
      const heat = 1.16 - d * d * 0.78 - u * 0.62 - (torn - 0.36) * (0.42 + u * 1.25);
      if (heat < 0.2) continue;
      const step = heat > 0.98 ? 5 : heat > 0.82 ? 4 : heat > 0.63 ? 3 : heat > 0.45 ? 2 : heat > 0.31 ? 1 : 0;
      const o = (y * FLAME_W + x) * 4, c = ramp[step];
      out[o] = c[0];
      out[o + 1] = c[1];
      out[o + 2] = c[2];
      out[o + 3] = 255;
    }
  }
}

/** How fast the flame lives in still air, against the hasty flame of the first versions. */
export const STILL_AIR = 0.4;
/** The flame's own clock. In still air it is calm; `draught` 1 gives back the old hasty flame, for places where the wind blows. */
export const flamePace = (draught = 0): number => STILL_AIR + (1 - STILL_AIR) * Math.max(0, Math.min(1, draught));

const REACH = 0.64;
/** The torch in the hand of the scribe, in the space of the camera. */
export class HandTorch {
  readonly root = new THREE.Group();
  /** Wind on the flame, 0 to 1. Nothing sets it yet: it waits for draughty places. */
  draught = 0;
  clock = 0;
  private readonly torch = new THREE.Group();
  private readonly arm: Arm;
  private readonly body: THREE.Mesh;
  private readonly coal: THREE.Mesh;
  private readonly coalMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  private readonly pixels = new Uint8Array(FLAME_W * FLAME_H * 4);
  private readonly picture = new THREE.DataTexture(this.pixels, FLAME_W, FLAME_H, THREE.RGBAFormat);
  private readonly flameMaterial = new THREE.MeshBasicMaterial({ map: this.picture, alphaTest: 0.5, toneMapped: false, fog: false, side: THREE.DoubleSide });
  private readonly flame: THREE.Mesh;
  private painted = -1;
  private lean = 0;
  private wasYaw = 0;
  private readonly was = new THREE.Vector3();

  constructor(camera: THREE.Object3D, material: THREE.Material) {
    this.root.name = 'hand-torch';
    this.body = new THREE.Mesh(torchVoxels().geometry(FINE), material);
    this.coal = new THREE.Mesh(emberVoxels().geometry(FINE), this.coalMaterial);
    this.picture.magFilter = this.picture.minFilter = THREE.NearestFilter;
    this.picture.colorSpace = THREE.SRGBColorSpace;
    const plane = new THREE.PlaneGeometry(FLAME_W * FINE, FLAME_H * FINE);
    plane.translate(0, (FLAME_H * FINE) / 2, 0);
    this.flame = new THREE.Mesh(plane, this.flameMaterial);
    this.torch.add(this.body, this.coal);
    this.root.add(this.torch, this.flame);
    // Natural diagonal sweep from bottom-right shoulder into the wrapped palm (matching torch-hand.png)
    this.arm = new Arm(this.root, this.torch, SCRIBE, material, HAFT, new THREE.Vector3(0, GRIP, 0), new THREE.Vector3(0.84, -0.64, 0.22));
    this.root.visible = false;
    camera.add(this.root);
  }
  /** `ember` is where the ember bed is to be seen, in camera space at any depth; `size` that of the whole picture there.
   * `eye` and `yaw` are the party's place and heading: walking and turning bend the flame. */
  update(dt: number, visible: boolean, ember: THREE.Vector3, size: number, appearance: TorchAppearance, eye: THREE.Vector3, yaw: number): void {
    this.clock += dt * flamePace(this.draught);
    const turned = Math.atan2(Math.sin(yaw - this.wasYaw), Math.cos(yaw - this.wasYaw)), dx = eye.x - this.was.x, dz = eye.z - this.was.z;
    const aside = Math.hypot(dx, dz) < 1.6 ? dx * Math.cos(yaw) - dz * Math.sin(yaw) : 0;
    this.wasYaw = yaw;
    this.was.copy(eye);
    if (dt > 0) {
      // The flame stays behind the hand: turning left (yaw grows) leaves it to the right
      const push = Math.max(-1, Math.min(1, (turned * 0.34 - aside * 0.3) / dt));
      this.lean += (push - this.lean) * (1 - Math.exp(-dt * 5));
    }
    this.root.visible = visible;
    if (!visible) return;
    const near = REACH / -ember.z, scale = (size * near) / 0.76;
    this.torch.position.copy(ember).multiplyScalar(near);
    this.torch.position.x += 0.09 * scale;
    this.torch.position.y += 0.02 * scale;
    this.torch.scale.setScalar(scale);
    this.torch.rotation.set(-0.10, -0.18, 0.25);
    this.arm.follow();
    this.coal.visible = appearance.lit;
    const motion = torchFlicker(appearance, this.clock);
    this.coalMaterial.color.setScalar(0.62 + 0.38 * Math.min(1, motion.intensity)).multiply(TINT.setHex(appearance.gas ? 0x9cc4ff : 0xffffff));
    this.flame.visible = appearance.lit;
    this.flame.position.copy(this.torch.position);
    this.flame.scale.setScalar(scale);
    this.flame.rotation.z = 0.05;
    // Fourteen pictures in a second, as an animator would draw them; between them the flame stands still
    const picture = Math.floor(this.clock * (14 / STILL_AIR));
    if (picture === this.painted || !appearance.lit) return;
    this.painted = picture;
    paintFlame(this.pixels, this.clock, 26 * (appearance.flameWidth / 0.54) * motion.width, 64 * (appearance.flameHeight / 0.595) * motion.height, this.lean, appearance.gas);
    this.picture.needsUpdate = true;
  }
  /** Height of the drawn flame in camera space, for the sparks. */
  get size(): number {
    return this.torch.scale.x * FLAME_H * FINE;
  }
  get ember(): THREE.Vector3 {
    return this.torch.position;
  }
  dispose(): void {
    this.root.removeFromParent();
    this.arm.dispose();
    for (const m of [this.body, this.coal, this.flame]) m.geometry.dispose();
    this.coalMaterial.dispose();
    this.flameMaterial.dispose();
    this.picture.dispose();
  }
}
const TINT = new THREE.Color();
