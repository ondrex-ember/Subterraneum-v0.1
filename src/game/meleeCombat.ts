/** Advanced 5-Mode Directional Melee Combat System & 6-DOF First-Person Weapon Kinematics.
 * Pure TypeScript module (zero DOM / Three.js runtime dependencies) so every combat rule,
 * directional stance resolver, combo chain, and animation pose can be deterministically unit-tested.
 *
 * 5 Distinct Medieval Melee Modes:
 *  1. `thrust`      — Střed / Výpad (Bodnutí): long reach, fast, narrow piercing stab down crosshair
 *  2. `overhead`    — Nahoru (Sek shora): heavy vertical cleave, highest damage, staggers & breaks guard
 *  3. `slash_left`  — Vlevo (Sek zleva): wide backhand left->right horizontal sweep (cleaves multiple foes)
 *  4. `slash_right` — Vpravo (Sek zprava): wide forehand right->left horizontal sweep (cleaves multiple foes)
 *  5. `underhand`   — Dolů (Spodní sek): fast rising diagonal uppercut, trips/unbalances & catches low foes
 */

import type { MeleeAttackMode, WeaponDef, WeaponId } from './types';

export const MELEE_MODES: readonly MeleeAttackMode[] = [
  'thrust',
  'overhead',
  'slash_left',
  'slash_right',
  'underhand',
];

export interface MeleeModeSpec {
  id: MeleeAttackMode;
  label: string;
  short: string;
  hint: string;
  /** Multiplier on weapon damage roll */
  damageMul: number;
  /** Multiplier on weapon reach (metres) */
  reachMul: number;
  /** Minimum dot-product with camera forward for hit registration (lower = wider arc) */
  arcMinDot: number;
  /** Maximum number of targets hit in a single swing */
  maxTargets: number;
  /** Multiplier on windup duration */
  windupMul: number;
  /** Multiplier on active strike duration */
  activeMul: number;
  /** Multiplier on recovery duration */
  recoveryMul: number;
  /** Multiplier on weapon knockback */
  knockbackMul: number;
  /** Whether this strike naturally unbalances/trips on hit */
  tripsTarget: boolean;
  /** Whether this strike interrupts enemy windups with heavy stagger */
  breaksGuard: boolean;
  /** Subtle directional camera punch on strike release [pitch, yaw, roll] in radians */
  cameraKick: readonly [number, number, number];
}

export const MELEE_MODE_SPECS: Readonly<Record<MeleeAttackMode, MeleeModeSpec>> = {
  thrust: {
    id: 'thrust',
    label: 'Výpad (bodnutí)',
    short: 'Výpad',
    hint: 'Nejdelší dosah · Přesné bodnutí do středu',
    damageMul: 1.05,
    reachMul: 1.2,
    arcMinDot: 0.78,
    maxTargets: 1,
    windupMul: 0.85,
    activeMul: 0.88,
    recoveryMul: 0.9,
    knockbackMul: 0.85,
    tripsTarget: false,
    breaksGuard: false,
    cameraKick: [0.012, 0, 0.012],
  },
  overhead: {
    id: 'overhead',
    label: 'Sek shora',
    short: 'Shora',
    hint: 'Drtivý svislý sek · Průraz a omráčení',
    damageMul: 1.32,
    reachMul: 1.04,
    arcMinDot: 0.62,
    maxTargets: 1,
    windupMul: 1.24,
    activeMul: 1.05,
    recoveryMul: 1.18,
    knockbackMul: 1.38,
    tripsTarget: false,
    breaksGuard: true,
    cameraKick: [-0.042, 0.008, -0.018],
  },
  slash_right: {
    id: 'slash_right',
    label: 'Sek zprava',
    short: 'Zprava',
    hint: 'Široký forhendový sek zprava doleva (zasáhne více cílů)',
    damageMul: 1.0,
    reachMul: 1.02,
    arcMinDot: 0.34,
    maxTargets: 3,
    windupMul: 0.98,
    activeMul: 1.02,
    recoveryMul: 0.98,
    knockbackMul: 1.05,
    tripsTarget: false,
    breaksGuard: false,
    cameraKick: [-0.01, 0.032, 0.028],
  },
  slash_left: {
    id: 'slash_left',
    label: 'Sek zleva',
    short: 'Zleva',
    hint: 'Široký bekhendový sek zleva doprava (zasáhne více cílů)',
    damageMul: 0.98,
    reachMul: 1.02,
    arcMinDot: 0.34,
    maxTargets: 3,
    windupMul: 1.02,
    activeMul: 1.02,
    recoveryMul: 0.98,
    knockbackMul: 1.02,
    tripsTarget: false,
    breaksGuard: false,
    cameraKick: [-0.01, -0.032, -0.028],
  },
  underhand: {
    id: 'underhand',
    label: 'Spodní sek',
    short: 'Zdola',
    hint: 'Rychlý zdvih zdola · Podráží nohy a nízké bestie',
    damageMul: 0.94,
    reachMul: 0.98,
    arcMinDot: 0.5,
    maxTargets: 2,
    windupMul: 0.88,
    activeMul: 0.95,
    recoveryMul: 0.92,
    knockbackMul: 1.15,
    tripsTarget: true,
    breaksGuard: false,
    cameraKick: [0.036, -0.012, 0.022],
  },
};

