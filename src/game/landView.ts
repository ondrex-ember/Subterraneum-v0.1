/** Open country seen across a border (seams.ts): the map one stands on and, beyond each of its open borders,
 * a strip of the neighbour, built by that neighbour's own builder. So whatever is added to a landscape shows
 * from next door as well. A new open-air map with such a border takes one line in LANDS. */
import * as THREE from 'three';
import type {FloorMap,GameState} from './types';
import {TILE_METERS as S} from './world/coords';
import {inRect,landBeyond,mapOrPlan,type Rect} from './seams';
import {PALUS} from './palusData';
import {SILVA_WEST} from './silvaOccidentalisData';
import {buildPalus,PALUS_MARGIN} from './palusView';
import {buildSilvaOccidentalis,SILVA_MARGIN} from './silvaOccidentalisView';
import type {buildSilvaForest} from './silvaRenderer';

/** What a landscape builder is asked to draw, in squares of its own map. Left out: all of it. */
export interface LandView{
 snow?:boolean;
 /** Whether the ground of this square is drawn, the margin around the map included. */
 ground?:(x:number,y:number)=>boolean;
 /** Whether what stands on this square is drawn. */
 dress?:(x:number,y:number)=>boolean;
 /** Where the water lies; null when the map next door has already laid it. */
 water?:Rect|null;
}
export const everywhere=()=>true;
export const around=(map:FloorMap,margin:number):Rect=>({x0:-margin,y0:-margin,x1:map.width+margin,y1:map.height+margin});

type Forest=ReturnType<typeof buildSilvaForest>;
interface Land{margin:number;build:(root:THREE.Group,map:FloorMap,view:LandView)=>{water:THREE.Texture;silva:Forest;group:THREE.Group}}
const LANDS=():Readonly<Record<number,Land>>=>({
 [PALUS]:{margin:PALUS_MARGIN,build:buildPalus},
 [SILVA_WEST]:{margin:SILVA_MARGIN,build:buildSilvaOccidentalis},
});
export function buildLand(root:THREE.Group,floor:number,floors:GameState['floors'],{snow=false}={}){
 const lands=LANDS(),map=floors[floor]!,beyond=landBeyond(floor,f=>lands[f].margin),box=around(map,lands[floor].margin);
 const water=beyond.reduce((a,b)=>({x0:Math.min(a.x0,b.here.x0),y0:Math.min(a.y0,b.here.y0),x1:Math.max(a.x1,b.here.x1),y1:Math.max(a.y1,b.here.y1)}),box);
 const own=lands[floor].build(root,map,{snow,water,ground:(x,y)=>!beyond.some(b=>inRect(b.here,x,y))});
 const strips=beyond.map(b=>{
  const strip=lands[b.neighbour].build(root,mapOrPlan(floors,b.neighbour)!,{snow,water:null,ground:(x,y)=>inRect(b.ground,x,y),dress:(x,y)=>inRect(b.dress,x,y)});
  strip.group.position.set(b.shift.x*S,0,b.shift.y*S);
  return {silva:strip.silva,x:b.shift.x*S,z:b.shift.y*S};
 });
 // one clock for the wind on both sides; rain and falling leaves stay with the map one stands on
 const silva:Forest=own.silva&&{...own.silva,update:(t:number,x=0,z=0,wet=false,inside=false)=>{
  own.silva!.update(t,x,z,wet,inside);
  for(const s of strips)s.silva?.update(t,x-s.x,z-s.z);
 }};
 return {water:own.water,silva};
}
