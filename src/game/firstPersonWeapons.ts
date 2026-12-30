import * as THREE from 'three';
import { Arm, SCRIBE, SOLDIER } from './voxelHands';
import { FlailChain, type V3 } from './flailChain';
import { ballVoxels, createWeaponMaterial, daggerVoxels, haftVoxels, linkVoxels, shieldVoxels, staffVoxels, swordVoxels, VOXEL, type Voxels } from './voxelWeapons';
import { loadWeaponModel, WEAPON_HOLD, WEAPON_MODEL_IDS, type WeaponModelId } from './weaponModels';

const LINKS = 4, LINK = VOXEL * 3.1, TO_BALL = VOXEL * 7.6, BALL = VOXEL * 6.4;
const TIP = VOXEL * 9.6, FOOT = -VOXEL * 36;
const UP = new THREE.Vector3(0, 1, 0);
/** How much of the party's own steps and turns reaches the ball. The party crosses three metres in the blink of an eye;
 * taken whole, every step would throw the ball over the hand. What the arm does always counts in full. */
const STEPS = 0.16, TURNS = 0.22;

/** Everything the party holds in the first person. The flail's ball and links are placed by their own physics every frame. */
export class FirstPersonWeapons {
  readonly flail = new THREE.Group();
  readonly sword: THREE.Mesh;
  readonly dagger: THREE.Mesh;
  readonly staff: THREE.Mesh;
  readonly shield: THREE.Mesh;
  /** A designer's weapons, their origin in the main hand; empty until the file has arrived. */
  readonly designed = {} as Record<WeaponModelId, THREE.Mesh>;
  private disposed = false;
  /** Shared with the torch of the scribe. */
  readonly material = createWeaponMaterial();
  private readonly arms: Arm[];
  /** Height of the hand on each weapon, in metres. */
  readonly grip = { sword: -7.5 * VOXEL, dagger: -8 * VOXEL, flail: -20 * VOXEL, staff: -7 * VOXEL };
  private readonly chain = new FlailChain(LINKS, LINK, TO_BALL, BALL, VOXEL * 1.6);
  private readonly links: THREE.InstancedMesh;
  private readonly ball: THREE.Mesh;
  private shown = false;
  private readonly carried = new THREE.Vector3();
  private carriedYaw = 0;
  private readonly was = new THREE.Vector3();
  private wasYaw = 0;
  private readonly frame = new THREE.Matrix4();
  private readonly inverse = new THREE.Matrix4();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly roll = new THREE.Quaternion();
  private readonly place = new THREE.Matrix4();
  private readonly one = new THREE.Vector3(1, 1, 1);

