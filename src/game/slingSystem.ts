import type {GameState,DungeonEnemy} from './types';
import {bagCount} from './inventory';
import {caveFireEnabled,effectiveLight} from './caveFire';
import {enemySight,visibleEnemyIds} from './enemyRoaming';
import {VECTORS} from './world/coords';
export const SLING_RANGE=4;
export const SLING_MIN_RANGE=2;
export type SlingTarget={enemy:DungeonEnemy;distance:number};
export function slingTarget(s:GameState):SlingTarget|undefined{
 if(!caveFireEnabled(s)||effectiveLight(s)<=0)return;
 const [dx,dy]=VECTORS[s.dir],visible=visibleEnemyIds(s);
 for(let d=1;d<=SLING_RANGE;d++){
  const p={x:s.x+dx*d,y:s.y+dy*d};
  if(!enemySight(s,s,p))break;
  const enemy=s.enemies.find(e=>e.floor===3&&!e.defeated&&e.hp>0&&e.x===p.x&&e.y===p.y);
  if(enemy)return d>=SLING_MIN_RANGE&&visible.has(enemy.id)?{enemy,distance:d}:undefined;
 }
}
export function slingBlocker(s:GameState):string|null{
 if(!caveFireEnabled(s)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription)return 'Prak je určen pro střelbu před kontaktním bojem';
 if(s.party.havel.hp<=0)return 'Havel není schopen střílet';
 if(bagCount(s,'sling')<1)return 'Nejdřív vyrob prak z kůže a klacku';
 if(bagCount(s,'cave_stone')<1)return 'Chybí kámen';
 if(effectiveLight(s)<=0)return 'Ve tmě nevidíš cíl';
 if(!slingTarget(s))return 'Nepřítel musí být viditelný 2–4 pole přímo vpředu';
 return null;
}
