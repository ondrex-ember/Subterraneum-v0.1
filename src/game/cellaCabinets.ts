/** Golden: tall oak cabinets standing open. The back is at z = 0, the front towards +z, the floor at y = 0.
 * One holds weapons, one things for work. Weapons and torches are the very models the hand holds, the picks the crypt's one. */
import * as THREE from 'three';
import { createAbandonedPickaxe } from './environmentGeometry';
import type { SharedPropMaterials } from './gothicVaultGeo';
import { torchVoxels } from './handTorch';
import { FINE } from './voxelHands';
import { ballVoxels, daggerVoxels, haftVoxels, linkVoxels, staffVoxels, swordVoxels, VOXEL, type Voxels } from './voxelWeapons';
import { loadWeaponModel, type WeaponModelId } from './weaponModels';

export interface CabinetMats {
  oak: THREE.Material; darkWood: THREE.Material; trim: THREE.Material; iron: THREE.Material;
  stone: THREE.Material; rust: THREE.Material; linen: THREE.Material;
  /** Pale enough to be read against the dark back of the cabinet. */
  haft: THREE.Material; steel: THREE.Material;
  /** For the voxel models: createWeaponMaterial(). */
  voxel: THREE.Material;
}

/** Outer width of the carcass, its depth, the width of one door and how far the doors are swung back. */
const W = 1.64, D = 0.40, DOOR = 0.75, OPEN = (148 * Math.PI) / 180;

