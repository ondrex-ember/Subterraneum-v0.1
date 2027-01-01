import {itemDef} from './itemCatalog';
import {MELEE_MODE_SPECS} from './meleeCombat';
import type {GameState, MeleeAttackMode, WeaponDef, WeaponId} from './types';

/** Old public resolver calls retain their historical rules, but the live input uses only the five new modes. */
export type LegacyStrikeStyle = 'slash' | 'bash';
export const directionMode = (mode: MeleeAttackMode | LegacyStrikeStyle): MeleeAttackMode =>
  mode === 'slash' ? 'slash_right' : mode === 'bash' ? 'overhead' : mode;

// Original Subterraneum uses three-metre tiles and room-scale enemies. The donor
// weapon table was not in the supplied archive; use reach/timing profiles tuned
// to the existing engagement distances, and retain the actual item-catalog dice.
const profiles: Record<WeaponId, readonly [number, number, number, number, number]> = {
  dagger: [1.12, .13, .20, .22, 1.2],
  iron_flail: [1.43, .23, .24, .26, 2.4],
  silvered_sword: [1.42, .18, .24, .26, 1.8],
  axe: [1.30, .22, .25, .30, 2.3],
  halberd: [1.72, .24, .28, .34, 2.4],
  pilgrim_staff: [1.55, .18, .24, .26, 1.6],
  sling: [0, .18, .20, .22, 0],
};
export function meleeWeaponId(state: GameState): WeaponId {
  const id = state.party.havel.gear.weapon;
  return id && Object.hasOwn(profiles, id) && id !== 'sling' ? id as WeaponId : 'dagger';
}
export function meleeWeapon(state: GameState): WeaponDef {
  const id = meleeWeaponId(state), equipped = state.party.havel.gear.weapon;
  const item = itemDef(id);
  const [reach, windupSec, activeSec, recoverySec, knockback] = profiles[id];
  const damage = equipped ? itemDef(equipped).damage : undefined;
  return {id, name:item.name.cs, role:'melee', damageDie:damage?.die??2, damageBonus:damage?.bonus??0,
    damageType:damage?.type??'steel', reach:(equipped?reach:1.04)*3, windupSec, activeSec, recoverySec, knockback,
    twoHanded:item.twoHanded, tripsEnemy:id==='pilgrim_staff', key:''};
}
export function meleeReachTiles(state: GameState, mode: MeleeAttackMode): number {
  return (meleeWeapon(state).reach * MELEE_MODE_SPECS[mode].reachMul + .45) / 3;
}
export function hasMeleeShield(state: GameState): boolean {
  const h=state.party.havel, off=h.gear.offhand;
  return h.hp>0 && !!off && !!itemDef(off).guard;
}
export function canWeaponParry(state: GameState): boolean {
  const h=state.party.havel, id=h.gear.weapon;
  return h.hp>0 && !!id && itemDef(id).category==='weapon' && id!=='sling';
}
