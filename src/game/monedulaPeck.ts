import {appendLog,cloneState,grantEnemyResolutionRewards} from './engine';
import {isCellaFriend} from './cellaSpider';
import {isCaged} from './enemyCrates';
import {provokeWinged,provokeStoneGiant,provokeSpiderBrood,rememberRangedWound} from './enemyRoaming';
import type {GameState} from './types';
/** The viewport supplies the aim/reach-validated target. No inventory or carry mutation. */
export function monedulaPeck(s:GameState,hostId:string,targetId:string,roll:()=>number=()=>Math.random()):GameState{
 if(s.mode!=='playing'||s.activeEnemyId||!s.enemies.some(e=>e.id===hostId&&e.sprite==='jackdaw'&&e.floor===s.floor&&!e.defeated&&e.hp>0))return s;
 const target=s.enemies.find(e=>e.id===targetId&&e.floor===s.floor&&!e.defeated&&e.hp>0&&!isCellaFriend(e)&&!isCaged(s,e));
 if(!target)return s;
 const next=cloneState(s),e=next.enemies.find(e=>e.id===targetId)!;
 provokeWinged(next,e);provokeStoneGiant(next,e);provokeSpiderBrood(next,e);
 const damage=2+Math.min(2,Math.max(0,Math.floor(roll()*3)));
 e.hp=Math.max(0,e.hp-damage);appendLog(next,'combo','Kavka klovla: '+e.name+' (−'+damage+' HP).');
 if(e.hp===0)grantEnemyResolutionRewards(next,e,'killed');else rememberRangedWound(next,e);
 return next;
}