export interface MeleeTimings {
  windupSec: number;
  activeSec: number;
  recoverySec: number;
  totalSec: number;
}

/** Compute exact phase durations for a given weapon + directional mode + heavy charge (0..1). */
export function getMeleeTimings(def: WeaponDef, mode: MeleeAttackMode, charge = 0): MeleeTimings {
  const m = MELEE_MODE_SPECS[mode];
  const heavyScale = 1 + Math.max(0, Math.min(1, charge)) * 0.16;
  const windupSec = def.windupSec * m.windupMul * heavyScale;
  const activeSec = def.activeSec * m.activeMul;
  const recoverySec = def.recoverySec * m.recoveryMul * (1 + Math.max(0, Math.min(1, charge)) * 0.1);
  return {
    windupSec,
    activeSec,
    recoverySec,
    totalSec: windupSec + activeSec + recoverySec,
  };
}

/** Determine whether transitioning from `prev` to `next` forms a fluid HEMA combo chain. */
export function isFlowCombo(prev: MeleeAttackMode | null, next: MeleeAttackMode): boolean {
  if (!prev) return false;
  if (prev === 'slash_right' && (next === 'slash_left' || next === 'underhand' || next === 'thrust')) return true;
  if (prev === 'slash_left' && (next === 'slash_right' || next === 'overhead' || next === 'thrust')) return true;
  if (prev === 'overhead' && (next === 'underhand' || next === 'slash_left' || next === 'thrust')) return true;
  if (prev === 'underhand' && (next === 'overhead' || next === 'slash_right' || next === 'thrust')) return true;
  if (prev === 'thrust' && (next === 'slash_right' || next === 'slash_left' || next === 'overhead')) return true;
  return false;
}

/** Resolve a new directional melee stance from a mouse movement delta (Mount & Blade / KCD style).
 * Returns `null` if the motion is below deadzone so minor aim micro-adjustments keep current stance.
 */
export function resolveModeFromMouseDelta(
  dx: number,
  dy: number,
  deadzone = 12,
): Exclude<MeleeAttackMode, 'thrust'> | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < deadzone && ay < deadzone) return null;
  if (ax >= ay) {
    return dx > 0 ? 'slash_right' : 'slash_left';
  }
  return dy < 0 ? 'overhead' : 'underhand';
}

/** Resolve directional stance from WASD movement keys when player isn't actively flicking mouse. */
export function resolveModeFromMoveInput(
  forward: number,
  strafe: number,
  crouch: boolean,
): MeleeAttackMode | null {
  if (crouch) return 'underhand';
  if (strafe < 0) return 'slash_left';
  if (strafe > 0) return 'slash_right';
  if (forward > 0) return 'thrust';
  if (forward < 0) return 'overhead';
  return null;
}

/** Cycle through all 5 melee modes cleanly (e.g. via mouse wheel). */
export function cycleMeleeMode(current: MeleeAttackMode, step: 1 | -1): MeleeAttackMode {
  const idx = MELEE_MODES.indexOf(current);
  return MELEE_MODES[(idx + step + MELEE_MODES.length) % MELEE_MODES.length];
}

// --- 6-DOF FIRST-PERSON WEAPON KINEMATICS (GUARD POSES + BIOMECHANICAL STRIKE CURVES) ---

export interface WeaponPose6D {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  /** True when the weapon blade is moving fast enough to emit a steel slash trail */
  trailIntensity: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const easeOutQuint = (t: number) => {
  const c = 1 - clamp01(t);
  return 1 - c * c * c * c * c;
};
const easeInOutCubic = (t: number) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

function lerpPose(a: WeaponPose6D, b: WeaponPose6D, t: number, trail = 0): WeaponPose6D {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
    rx: lerp(a.rx, b.rx, t),
    ry: lerp(a.ry, b.ry, t),
    rz: lerp(a.rz, b.rz, t),
    trailIntensity: trail,
  };
}

