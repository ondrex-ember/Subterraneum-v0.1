import {createEnemyPreset} from './enemyCatalog';
import {MONASTERY_FLOOR} from './monasteryData';
import {cellaHas} from './cellaFeatures';
import {WINGED,type WingedSpell} from './winged';
import {WINGED_ROUTES} from './wingedRoutes';
import type {GameState} from './types';
export const WINGED_HOMES={
 vespertilio:{id:'cella_friendly_bat',x:31,y:2},
 monedula:{id:'cella_friendly_jackdaw',x:33,y:4},
} as const;
/** Puts the friendly bats and jackdaws in their places (wingedRoutes.ts). Safe to call again: it only adds the
 * missing ones. The one in the Cella stays away while the Cella lacks it. */
export function installCellaWinged(s:Pick<GameState,'floors'|'enemies'>,only?:WingedSpell):boolean{
 if(!s.enemies.some(e=>['wraith_censer','smuggler_vit','bestiary_giant_rat'].includes(e.id)))return false;
 const house=s.floors[MONASTERY_FLOOR];
 if(!house?.rooms?.some(r=>r.id==='cella'))return false;
 let added=false;
 for(const r of WINGED_ROUTES){
  if(only&&only!==r.spell||r.cella&&!cellaHas(house,r.spell)||s.enemies.some(e=>e.id===r.id))continue;
  const t=s.floors[r.floor]?.tiles[r.y]?.[r.x];
  if(t?.kind!=='floor'||t.facility||t.wallFacility||s.enemies.some(e=>!e.defeated&&e.floor===r.floor&&e.x===r.x&&e.y===r.y))continue;
  s.enemies.push({...createEnemyPreset(WINGED[r.spell].friend,r.floor,r.x,r.y,'cella'),id:r.id,training:true,xpReward:0,loot:[]});added=true;
 }
 return added;
}
