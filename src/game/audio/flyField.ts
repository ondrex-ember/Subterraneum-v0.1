import type {GameState,LocationId} from '../types';
import {terrainHeight} from '../ground';
import {DIR_TO_RAD} from '../raycasterMath';
import {TILE_METERS} from '../world/coords';
import {acousticObstruction,occlusionProfile,audioVariation} from './acoustics';

export type FlyEar={x:number;y:number;z:number;yaw:number};
export type FlyActor={wx:number;wz:number;wy?:number;lungeAmount?:number;aiState?:string};
export type FlyMix={id:string;gain:number;pan:number;rate:number;lowpass:number;phase:number};
export type FlyField={floor:LocationId;seed:number;sources:FlyMix[]};
export const FLY_HEARING_METRES=10.5;
const smooth=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
export const aliveFly=(e:GameState['enemies'][number],floor:LocationId)=>
 e.sprite==='giant_fly'&&e.floor===floor&&!e.defeated&&!e.fled&&e.hp>0;

/** One dry wing recording per fly. Listener and distance in metres, source
 * coordinates from real-time actors where available; no gameplay RNG changes. */
export function flyField(state:GameState,ear:FlyEar,seconds:number,actors?:ReadonlyMap<string,FlyActor>,possessed=false):FlyField{
 const result:FlyField={floor:state.floor,seed:state.seed,sources:[]};
 if(possessed||state.mode!=='playing')return result;
 const origin={...state,x:Math.floor(ear.x/TILE_METERS),y:Math.floor(ear.z/TILE_METERS)};
 const nearby:{mix:FlyMix;distance:number}[]=[];
 for(const e of state.enemies){
  if(!aliveFly(e,state.floor))continue;
  const a=actors?.get(e.id),x=(a?.wx??(e.x+.5))*TILE_METERS,z=(a?.wz??(e.y+.5))*TILE_METERS;
  const dx=x-ear.x,dz=z-ear.z,horizontal=Math.hypot(dx,dz);
  if(horizontal>=FLY_HEARING_METRES)continue;
  const phase=audioVariation(state.seed,0,0,e.id),t=seconds+phase*37;
  const y=a?.wy??terrainHeight(state,x,z)+1.04+Math.sin(t*7)*.11-(a?.lungeAmount??0)*.32;
  const distance=Math.hypot(dx,y-ear.y,dz);
  if(distance>=FLY_HEARING_METRES)continue;
  // Continuous distance falloff plus a smooth final two metres, not a hard trigger.
  const range=1-smooth((distance-8.5)/2);
  const attenuation=range/(1+Math.pow(distance/2.6,1.65));
  const walls=acousticObstruction(origin,{x:Math.floor(x/TILE_METERS),y:Math.floor(z/TILE_METERS)});
  const obstruction=occlusionProfile(walls);
  const forward=(dx*Math.cos(ear.yaw)+dz*Math.sin(ear.yaw))/Math.max(.5,horizontal);
  const pan=Math.max(-.94,Math.min(.94,(-dx*Math.sin(ear.yaw)+dz*Math.cos(ear.yaw))/Math.max(.55,horizontal)));
  const movement=(a?.aiState==='chase'||a?.aiState==='strike'||a?.aiState==='fleeing')?.035:0;
  // Slowly changing wing effort/angle, not periodic silence or artificial fast tremolo.
  const flutter=.92+.07*Math.sin(t*1.77)+.035*Math.sin(t*3.13);
  const rate=1+movement+.028*Math.sin(t*1.13)+.014*Math.sin(t*2.39)+(a?.lungeAmount??0)*.025;
  const airCut=9500-5300*smooth(distance/FLY_HEARING_METRES)-700*Math.max(0,-forward);
  nearby.push({distance,mix:{id:e.id,gain:attenuation*obstruction.gain*flutter,pan,rate,lowpass:Math.min(airCut,obstruction.lowpass??20000),phase}});
 }
 // Keep a small, bounded acoustic field in very crowded scenes.
 result.sources=nearby.sort((a,b)=>a.distance-b.distance||a.mix.id.localeCompare(b.mix.id)).slice(0,4).map(v=>v.mix);
 return result;
}
export function gridFlyField(state:GameState,seconds:number):FlyField{
 const x=(state.x+.5)*TILE_METERS,z=(state.y+.5)*TILE_METERS;
 return flyField(state,{x,y:terrainHeight(state,x,z)+1.46,z,yaw:DIR_TO_RAD[state.dir]},seconds);
}
