import type {ImpactVisual,DiceVisual} from './combatPresentation';
export interface ViewportAnimState {
  impact?:ImpactVisual|null;
  dice?:DiceVisual|null;
  hitStop?:number;
  stepPulse: number;
  turnPulse: number;
  shake: number;
  hitFlash: number;
  weaponSwing: { kind: 'flail' | 'dagger' | 'staff' | 'guard'; life: number } | null;
  floatingText: { text: string; tone: 'hit' | 'crit' | 'combo' | 'miss' | 'heal' | 'fear'; life: number } | null;
}
