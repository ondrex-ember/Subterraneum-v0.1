/** Realistic 3D First-Person Melee Visuals:
 * 1. Dynamic camera-space swept steel motion-trail ribbon driven directly by the 3D weapon's hilt & tip.
 * 2. World-space pooled 3D impact sparks & hit bursts for flesh hits, crits, perfect parries, and stone wall clinks.
 * Zero per-frame heap allocations; clean deterministic disposal.
 */

import * as THREE from 'three';
import type { MeleeAttackMode, MeleeImpactEvent, WeaponId } from '../types';

const MAX_TRAIL_SAMPLES = 22;
const TRAIL_LIFETIME = 0.22;
const SPARK_POOL_SIZE = 56;
const SPARKS_PER_EVENT = 14;

interface TrailSample {
  hilt: THREE.Vector3;
  tip: THREE.Vector3;
  age: number;
  intensity: number;
}

const WEAPON_BLADE_SPAN: Readonly<Record<WeaponId, { hiltY: number; tipY: number; rgb: readonly [number, number, number] }>> = {
  silvered_sword: { hiltY: 0.08, tipY: 0.78, rgb: [0.88, 0.95, 1.0] },
  dagger: { hiltY: 0.04, tipY: 0.36, rgb: [0.95, 0.97, 1.0] },
  axe: { hiltY: 0.18, tipY: 0.56, rgb: [0.96, 0.89, 0.78] },
  halberd: { hiltY: 0.34, tipY: 0.94, rgb: [0.94, 0.9, 0.82] },
  iron_flail: { hiltY: 0.16, tipY: 0.62, rgb: [0.96, 0.78, 0.54] },
  pilgrim_staff: { hiltY: 0.12, tipY: 0.74, rgb: [0.86, 0.78, 0.62] },
  sling: { hiltY: 0.05, tipY: 0.25, rgb: [0.8, 0.75, 0.65] },
};

