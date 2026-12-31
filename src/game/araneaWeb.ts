/** GOLDEN: the broodmother's web (docs/ARANEA.md, docs/PRAVIDLA-DND.md). It binds and does no harm.
 * The bound one stands and tries to tear free once a turn; freed by his own strength he hits back. */
import {attackHits,webEscape} from './dndRules';
import {isCellaFriend} from './cellaSpider';
import {isCaged} from './enemyCrates';
import {hasTileLineOfSight,type RealtimeCombatRuntime} from './realtimeCombat';
import {spiderEnemy} from './spiderNest';
import type {DungeonEnemy,GameState} from './types';
import type {RollFn} from './engine';

export const WEB={seconds:20,turns:3,dc:12,range:3,cone:Math.PI/5,
 /** Tiles within which a freed foe can reach the mother. */ reply:2.2} as const;
export const WEB_TURN=WEB.seconds/WEB.turns;
export interface Web{left:number;turns:number}

/** The great ones tear at it with advantage. */
export const isBoss=(e:DungeonEnemy)=>!!e.guardian||!!e.guardsObjective||e.sprite==='stone_giant'||e.sprite==='fire_guardian'||e.sprite==='spider_mother';

type Pose={x:number;y:number;yaw:number};
export function webTarget(s:GameState,rt:RealtimeCombatRuntime,p:Pose,walk:(x:number,y:number)=>boolean,self?:string):DungeonEnemy|null{
 let best:DungeonEnemy|null=null,dist:number=WEB.range;
 for(const e of s.enemies){
  if(e.id===self||e.floor!==s.floor||e.defeated||e.hp<=0||isCellaFriend(e)||isCaged(s,e)||rt.webbed?.has(e.id))continue;
  const a=rt.enemies.get(e.id);if(!a)continue;
  const dx=a.wx-p.x,dy=a.wz-p.y,d=Math.hypot(dx,dy);
  if(d>dist||d<.01||(dx*Math.cos(p.yaw)+dy*Math.sin(p.yaw))/d<Math.cos(WEB.cone)||!hasTileLineOfSight(p.x,p.y,a.wx,a.wz,walk))continue;
  best=e;dist=d;
 }
 return best;
}
export function bind(rt:RealtimeCombatRuntime,id:string):void{
 (rt.webbed??=new Map()).set(id,{left:WEB.seconds,turns:0});
 const a=rt.enemies.get(id);
 if(a){a.aiState='idle';a.windupProgress=a.lungeAmount=0;a.vx=a.vz=0;}
}
export interface WebEvent{enemy:DungeonEnemy;kind:'held'|'freed'|'expired';roll?:string}
/** Time passes for every web; the last turn is the web giving way on its own. */
export function stepWebs(rt:RealtimeCombatRuntime,s:GameState,dt:number,roll:RollFn):WebEvent[]{
 const events:WebEvent[]=[];
 for(const [id,w] of rt.webbed??[]){
  const e=s.enemies.find(e=>e.id===id&&e.floor===s.floor&&!e.defeated&&e.hp>0);
  if(!e){rt.webbed!.delete(id);continue;}
  w.left-=dt;
  if(w.left<=0){rt.webbed!.delete(id);events.push({enemy:e,kind:'expired'});continue;}
  if(Math.floor((WEB.seconds-w.left)/WEB_TURN)<=w.turns)continue;
  w.turns++;
  const save=webEscape(e,WEB.dc,isBoss(e),roll);
  if(save.ok)rt.webbed!.delete(id);
  events.push({enemy:e,kind:save.ok?'freed':'held',roll:save.badge});
 }
 return events;
}
/** A foe that has torn free hits back at the mother, if she is still within reach. Returns her hurt. */
export function webReply(foe:DungeonEnemy,roll:RollFn):{damage:number;badge:string}{
 const mother=spiderEnemy('spider_mother','',1,0,0),d20=roll(20),total=d20+foe.atkBonus;
 const [lo,hi]=foe.intents[0]?.damageRange??[1,3];
 return {damage:attackHits(d20,total,mother.ac)?lo+roll(hi-lo+1)-1:0,badge:`k20 ${d20}+${foe.atkBonus} proti OČ ${mother.ac}`};
}
