/** Palus Moravae · world-plan anchors. Static IDs, no connection to procedural P3.
 * The bank and the gallery seam each name one real square in two maps. */
import data from '../maps/static-floors.json';
import type {StaticFloorBlueprint} from './mapBlueprints';
import type {FloorMap,GameState,TilePortal} from './types';
import {TILE_METERS as S} from './world/coords';
import {RIVER_LEVEL} from './ponds';

export const PALUS=7,PALUS_TUNNEL=8;
export const PALUS_PLAN={x:-23,y:-58},TUNNEL_PLAN={x:-16,y:-39};
export const BANK={floor:-2,x:46,y:3},PALUS_ENTRY={x:20,y:41};
export const SHAFT={x:10,y:22},SHAFT_BOTTOM={x:3,y:3};
export const GALLERY_SEAM={floor:4,x:0,y:13},TUNNEL_SEAM={x:8,y:63};
export const PALUS_WATER=RIVER_LEVEL;
export const SHAFT_CLIMB=10.85;
export const PALUS_BP=data.floors.find(f=>f.id===PALUS)! as unknown as StaticFloorBlueprint;
export const PALUS_TUNNEL_BP=data.floors.find(f=>f.id===PALUS_TUNNEL)! as unknown as StaticFloorBlueprint;
export const BANK_PORTAL:TilePortal={targetFloor:PALUS,targetX:PALUS_ENTRY.x,targetY:PALUS_ENTRY.y,targetDir:0,label:'Vydat se za brod do močálů'};
export const RETURN_PORTAL:TilePortal={targetFloor:-2,targetX:BANK.x,targetY:BANK.y,targetDir:2,label:'Vrátit se k brodu u kláštera'};
export const isPalus=(map?:FloorMap)=>map?.id===PALUS&&map.width===40&&map.height===42&&!!map.rooms?.some(r=>r.id==='palus_marsh');
export const isPalusTunnel=(map?:FloorMap)=>map?.id===PALUS_TUNNEL&&map.width===12&&map.height===65&&!!map.rooms?.some(r=>r.id==='palus_tunnel_river');
type OnMap=Pick<GameState,'floor'>&Partial<Pick<GameState,'floors'>>;
export const inPalus=(s:OnMap)=>s.floor===PALUS&&(!s.floors||isPalus(s.floors[PALUS]));
export const inPalusTunnel=(s:OnMap)=>s.floor===PALUS_TUNNEL&&(!s.floors||isPalusTunnel(s.floors[PALUS_TUNNEL]));
export const palusDeepAt=(s:OnMap,x:number,y:number)=>inPalus(s)&&s.floors?.[PALUS]?.tiles[y]?.[x]?.kind==='cave_pool';
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
/** Continuous topography, sampled by the mesh and the body on the very same triangles. */
export function palusBed(x:number,z:number):number{
 const north=90+2.7*Math.sin((x-60)*.05);
 let h=clamp(Math.max((north-z)*.9,(z-121.55)*1.58),-2.05,2.4);
 for(const [cx,cz,rx,rz] of [[20,62,11,15],[49,38,19,12],[99,64,15,12],[89,14,12,8]]){
  const rr=Math.hypot((x-cx)/rx,(z-cz)/rz);h=Math.min(h,clamp((rr-1)*3.2,-1.45,2.6));
 }
 h+=PALUS_WATER;
 for(const [ax,az,bx,bz] of [[31.5,67.5,31.5,85.5],[31.5,85.5,61.5,85.5],[31.5,67.5,43.5,67.5],[43.5,46.5,43.5,67.5],[37.5,46.5,82.5,46.5],[82.5,46.5,82.5,88.5],[61.5,88.5,82.5,88.5]]){
  const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
  h=Math.max(h,.05-1.10*Math.max(0,Math.hypot(x-ax-t*dx,z-az-t*dz)-1.55));
 }
 return Math.max(h,.45-.42*Math.max(0,Math.hypot(x-31.5,z-67.5)-1.5));
}
export function bridgeAt(x:number,y:number,map?:FloorMap):boolean{
 return x===20&&y>=29&&y<=40&&(!map||map.tiles[y]?.[x]?.kind==='floor');
}
/** A gradual ramp from the dry bank to the bridge, with a matching ramp at the far end. */
export const bridgeDeck=(z:number)=>-.02-1.42*Math.min(1,Math.max(0,Math.min(z-86,123-z)/5));
function tri(fn:(x:number,z:number)=>number,x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=fn(i,j),b=fn(i+1,j),c=fn(i+1,j+1),d=fn(i,j+1);
 return v>=u?a*(1-v)+d*(v-u)+c*u:a*(1-u)+b*(u-v)+c*v;
}
export const palusBedMesh=(x:number,z:number)=>tri(palusBed,x,z);
export function palusGround(x:number,z:number,map?:FloorMap){
 const tx=Math.floor(x/S),ty=Math.floor(z/S);
 return bridgeAt(tx,ty,map)?Math.max(palusBedMesh(x,z),bridgeDeck(z)):palusBedMesh(x,z);
}
/** Gallery datum 0 at the last bend; 7.2m lower beneath the river. No disconnected teleport. */
export const tunnelGround=(z:number)=>-7.2+7.2*clamp((z-153)/27,0,1);
type Spot={floor:number;x:number;y:number};
export function palusShift(before:Spot,after:Spot,dx:number,dy:number):{x:number;y:number}|null{
 const k=before.floor===4&&after.floor===8?1:before.floor===8&&after.floor===4?-1:0;
 if(!k)return null;
 const x=k*(TUNNEL_SEAM.x-GALLERY_SEAM.x),y=k*(TUNNEL_SEAM.y-GALLERY_SEAM.y);
 return after.x===before.x+dx+x&&after.y===before.y+dy+y?{x,y}:null;
}
