export interface ViewportAnimState {
  stepPulse: number;
  turnPulse: number;
  shake: number;
  hitFlash: number;
  weaponSwing: { kind: 'flail' | 'dagger' | 'staff' | 'guard'; life: number } | null;
  floatingText: { text: string; tone: 'hit' | 'crit' | 'combo' | 'miss' | 'heal' | 'fear'; life: number } | null;
}