const _hiltTmp = new THREE.Vector3();
const _tipTmp = new THREE.Vector3();
const _midHilt = new THREE.Vector3();
const _midTip = new THREE.Vector3();
const _dirTmp = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export class MeleeSlashVisuals {
  private readonly trailMesh: THREE.Mesh;
  private readonly trailGeo: THREE.BufferGeometry;
  private readonly trailPosAttr: THREE.BufferAttribute;
  private readonly trailColAttr: THREE.BufferAttribute;
  private readonly trailMat: THREE.MeshBasicMaterial;
  private readonly samples: TrailSample[] = [];
  private activeSampleCount = 0;

  private readonly sparkGroup = new THREE.Group();
  private readonly sparkGeo = new THREE.BoxGeometry(0.022, 0.022, 0.072);
  private readonly sparkPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  private readonly flashRingGeo = new THREE.RingGeometry(0.06, 0.15, 20);
  private readonly flashRingPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    // Pre-allocate ring-buffer samples
    for (let i = 0; i < MAX_TRAIL_SAMPLES; i++) {
      this.samples.push({
        hilt: new THREE.Vector3(),
        tip: new THREE.Vector3(),
        age: 1,
        intensity: 0,
      });
    }

    // Dynamic camera-space blade glint ribbon
    const vertCount = MAX_TRAIL_SAMPLES * 2;
    this.trailPosAttr = new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3);
    this.trailPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailColAttr = new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3);
    this.trailColAttr.setUsage(THREE.DynamicDrawUsage);

    const indices: number[] = [];
    for (let i = 0; i < MAX_TRAIL_SAMPLES - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', this.trailPosAttr);
    this.trailGeo.setAttribute('color', this.trailColAttr);
    this.trailGeo.setIndex(indices);
    this.trailGeo.setDrawRange(0, 0);

    this.trailMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false,
    });

    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.trailMesh.name = 'melee-blade-trail';
    this.trailMesh.frustumCulled = false;
    this.trailMesh.renderOrder = 96;
    this.trailMesh.visible = false;
    camera.add(this.trailMesh);

    // Pre-allocated world-space impact sparks & clash flash rings
    this.sparkGroup.name = 'melee-impact-sparks';
    scene.add(this.sparkGroup);

    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd27d,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.visible = false;
      this.sparkGroup.add(mesh);
      this.sparkPool.push({ mesh, mat });
    }

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe4a0,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.flashRingGeo, mat);
      mesh.visible = false;
      this.sparkGroup.add(mesh);
      this.flashRingPool.push({ mesh, mat });
    }
  }

  private pushSample(hilt: THREE.Vector3, tip: THREE.Vector3, intensity: number): void {
    // Shift existing samples back by 1 (newest at index 0)
    const count = Math.min(this.activeSampleCount + 1, MAX_TRAIL_SAMPLES);
    for (let i = count - 1; i > 0; i--) {
      const dst = this.samples[i];
      const src = this.samples[i - 1];
      dst.hilt.copy(src.hilt);
      dst.tip.copy(src.tip);
      dst.age = src.age;
      dst.intensity = src.intensity;
    }
    this.samples[0].hilt.copy(hilt);
    this.samples[0].tip.copy(tip);
    this.samples[0].age = 0;
    this.samples[0].intensity = intensity;
    this.activeSampleCount = count;
  }

  clearTrail(): void {
    this.activeSampleCount = 0;
    this.trailMesh.visible = false;
    this.trailGeo.setDrawRange(0, 0);
  }

  update(
    dt: number,
    weaponObj: THREE.Object3D | null,
    weaponId: WeaponId,
    mode: MeleeAttackMode,
    trailIntensity: number,
    impacts: readonly MeleeImpactEvent[],
    camera: THREE.Camera,
  ): void {
    // 1. Age existing blade trail samples and trim expired tail
    for (let i = 0; i < this.activeSampleCount; i++) {
      this.samples[i].age += dt;
    }
    while (this.activeSampleCount > 0 && this.samples[this.activeSampleCount - 1].age >= TRAIL_LIFETIME) {
      this.activeSampleCount -= 1;
    }

    // 2. Sample live camera-space hilt & tip from the 3D weapon when swinging rapidly
    const span = WEAPON_BLADE_SPAN[weaponId];
    if (weaponObj && weaponObj.visible && trailIntensity > 0.08 && weaponId !== 'sling') {
      if (mode === 'thrust') {
        // For a straight thrust along the blade axis, widen slightly into a sharp piercing streak
        _hiltTmp
          .set(-0.024, span.tipY * 0.52, 0)
          .multiply(weaponObj.scale)
          .applyQuaternion(weaponObj.quaternion)
          .add(weaponObj.position);
        _tipTmp
          .set(0.024, span.tipY * 1.02, 0)
          .multiply(weaponObj.scale)
          .applyQuaternion(weaponObj.quaternion)
          .add(weaponObj.position);
      } else {
        _hiltTmp
          .set(0, span.hiltY, 0)
          .multiply(weaponObj.scale)
          .applyQuaternion(weaponObj.quaternion)
          .add(weaponObj.position);
        _tipTmp
          .set(0, span.tipY, 0)
          .multiply(weaponObj.scale)
          .applyQuaternion(weaponObj.quaternion)
          .add(weaponObj.position);
      }

      // Subdivide fast sweeps into smooth curved segments even at lower frame rates
      if (this.activeSampleCount > 0) {
        const jump = this.samples[0].tip.distanceTo(_tipTmp);
        if (jump > 0.08) {
          const steps = Math.min(3, Math.ceil(jump / 0.1));
          const prevHiltX = this.samples[0].hilt.x;
          const prevHiltY = this.samples[0].hilt.y;
          const prevHiltZ = this.samples[0].hilt.z;
          const prevTipX = this.samples[0].tip.x;
          const prevTipY = this.samples[0].tip.y;
          const prevTipZ = this.samples[0].tip.z;
          for (let s = 1; s < steps; s++) {
            const f = s / steps;
            _midHilt.set(
              prevHiltX + (_hiltTmp.x - prevHiltX) * f,
              prevHiltY + (_hiltTmp.y - prevHiltY) * f,
              prevHiltZ + (_hiltTmp.z - prevHiltZ) * f,
            );
            _midTip.set(
              prevTipX + (_tipTmp.x - prevTipX) * f,
              prevTipY + (_tipTmp.y - prevTipY) * f,
              prevTipZ + (_tipTmp.z - prevTipZ) * f,
            );
            this.pushSample(_midHilt, _midTip, trailIntensity * 0.94);
          }
        }
      }
      this.pushSample(_hiltTmp, _tipTmp, trailIntensity);
    }

    // 3. Rebuild ribbon geometry vertices & additive steel glint gradient
    if (this.activeSampleCount >= 2) {
      const posArr = this.trailPosAttr.array as Float32Array;
      const colArr = this.trailColAttr.array as Float32Array;
      const [cr, cg, cb] = span.rgb;

      for (let i = 0; i < this.activeSampleCount; i++) {
        const s = this.samples[i];
        const life = Math.max(0, 1 - s.age / TRAIL_LIFETIME);
        const fade = Math.pow(life, 1.45) * s.intensity;
        const vHilt = i * 6;
        const vTip = vHilt + 3;

        posArr[vHilt] = s.hilt.x;
        posArr[vHilt + 1] = s.hilt.y;
        posArr[vHilt + 2] = s.hilt.z;

        posArr[vTip] = s.tip.x;
        posArr[vTip + 1] = s.tip.y;
        posArr[vTip + 2] = s.tip.z;

        // Subtle steel inner edge -> luminous forged outer edge
        const hiltGlow = fade * 0.32;
        const tipGlow = fade * 1.0;
        colArr[vHilt] = cr * hiltGlow;
        colArr[vHilt + 1] = cg * hiltGlow;
        colArr[vHilt + 2] = cb * hiltGlow;

        colArr[vTip] = cr * tipGlow;
        colArr[vTip + 1] = cg * tipGlow;
        colArr[vTip + 2] = cb * tipGlow;
      }

      this.trailPosAttr.needsUpdate = true;
      this.trailColAttr.needsUpdate = true;
      this.trailGeo.setDrawRange(0, (this.activeSampleCount - 1) * 6);
      this.trailMesh.visible = true;
    } else {
      this.trailMesh.visible = false;
      this.trailGeo.setDrawRange(0, 0);
    }

    // 4. Update world-space pooled 3D impact sparks & clash flash rings
    let sparkIdx = 0;
    let ringIdx = 0;

    for (const ev of impacts) {
      const p = Math.min(1, Math.max(0, ev.age / Math.max(0.05, ev.duration)));
      const fade = 1 - p;

      // Expanding metallic clash ring for parries, crits, and stone wall sparks
      if ((ev.kind === 'parry' || ev.kind === 'crit' || ev.kind === 'wall') && ringIdx < this.flashRingPool.length) {
        const slot = this.flashRingPool[ringIdx++];
        slot.mesh.visible = true;
        slot.mesh.position.set(ev.x, ev.y, ev.z);
        slot.mesh.quaternion.copy(camera.quaternion);
        const s = ev.kind === 'parry' ? 0.8 + p * 3.2 : 0.6 + p * 2.2;
        slot.mesh.scale.setScalar(s);
        slot.mat.color.setHex(ev.kind === 'parry' ? 0xfff0b3 : ev.kind === 'wall' ? 0xffb357 : 0xffd16e);
        slot.mat.opacity = fade * fade * 0.88;
      }

      const count = ev.kind === 'parry' || ev.kind === 'crit' ? SPARKS_PER_EVENT : 10;
      for (let k = 0; k < count && sparkIdx < this.sparkPool.length; k++) {
        const slot = this.sparkPool[sparkIdx++];
        const seed = ev.id * 31 + k * 17;
        const theta = hash01(seed) * Math.PI * 2;
        const elev = (hash01(seed + 3) - 0.22) * Math.PI * 0.85;
        const speed = (ev.kind === 'parry' ? 3.8 : ev.kind === 'wall' ? 3.2 : 2.3) * (0.55 + hash01(seed + 7) * 0.9);

        const vx = Math.cos(theta) * Math.cos(elev) * speed;
        const vy = Math.sin(elev) * speed + 1.15;
        const vz = Math.sin(theta) * Math.cos(elev) * speed;

        const t = ev.age;
        const gx = ev.x + vx * t;
        const gy = Math.max(0.03, ev.y + vy * t - 4.4 * t * t);
        const gz = ev.z + vz * t;

        slot.mesh.visible = true;
        slot.mesh.position.set(gx, gy, gz);

        // Stretch spark along its instantaneous velocity vector
        _dirTmp.set(vx, vy - 8.8 * t, vz);
        if (_dirTmp.lengthSq() > 0.001) {
          _dirTmp.normalize();
          slot.mesh.quaternion.setFromUnitVectors(_upVec, _dirTmp);
        }
        const scaleLen = Math.max(0.15, fade * (ev.kind === 'flesh' ? 0.85 : 1.35));
        slot.mesh.scale.set(fade * 0.85, scaleLen, fade * 0.85);

        if (ev.kind === 'parry') {
          slot.mat.color.setHex(k % 2 === 0 ? 0xfff4c2 : 0xffc65c);
          slot.mat.blending = THREE.AdditiveBlending;
          slot.mat.opacity = fade * 0.96;
        } else if (ev.kind === 'wall') {
          slot.mat.color.setHex(k % 3 === 0 ? 0xffe4a0 : 0xff9b3d);
          slot.mat.blending = THREE.AdditiveBlending;
          slot.mat.opacity = fade * 0.92;
        } else if (ev.kind === 'crit') {
          slot.mat.color.setHex(k % 2 === 0 ? 0xffd269 : 0xe03d2e);
          slot.mat.blending = THREE.AdditiveBlending;
          slot.mat.opacity = fade * 0.94;
        } else {
          // Flesh hit: crimson droplets with subtle steel spark accent
          slot.mat.color.setHex(k < 3 ? 0xf5d4a8 : 0xc42820);
          slot.mat.blending = k < 3 ? THREE.AdditiveBlending : THREE.NormalBlending;
          slot.mat.opacity = fade * 0.88;
        }
      }
    }

    for (; sparkIdx < this.sparkPool.length; sparkIdx++) {
      this.sparkPool[sparkIdx].mesh.visible = false;
    }
    for (; ringIdx < this.flashRingPool.length; ringIdx++) {
      this.flashRingPool[ringIdx].mesh.visible = false;
    }
  }

  dispose(): void {
    this.trailMesh.removeFromParent();
    this.trailGeo.dispose();
    this.trailMat.dispose();
    this.sparkGroup.removeFromParent();
    this.sparkGeo.dispose();
    this.flashRingGeo.dispose();
    for (const s of this.sparkPool) s.mat.dispose();
    for (const r of this.flashRingPool) r.mat.dispose();
  }
}