function add(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}
const box = (g: THREE.Object3D, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => add(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
function rod(g: THREE.Object3D, mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const d = b.clone().sub(a);
  add(g, new THREE.CylinderGeometry(r, r, d.length(), 6), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    .quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}
/** A pair of iron pegs out of the back board. */
const pegs = (g: THREE.Object3D, mat: THREE.Material, x: number, y: number, half: number) => {
  for (const s of [-1, 1]) box(g, mat, 0.022, 0.022, 0.14, x + s * half, y, 0.10);
};
/** Sets a voxel model so that its lowest point is at `low`; `flip` turns it point down. */
function place(g: THREE.Object3D, v: Voxels, mat: THREE.Material, x: number, low: number, z: number, flip = false): void {
  const geo = v.geometry(VOXEL);
  if (flip) geo.rotateZ(Math.PI);
  geo.computeBoundingBox();
  add(g, geo, mat, x, low - geo.boundingBox!.min.y, z);
}

/** The carcass with both doors open. Inside: from y = .18 to 2.13. */
export function createOpenCabinet(m: CabinetMats): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) box(g, m.oak, 0.07, 2.06, D, s * (W / 2 - 0.035), 1.15, D / 2);
  box(g, m.darkWood, W - 0.10, 2.02, 0.04, 0, 1.15, 0.02);
  box(g, m.trim, W + 0.06, 0.14, D + 0.04, 0, 0.07, D / 2);
  box(g, m.oak, W - 0.12, 0.05, D - 0.04, 0, 0.155, D / 2);
  box(g, m.oak, W, 0.08, D, 0, 2.17, D / 2);
  box(g, m.trim, W + 0.12, 0.08, D + 0.08, 0, 2.25, D / 2);
  for (const s of [-1, 1]) {
    const door = new THREE.Group();
    door.position.set((s * W) / 2, 0, D);
    door.rotation.y = s * OPEN;
    g.add(door);
    box(door, m.oak, DOOR, 1.96, 0.04, (-s * DOOR) / 2, 1.15, 0);
    for (const y of [0.22, 2.08]) box(door, m.trim, DOOR, 0.09, 0.06, (-s * DOOR) / 2, y, 0);
    for (const x of [0.045, DOOR - 0.045]) box(door, m.trim, 0.09, 1.96, 0.06, -s * x, 1.15, 0);
    for (const y of [0.55, 1.75]) box(door, m.iron, DOOR * 0.62, 0.055, 0.07, -s * DOOR * 0.31, y, 0);
    add(door, new THREE.TorusGeometry(0.045, 0.011, 5, 10), m.iron, -s * (DOOR - 0.12), 1.15, 0.045);
  }
  return g;
}

/** One of every weapon. The designed ones arrive when their files have been read. */
export function createWeaponCabinet(m: CabinetMats): THREE.Group {
  const g = createOpenCabinet(m);
  g.name = 'weapon-cabinet';
  for (const y of [0.62, 1.86]) box(g, m.darkWood, W - 0.14, 0.08, 0.05, 0, y, 0.065);
  place(g, staffVoxels(), m.voxel, -0.16, 0.18, 0.16);
  place(g, swordVoxels(), m.voxel, 0.08, 0.74, 0.17, true);
  pegs(g, m.iron, 0.08, 1.49, 0.07);
  // The flail: haft, a chain down from its head, the spiked ball
  place(g, haftVoxels(), m.voxel, 0.28, 0.92, 0.17);
  pegs(g, m.iron, 0.28, 1.68, 0.045);
  const from = new THREE.Vector3(0.28, 1.80, 0.17), to = new THREE.Vector3(0.41, 1.48, 0.17), along = to.clone().sub(from);
  const links = 6, link = [linkVoxels().geometry(VOXEL), linkVoxels().geometry(VOXEL).rotateY(Math.PI / 2)];
  for (let i = 0; i < links; i++) {
    const at = from.clone().addScaledVector(along, (i + 0.5) / links);
    add(g, link[i & 1], m.voxel, at.x, at.y, at.z).rotation.z = Math.atan2(along.x, -along.y);
  }
  add(g, ballVoxels().geometry(VOXEL), m.voxel, 0.41, 1.37, 0.17);
  place(g, daggerVoxels(), m.voxel, 0.62, 0.24, 0.17, true);
  pegs(g, m.iron, 0.62, 0.66, 0.05);
  // The sling on its peg: two cords and the leather pouch
  const peg = new THREE.Vector3(0.40, 0.90, 0.13);
  box(g, m.iron, 0.03, 0.03, 0.12, peg.x, peg.y, 0.09);
  for (const s of [-1, 1]) rod(g, m.linen, peg, new THREE.Vector3(peg.x + s * 0.055, 0.45, 0.15), 0.009);
  add(g, new THREE.SphereGeometry(0.065, 10, 6), m.darkWood, peg.x, 0.44, 0.15).scale.set(1.2, 0.55, 0.7);
  rod(g, m.linen, peg, new THREE.Vector3(peg.x + 0.015, 0.30, 0.17), 0.007);
  // The halberd stands in an iron bracket, the axe hangs by its head
  pegs(g, m.iron, -0.48, 1.34, 0.065);
  pegs(g, m.iron, 0.68, 1.54, 0.045);
  const designed = (id: WeaponModelId, x: number, low: number) =>
    void loadWeaponModel(id).then((v) => { if (v) place(g, v, m.voxel, x, low, 0.17); });
  designed('halberd', -0.48, 0.19);
  designed('axe', 0.68, 1.12);
  return g;
}

/** Where the axe stands by the stove, in the stove station's own measures: head on the floor in front of the basket,
 * the haft resting on its rim. */
export const STANDING_AXE={x:1.52,z:.88} as const;
/** GOLDEN (docs/CELLA-FUNKCE.md): the cabinet's own axe put down, head on the floor and the haft leaning towards -z. */
export function createStandingAxe(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group(), lean = new THREE.Group();
  g.name = 'standing-axe';
  lean.rotation.x = -0.42;
  g.add(lean);
  void loadWeaponModel('axe').then((v) => { if (v) place(lean, v, mat, 0, 0, 0, true); });
  return g;
}

/** Three picks by their heads, and torches standing below them. */
export function createToolCabinet(m: CabinetMats): THREE.Group {
  const g = createOpenCabinet(m);
  g.name = 'tool-cabinet';
  const picks: [number, number, number, THREE.Material][] = [[-0.38, 1.68, 0.12, m.steel], [0.38, 1.68, 0.12, m.rust], [0, 1.33, 0.20, m.stone]];
  for (const [x, y, z, head] of picks) {
    const pick = createAbandonedPickaxe({ oakWood: m.haft, forgedIron: head, steelBlade: m.iron } as unknown as SharedPropMaterials, true);
    pick.rotation.x = Math.PI / 2;
    pick.scale.setScalar(0.68);
    pick.position.set(x, y, z);
    g.add(pick);
    pegs(g, m.iron, x, y + 0.19, 0.065);
  }
  const torch = torchVoxels().geometry(FINE);
  torch.computeBoundingBox();
  for (const x of [-0.52, -0.20, 0.20, 0.52]) add(g, torch, m.voxel, x, 0.19 - torch.boundingBox!.min.y, 0.21);
  box(g, m.darkWood, W - 0.14, 0.07, 0.05, 0, 0.55, 0.30);
  return g;
}
