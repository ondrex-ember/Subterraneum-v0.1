import type { ImpactVisual, DiceVisual } from './combatPresentation';
import type { MeleeAttackMode, MeleeImpactEvent, WeaponId } from './types';
import type { MeleeTimings } from './meleeCombat';
import type { EnemyAiState } from './realtimeCombat';
import type { TorchView } from './freeLook';
import type { CatPose } from './catPowers';
import type { StoneInAir } from './stoneView';

export interface RealtimeEnemyRenderSnapshot {
  wx: number;
  wz: number;
  windupProgress: number;
  lungeAmount: number;
  hitRecoil: number;
  aiState: EnemyAiState;
}

export interface RealtimeViewportVisual {
  active: boolean;
  /** Somebody is after the party, as `activeEnemyId` is in the turn-based mode. */
  combat: boolean;
  style: MeleeAttackMode;
  charging: boolean;
  chargeRatio: number;
  swingPhase: 'idle' | 'windup' | 'swing' | 'recover';
  swingProgress: number; // 0..1
  swingStyle: MeleeAttackMode;
  swingWeaponId: WeaponId;
  swingElapsed: number;
  swingTimings: MeleeTimings;
  recoil: number;
  strikeSerial: number;
  meleeKick: [number,number,number];
  meleeImpacts: readonly MeleeImpactEvent[];
  blocking: boolean;
  blockAnim: number; // 0..1
  parryFlash: number; // 0..1
  bobPhase: number;
  bobAmp: number;
  swayYaw: number;
  swayPitch: number;
  enemies: Map<string, RealtimeEnemyRenderSnapshot>;
  /** Felis while she uses one of her powers; null leaves her to her own walk. */
  cat: CatPose | null;
  /** The scribe is looking through her eyes; here his body stands (tiles). */
  soul: { x: number; y: number; yaw: number; kind?:'cat'|'fly'; targetId?:string; spider?:boolean; spell?:import('./musca').HostSpell; focus?:boolean; echoAt?:number; form?:'young'|'mother' } | null;
}

export interface ViewportAnimState {
  breach?: { kind: 'collapse' | 'impact'; life: number } | null;
  impact?: ImpactVisual | null;
  dice?: DiceVisual | null;
  hitStop?: number;
  actorAttack?: { enemyId: string; logId: number; delay: number };
  stepPulse: number;
  turnPulse: number;
  shake: number;
  hitFlash: number;
  weaponSwing: { kind: 'flail' | 'dagger' | 'staff' | 'guard' | 'sling'; life: number } | null;
  projectile?: { floor: number; fromX: number; fromY: number; toX: number; toY: number; life: number } | null;
  /** A stone thrown by hand, while it flies. */
  stone?: StoneInAir | null;
  floatingText: { text: string; tone: 'hit' | 'crit' | 'combo' | 'miss' | 'heal' | 'fear'; life: number } | null;
  realtimeView?: RealtimeViewportVisual | null;
  /** The scribe is in the air over the pit: nothing can be asked of his hands. */
  falling?: boolean;
  torchView?: TorchView;
  /** The eyes of one who sits: where the seat is (metres), and how far (0-1) they have got there. */
  seat?: { x: number; z: number; eye: number; k: number } | null;
  /** The director's shot: where the borrowed eyes are, how far (0-1) the view has gone over to them, and whose they
   * are, so that he is not drawn before his own eyes. */
  director?: { position: import('three').Vector3; quaternion: import('three').Quaternion; k: number; enemyId: string } | null;
  /** Friendly flies out and about (flyPet.ts): where each model goes instead of its square, and whether it is on the wing. */
  webbed?: ReadonlyMap<string, unknown>;
  wingedPets?:ReadonlyMap<string,import("./wingedPet").WingedPet>;
  flyPets?: ReadonlyMap<string, { position: import('three').Vector3; quaternion: import('three').Quaternion; airborne: boolean }>;
  /** The weapon and the shield are put away and the hand is free. */
  weaponsAway?: boolean;
  /** Share of the view covered from below by a full-width panel; the torch at the edge stays above it. */
  coveredBelow?: number;
  /** Share of the view behind the panel of the real-time fight, however wide it is; the hand on the weapon stays above it. */
  panelBelow?: number;
  /** The thing a jackdaw holds in its beak (game/beakThings.ts). */
  beakCarry?: string;
}
