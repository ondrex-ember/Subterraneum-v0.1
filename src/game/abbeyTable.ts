/** Where the model of the abbey lies in the Cella and who can look at it (docs/MODEL-KLASTERA.md). It lies on the big
 * table the Cella's editor has set there, square to the table's edges and as near as that allows to the true north.
 * Pure: no drawing, no storage. */
import {CELLA_ORIGIN} from './cellaLayout';
import {cellaHas,propShown} from './cellaFeatures';
import {GOTHIC_FURNITURE} from './gothicFurnitureData';
import {MONASTERY_FLOOR} from './monasteryData';
import {TILE_METERS as S,VECTORS} from './world/coords';
import type {Seat} from './seats';
import type {FloorMap,GameState} from './types';

export interface AbbeyTable {
 /** The middle of the table top, in the metres of the world, and how the model is turned on it. */
 x:number;y:number;z:number;yaw:number;
 /** Half the table along the world's axes. */
 hx:number;hz:number;
}
/** Nothing without the table or with the model put away. */
export function abbeyTable(map:Pick<FloorMap,'cellaLayout'|'cellaHidden'>|undefined):AbbeyTable|null{
 if(!map||!cellaHas(map,'model')||!propShown(map.cellaHidden,'bigTable'))return null;
 const p=map.cellaLayout?.props?.find(q=>q.asset==='bigTable');if(!p)return null;
 const a=p.pose,{width,depth,height}=GOTHIC_FURNITURE.bigTable,c=Math.abs(Math.cos(a.yaw)),s=Math.abs(Math.sin(a.yaw)),quarter=Math.PI/2;
 return {x:CELLA_ORIGIN.x+a.x,y:a.y+height*a.scale,z:CELLA_ORIGIN.z+a.z,yaw:a.yaw-Math.round(a.yaw/quarter)*quarter,
  hx:(c*width+s*depth)*a.scale/2,hz:(s*width+c*depth)*a.scale/2};
}
type Standing=Pick<GameState,'floor'|'x'|'y'|'dir'|'floors'|'mode'>;
/** The party stands on a square of the table or faces one. */
export function atAbbeyTable(state:Standing):AbbeyTable|null{
 if(state.mode!=='playing'||state.floor!==MONASTERY_FLOOR)return null;
 const t=abbeyTable(state.floors[MONASTERY_FLOOR]);if(!t)return null;
 const on=(x:number,y:number)=>x>=Math.floor((t.x-t.hx)/S)&&x<=Math.floor((t.x+t.hx)/S)&&y>=Math.floor((t.z-t.hz)/S)&&y<=Math.floor((t.z+t.hz)/S);
 const [dx,dy]=VECTORS[state.dir];
 return on(state.x,state.y)||on(state.x+dx,state.y+dy)?t:null;
}
/** One who sits close by and looks towards the table sits at it: the armchair, not the edge of the bed. */
export function sitsAtTable(state:Standing,seat:Seat|undefined):boolean{
 const t=atAbbeyTable(state);if(!t||!seat)return false;
 const dx=t.x-seat.x,dz=t.z-seat.z,far=Math.hypot(dx,dz);
 return far<2.4&&(Math.cos(seat.yaw)*dx+Math.sin(seat.yaw)*dz)/(far||1)>Math.cos(Math.PI/4);
}
