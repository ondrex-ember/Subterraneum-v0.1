/** What a spider feels through the stone: where something near is moving (docs/ARANEA.md). */
import {TILE_METERS} from './world/coords';
import type {FlyPet} from './flyPet';
import type {RealtimeCombatRuntime} from './realtimeCombat';
import type {GameState} from './types';
import type {SpiderForm} from './araneaVision';

/** Tiles from which a tremor is felt. */
export const TREMOR_REACH:Readonly<Record<SpiderForm,number>>={young:3.5,mother:6};
export interface Tremor{
 /** Radians from straight ahead, positive to the right. */ angle:number;
 /** 1 right here, towards 0 at the edge of reach. */ near:number;
}
export function tremorsAround(s:GameState,rt:RealtimeCombatRuntime,pets:ReadonlyMap<string,FlyPet>,self:string|undefined,
 p:{x:number;y:number;yaw:number},form:SpiderForm):Tremor[]{
 const reach=TREMOR_REACH[form],here=new Set(s.enemies.filter(e=>e.floor===s.floor&&!e.defeated).map(e=>e.id));
 const moving:{x:number;y:number}[]=[];
 for(const a of rt.enemies.values())if(a.id!==self&&here.has(a.id)&&['chase','orbit','strike','fleeing'].includes(a.aiState))moving.push({x:a.wx,y:a.wz});
 // a friend about the room stirs the air and the stone it lands on
 for(const [id,pet] of pets)if(id!==self&&here.has(id)&&pet.view.speed>.15)moving.push({x:pet.position.x/TILE_METERS,y:pet.position.z/TILE_METERS});
 return moving.map(m=>{
  const d=Math.hypot(m.x-p.x,m.y-p.y),a=Math.atan2(m.y-p.y,m.x-p.x)-p.yaw;
  return {angle:Math.atan2(Math.sin(a),Math.cos(a)),near:1-d/reach};
 }).filter(t=>t.near>0).sort((a,b)=>b.near-a.near).slice(0,3);
}
