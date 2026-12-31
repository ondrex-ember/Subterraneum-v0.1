import {isCellaFriend} from './cellaSpider';
import type {GameState,DungeonEnemy} from './types';
import {bagCount} from './inventory';
import {caveFireEnabled,effectiveLight} from './caveFire';
import {enemySight,visibleEnemyIds,gridDistance} from './enemyRoaming';
import {VECTORS} from './world/coords';
import {getLocationInfo} from './world/worldStore';
import {isCaged} from './enemyCrates';
import {STONE_RANGE} from './stoneOdds';
export const SLING_RANGE=4;
export const SLING_MIN_RANGE=2;
export type SlingTarget={enemy:DungeonEnemy;distance:number};
const living=(s:GameState)=>s.enemies.filter(e=>e.floor===s.floor&&!isCellaFriend(e)&&!e.defeated&&e.hp>0);
export function canPrepareSling(s:GameState):boolean{
 return caveFireEnabled(s)&&s.mode==='playing'&&!s.activeEnemyId&&!s.activeContainerId&&!s.activeInscription&&s.party.havel.hp>0&&bagCount(s,'sling')>0;
}
export function isSlingReady(s:GameState):boolean{return s.slingReady===true&&canPrepareSling(s);}
export function setSlingReady(s:GameState,ready:boolean):GameState{
 if(ready){return canPrepareSling(s)&&!s.slingReady?{...s,slingReady:true}:s;}
 if(!s.slingReady)return s;
 const next={...s};delete next.slingReady;return next;
}
/** Use the same ray as exploration vision; another live actor intercepts a shot. */
function clearShot(s:GameState,e:DungeonEnemy,actors:DungeonEnemy[]):boolean{
 if(!enemySight(s,s,e))return false;
 let x=s.x,y=s.y;
 const dx=e.x-x,dy=e.y-y,ax=Math.abs(dx),ay=Math.abs(dy),sx=Math.sign(dx),sy=Math.sign(dy);
 let tx=ax ? .5/ax : Infinity,ty=ay ? .5/ay : Infinity;
 while(x!==e.x||y!==e.y){
  if(Math.abs(tx-ty)<1e-8){x+=sx;y+=sy;tx+=1/ax;ty+=1/ay;}
  else if(tx<ty){x+=sx;tx+=1/ax;}else{y+=sy;ty+=1/ay;}
  if(actors.some(a=>a.id!==e.id&&a.x===x&&a.y===y))return false;
 }
 return true;
}
/** The best foe in the cone ahead, `near` to `far` squares off, with nothing in the way. */
function ahead(s:GameState,near:number,far:number):SlingTarget|undefined{
 const [dx,dy]=VECTORS[s.dir],visible=visibleEnemyIds(s),actors=living(s);
 return actors.map(enemy=>{
  const x=enemy.x-s.x,y=enemy.y-s.y,forward=x*dx+y*dy,side=Math.abs(x*dy-y*dx);
  return {enemy,distance:gridDistance(s,enemy),forward,side};
 }).filter(t=>t.distance>=near&&t.distance<=far&&t.forward>0&&t.side<=t.forward&&visible.has(t.enemy.id)&&clearShot(s,t.enemy,actors))
 .sort((a,b)=>a.side/a.forward-b.side/b.forward||a.distance-b.distance||a.enemy.id.localeCompare(b.enemy.id))[0];
}
export function slingTarget(s:GameState):SlingTarget|undefined{
 if(!caveFireEnabled(s)||effectiveLight(s)<=0)return;
 return ahead(s,SLING_MIN_RANGE,SLING_RANGE);
}
/** What a stone thrown by hand would go at: the same cone, from contact to three squares. It needs no sling and no
 * cave, only light enough to see under a roof. */
export function stoneTarget(s:GameState):SlingTarget|undefined{
 if(!getLocationInfo(s).isOutdoors&&effectiveLight(s)<=0)return;
 const found=ahead(s,1,STONE_RANGE);
 return found&&!isCaged(s,found.enemy)?found:undefined;
}
export function rangedOpponent(s:GameState):SlingTarget|undefined{
 if(!caveFireEnabled(s)||!s.rangedEnemyId||s.activeEnemyId||effectiveLight(s)<=0)return;
 const enemy=living(s).find(e=>e.id===s.rangedEnemyId);
 if(enemy&&gridDistance(s,enemy)>=2&&visibleEnemyIds(s).has(enemy.id))return {enemy,distance:gridDistance(s,enemy)};
}
export function slingBlocker(s:GameState):string|null{
 if(!caveFireEnabled(s)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription)return 'Prak je určen pro střelbu před kontaktním bojem';
 if(s.party.havel.hp<=0)return 'Havel není schopen střílet';
 if(bagCount(s,'sling')<1)return 'Nejdřív vyrob prak z kůže a klacku';
 if(bagCount(s,'cave_stone')<1)return 'Chybí kámen';
 if(effectiveLight(s)<=0)return 'Ve tmě nevidíš cíl';
 if(!slingTarget(s))return 'Otoč se k viditelnému nepříteli 2–4 pole před družinou.';
 return null;
}
