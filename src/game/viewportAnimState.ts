import type { ImpactVisual, DiceVisual } from './combatPresentation';
import type { RealtimeStrikeStyle } from './engine';
import type { EnemyAiState } from './realtimeCombat';
import type { TorchView } from './freeLook';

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
  style: RealtimeStrikeStyle;
  charging: boolean;
  chargeRatio: number;
  swingPhase: 'idle' | 'swing' | 'recover';
  swingProgress: number; // 0..1
  swingStyle: RealtimeStrikeStyle;
  blockAnim: number; // 0..1
  parryFlash: number; // 0..1
  bobPhase: number;
  bobAmp: number;
  swayYaw: number;
  swayPitch: number;
  enemies: Map<string, RealtimeEnemyRenderSnapshot>;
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
  floatingText: { text: string; tone: 'hit' | 'crit' | 'combo' | 'miss' | 'heal' | 'fear'; life: number } | null;
  realtimeView?: RealtimeViewportVisual | null;
  torchView?: TorchView;
  /** Share of the view covered from below by a full-width panel; the torch at the edge stays above it. */
  coveredBelow?: number;
}