/** Distinct 3D ready guard poses for each of the 5 modes — immediately readable & clear of the center crosshair!
 * Note: Three.js default Euler 'XYZ' applies Rz -> Ry -> Rx to the local +Y blade vector:
 *   x = -sin(rz)*cos(ry),  y = cos(rz)*cos(rx) - sin(rz)*sin(ry)*sin(rx),  z = cos(rz)*sin(rx) + sin(rz)*sin(ry)*cos(rx)
 */
export const GUARD_POSES: Readonly<Record<MeleeAttackMode, WeaponPose6D>> = {
  // Center horizontal point aimed straight forward down the crosshair (Pflug / Plow guard)
  thrust: { x: 0.24, y: -0.25, z: -0.52, rx: -1.24, ry: 0.16, rz: 0.12, trailIntensity: 0 },
  // Raised high above brow on right (Vom Tag / Roof guard) — blade poised high to cleave straight down
  overhead: { x: 0.24, y: 0.22, z: -0.46, rx: -0.34, ry: 0.14, rz: 0.62, trailIntensity: 0 },
  // Drawn to right flank with blade canted outward-right — unobstructed center, ready for right->left cleave
  slash_right: { x: 0.46, y: -0.25, z: -0.50, rx: -0.22, ry: 0.35, rz: -0.72, trailIntensity: 0 },
  // Tucked on left flank with blade canted outward-left — clear of crosshair, ready for left->right backhand
  slash_left: { x: -0.24, y: -0.30, z: -0.50, rx: -0.22, ry: -0.35, rz: 0.68, trailIntensity: 0 },
  // Dropped low with blade angled downward-forward (Alber / Fool guard) — ready to rip upward
  underhand: { x: 0.34, y: -0.40, z: -0.50, rx: -1.96, ry: 0.14, rz: -0.26, trailIntensity: 0 },
};

/** Peak windup coil pose for each mode (exaggerated anticipation + readable telegraph). */
const WINDUP_POSES: Readonly<Record<MeleeAttackMode, WeaponPose6D>> = {
  thrust: { x: 0.22, y: -0.24, z: -0.32, rx: -1.44, ry: 0.12, rz: 0.06, trailIntensity: 0 },
  overhead: { x: 0.24, y: 0.28, z: -0.40, rx: 0.18, ry: 0.06, rz: 0.24, trailIntensity: 0 },
  slash_right: { x: 0.62, y: -0.18, z: -0.42, rx: -0.12, ry: 0.55, rz: -1.16, trailIntensity: 0 },
  slash_left: { x: -0.44, y: -0.22, z: -0.42, rx: -0.12, ry: -0.55, rz: 1.16, trailIntensity: 0 },
  underhand: { x: 0.42, y: -0.52, z: -0.44, rx: -2.26, ry: 0.18, rz: -0.44, trailIntensity: 0 },
};

/** Mid-arc apex pose passing broadly across the center of vision (maximum blade speed). */
const APEX_POSES: Readonly<Record<MeleeAttackMode, WeaponPose6D>> = {
  thrust: { x: 0.08, y: -0.16, z: -0.98, rx: -1.48, ry: 0.06, rz: -0.14, trailIntensity: 1 },
  overhead: { x: 0.06, y: -0.06, z: -0.74, rx: -1.36, ry: 0.02, rz: 0.08, trailIntensity: 1 },
  slash_right: { x: 0.10, y: -0.14, z: -0.72, rx: -0.18, ry: -0.62, rz: 1.18, trailIntensity: 1 },
  slash_left: { x: -0.08, y: -0.14, z: -0.72, rx: -0.18, ry: 0.62, rz: -1.18, trailIntensity: 1 },
  underhand: { x: 0.04, y: -0.12, z: -0.74, rx: -0.82, ry: -0.18, rz: 0.38, trailIntensity: 1 },
};

/** Follow-through end pose after crossing the target line. */
const FOLLOW_POSES: Readonly<Record<MeleeAttackMode, WeaponPose6D>> = {
  thrust: { x: 0.10, y: -0.18, z: -0.86, rx: -1.42, ry: 0.08, rz: -0.22, trailIntensity: 0.25 },
  overhead: { x: -0.12, y: -0.44, z: -0.62, rx: -2.06, ry: 0.12, rz: -0.16, trailIntensity: 0.25 },
  slash_right: { x: -0.36, y: -0.28, z: -0.58, rx: -0.24, ry: -0.35, rz: 1.44, trailIntensity: 0.25 },
  slash_left: { x: 0.48, y: -0.28, z: -0.58, rx: -0.24, ry: 0.35, rz: -1.44, trailIntensity: 0.25 },
  underhand: { x: -0.18, y: 0.18, z: -0.64, rx: -0.16, ry: -0.24, rz: 0.62, trailIntensity: 0.25 },
};

