import type {ImpactVisual,DiceVisual} from './combatPresentation';
export interface ViewportAnimState {
  breach?:{kind:'collapse'|'impact';life:number}|null;
  impact?:ImpactVisual|null;
  dice?:DiceVisual|null;
  hitStop?:number;
  actorAttack?:{enemyId:string;logId:number;delay:number};
  stepPulse: number;
  turnPulse: number;
  shake: number;
  hitFlash: number;
  weaponSwing: { kind: 'flail' | 'dagger' | 'staff' | 'guard' | 'sling'; life: number } | null;
  projectile?:{floor:number;fromX:number;fromY:number;toX:number;toY:number;life:number}|null;
  floatingText: { text: string; tone: 'hit' | 'crit' | 'combo' | 'miss' | 'heal' | 'fear'; life: number } | null;
}
