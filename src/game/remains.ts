/** What stays behind a killed enemy: a body, ectoplasm or ash. The static floors keep
 * their dead in `enemies`; defeated cave enemies are dropped from saves, so those are
 * noted in the world. A picture only: nothing here blocks a tile or gives anything. */
import {isSpider} from './spiderNest';
import {hash32} from './world/coords';
import type {CaveRemains,DungeonEnemy,GameState,LocationId} from './types';

export const REMAINS_LIMIT=60;
export type Remains=CaveRemains&{floor:LocationId;yaw:number};
const SPRITES:readonly string[]=['smuggler','wolf','wraith','fire_guardian','giant_rat','giant_snake','giant_toad','stone_giant','giant_fly'];

/** Called when `enemy` is killed. It falls facing the party. */
export function leaveRemains(state:GameState,enemy:DungeonEnemy){
 const yaw=Math.round(Math.atan2(state.x-enemy.x,state.y-enemy.y)*100)/100;
 enemy.fallYaw=yaw;
 // Cave spiders belong to their nest, which forgets them.
 if(enemy.floor!==3||isSpider(enemy.sprite))return;
 const rest=(Array.isArray(state.world.remains)?state.world.remains:[]).filter(r=>r.id!==enemy.id);
 rest.push({id:enemy.id,sprite:enemy.sprite,x:enemy.x,y:enemy.y,yaw,...(enemy.look&&{look:enemy.look})});
 state.world.remains=rest.slice(-REMAINS_LIMIT);
}
/** For the dead of an older game, which did not record how they fell. */
const restingYaw=(id:string)=>[...id].reduce((h,c)=>hash32(h,c.charCodeAt(0)),7)%628/100-3.14;
const sound=(r:CaveRemains)=>!!r&&typeof r.id==='string'&&Number.isInteger(r.x)&&Number.isInteger(r.y)&&SPRITES.includes(r.sprite);

/** What lies on the party's floor. Those who yielded or fled left no body. */
export function remainsHere(state:GameState):Remains[]{
 const out=new Map<string,Remains>();
 if(state.floor===3&&Array.isArray(state.world.remains))for(const r of state.world.remains)
  if(sound(r))out.set(r.id,{...r,floor:3,yaw:Number.isFinite(r.yaw)?r.yaw!:restingYaw(r.id)});
 for(const e of state.enemies){
  if(e.floor!==state.floor)continue;
  if(!e.defeated||e.spared||e.fled){out.delete(e.id);continue;}
  out.set(e.id,{id:e.id,sprite:e.sprite,floor:e.floor,x:e.x,y:e.y,yaw:e.fallYaw??restingYaw(e.id),...(e.look&&{look:e.look})});
 }
 return [...out.values()];
}