  constructor(parent: THREE.Object3D) {
    const mesh = (v: Voxels) => new THREE.Mesh(v.geometry(VOXEL), this.material);
    this.sword = mesh(swordVoxels());
    this.dagger = mesh(daggerVoxels());
    this.staff = mesh(staffVoxels());
    this.shield = mesh(shieldVoxels());
    this.ball = mesh(ballVoxels());
    this.links = new THREE.InstancedMesh(linkVoxels().geometry(VOXEL), this.material, LINKS);
    // Links and ball move every frame and are always in view with their haft
    this.links.frustumCulled = false;
    this.links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flail.add(mesh(haftVoxels()), this.links, this.ball);
    parent.add(this.flail, this.sword, this.dagger, this.staff, this.shield);
    const at = (y: number, x = 0, z = 0) => new THREE.Vector3(x, y, z).multiplyScalar(VOXEL), elbow = new THREE.Vector3(0.86, -0.62, 0.34), parts = new Map<string, THREE.BufferGeometry>();
    this.arms = [
      new Arm(parent, this.sword, SOLDIER, this.material, 3, at(0).setY(this.grip.sword), elbow, false, parts),
      new Arm(parent, this.dagger, SOLDIER, this.material, 3, at(0).setY(this.grip.dagger), elbow, false, parts),
      new Arm(parent, this.flail, SOLDIER, this.material, 4, at(0).setY(this.grip.flail), elbow, false, parts),
      new Arm(parent, this.staff, SCRIBE, this.material, 3.6, at(0).setY(this.grip.staff), elbow, false, parts),
      new Arm(parent, this.shield, SOLDIER, this.material, 2.4, at(4.5, 6.5, 5), new THREE.Vector3(-0.5, -0.5, 0.42), true, parts),
    ];
    for (const id of WEAPON_MODEL_IDS) {
      const piece = this.designed[id] = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      piece.name = 'weapon-' + id;
      parent.add(piece);
      this.arms.push(new Arm(parent, piece, SOLDIER, this.material, 3, at(0), elbow, false, parts));
      const second = WEAPON_HOLD[id].secondHand;
      if (second !== null) this.arms.push(new Arm(parent, piece, SOLDIER, this.material, 3, at(second), new THREE.Vector3(-0.55, -0.62, 0.42), true, parts));
      void loadWeaponModel(id).then((v) => {
        if (!v || this.disposed) return;
        piece.geometry.dispose();
        piece.geometry = v.geometry(VOXEL);
      });
    }
    this.hide();
  }
  hide(): void {
    for (const o of [this.flail, this.sword, this.dagger, this.staff, this.shield, ...Object.values(this.designed)]) o.visible = false;
    for (const a of this.arms) a.forearm.visible = false;
  }
  /** How much light the dark sides get from the room, 0 to 1. */
  setAmbient(light: number): void {
    this.material.emissiveIntensity = 0.06 + 0.24 * Math.max(0, Math.min(1, light));
  }
  /** After the weapon has been placed for this frame. `struck` is true in the frame of a hit; `eye` and `yaw` are the party's place and heading. */
  swing(dt: number, struck: boolean, eye: THREE.Vector3, yaw: number): void {
    for (const a of this.arms) a.follow();
    if (!this.flail.visible) {
      this.shown = false;
      return;
    }
    if (!this.shown) {
      this.chain.reset();
      this.was.copy(eye);
      this.wasYaw = yaw;
    }
    this.shown = true;
    if (struck) this.chain.strike();
    this.a.copy(eye).sub(this.was);
    if (this.a.length() < 1.6) this.carried.addScaledVector(this.a, STEPS);
    const turned = yaw - this.wasYaw;
    this.carriedYaw += Math.atan2(Math.sin(turned), Math.cos(turned)) * TURNS;
    this.was.copy(eye);
    this.wasYaw = yaw;
    // The hand as the party holds it, set into the quieter frame the ball lives in
    this.flail.updateWorldMatrix(true, false);
    this.place.makeRotationY(yaw).setPosition(eye).invert();
    this.frame.makeRotationY(this.carriedYaw).setPosition(this.carried).multiply(this.place).multiply(this.flail.matrixWorld);
    const tip = this.a.set(0, TIP, 0).applyMatrix4(this.frame), foot = this.b.set(0, FOOT, 0).applyMatrix4(this.frame);
    this.chain.step(tip.toArray() as V3, foot.toArray() as V3, dt);
    this.inverse.copy(this.frame).invert();
    const at = this.chain.points;
    for (let i = 0; i < LINKS; i++) {
      this.a.fromArray(at[i]).applyMatrix4(this.inverse);
      this.b.fromArray(at[i + 1]).applyMatrix4(this.inverse);
      this.along();
      this.turn.multiply(this.roll.setFromAxisAngle(UP, (i % 2) * Math.PI * 0.5 + 0.5));
      this.links.setMatrixAt(i, this.place.compose(this.a.add(this.b).multiplyScalar(0.5), this.turn, this.one));
    }
    this.links.instanceMatrix.needsUpdate = true;
    this.a.fromArray(at[LINKS]).applyMatrix4(this.inverse);
    this.b.fromArray(at[LINKS + 1]).applyMatrix4(this.inverse);
    this.along();
    this.ball.position.copy(this.b);
    this.ball.quaternion.copy(this.turn).multiply(this.roll.setFromAxisAngle(UP, this.chain.twist));
  }
  /** The turn that puts Y on the line from b up to a. */
  private readonly line = new THREE.Vector3();
  private along(): void {
    this.turn.setFromUnitVectors(UP, this.line.copy(this.a).sub(this.b).normalize());
  }
  dispose(): void {
    this.disposed = true;
    for (const a of this.arms) a.dispose();
    for (const root of [this.flail, this.sword, this.dagger, this.staff, this.shield, ...Object.values(this.designed)]) root.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    this.links.dispose();
    this.material.dispose();
  }
}