/** Weapon-specific geometric offsets so Dagger, Sword, Axe, Flail, Staff, and Halberd each sit authentically. */
function applyWeaponClassTuning(pose: WeaponPose6D, weaponId: WeaponId): WeaponPose6D {
  if (weaponId === 'dagger') {
    return {
      ...pose,
      x: pose.x * 0.85,
      y: pose.y + 0.03,
      z: pose.z + 0.06,
    };
  }
  if (weaponId === 'iron_flail') {
    return {
      ...pose,
      y: pose.y + 0.08,
      z: pose.z - 0.03,
    };
  }
  if (weaponId === 'halberd') {
    return {
      ...pose,
      x: pose.x + 0.05,
      y: pose.y - 0.04,
      z: pose.z - 0.08,
      rx: pose.rx - 0.08,
    };
  }
  if (weaponId === 'axe') {
    return {
      ...pose,
      rx: pose.rx - 0.06,
    };
  }
  if (weaponId === 'pilgrim_staff') {
    return {
      ...pose,
      x: pose.x + 0.03,
      z: pose.z - 0.05,
    };
  }
  return pose;
}

export interface EvaluateMeleePoseInput {
  weaponId: WeaponId;
  mode: MeleeAttackMode;
  active: boolean;
  elapsed: number;
  timings: MeleeTimings;
  /** 0..1 when holding Left-Click to wind up a heavy attack */
  charge: number;
  /** 0..1 decaying recoil kick after hitting a body or stone wall */
  recoil: number;
  /** True while actively raising a weapon parry (without shield) */
  weaponParrying: boolean;
  time: number;
}

/** Evaluate exact 6-DOF first-person weapon pose for any phase: guard, charge, windup, strike arc, recoil, or recovery. */
export function evaluateMeleePose(input: EvaluateMeleePoseInput): WeaponPose6D {
  const { weaponId, mode, active, elapsed, timings, charge, recoil, weaponParrying, time } = input;
  const guard = GUARD_POSES[mode];
  const windup = WINDUP_POSES[mode];
  const apex = APEX_POSES[mode];
  const follow = FOLLOW_POSES[mode];

  let raw: WeaponPose6D;

  if (!active) {
    if (weaponParrying) {
      // Crisp diagonal high-guard blade parry directly across center-left to deflect incoming strikes
      raw = {
        x: 0.04,
        y: -0.16,
        z: -0.46,
        rx: -0.18,
        ry: 0.42,
        rz: 0.96,
        trailIntensity: 0,
      };
    } else if (charge > 0.01) {
      // Pulling back into a heavy-attack coil with subtle muscular tremor at full charge
      const c = smoothstep(charge);
      const tremor = charge > 0.55 ? Math.sin(time * 42) * 0.008 * charge : 0;
      raw = lerpPose(guard, windup, c * 1.05, 0);
      raw.x += tremor;
      raw.y += Math.cos(time * 37) * 0.006 * charge;
    } else {
      raw = { ...guard };
    }
  } else if (elapsed < timings.windupSec) {
    const p = smoothstep(elapsed / Math.max(0.01, timings.windupSec));
    raw = lerpPose(guard, windup, p, 0);
  } else if (elapsed < timings.windupSec + timings.activeSec) {
    const t = clamp01((elapsed - timings.windupSec) / Math.max(0.01, timings.activeSec));
    // Fast whip from windup -> apex (0..0.52) then decisive cut into follow-through (0.52..1.0)
    if (t < 0.52) {
      const k = easeOutQuint(t / 0.52);
      raw = lerpPose(windup, apex, k, Math.min(1, t * 2.4));
    } else {
      const k = smoothstep((t - 0.52) / 0.48);
      raw = lerpPose(apex, follow, k, Math.max(0.15, 1 - k * 0.85));
    }
  } else {
    const p = easeInOutCubic((elapsed - timings.windupSec - timings.activeSec) / Math.max(0.01, timings.recoverySec));
    raw = lerpPose(follow, guard, p, 0);
  }

  // Physical impact bounce-back recoil when striking armor, flesh, or stone walls
  if (recoil > 0.005) {
    const r = recoil * recoil;
    raw.z += r * 0.14;
    raw.rx += r * 0.24;
    raw.y += r * 0.04;
  }

  return applyWeaponClassTuning(raw, weaponId);
}
