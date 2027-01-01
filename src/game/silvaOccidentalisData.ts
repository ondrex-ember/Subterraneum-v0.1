/** Silva Occidentalis: permanent authored floors, metre coordinates (3 m per cell). */
import data from '../maps/static-floors.json';
import type {StaticFloorBlueprint} from './mapBlueprints';
import type {FloorMap,GameState,TilePortal} from './types';
import {PALUS_WATER,palusBed,tunnelGround} from './palusData';

export const SILVA_WEST=9,SILVA_CAVE=10;
export const SILVA_PLAN={x:-73,y:-66},SILVA_CAVE_PLAN={x:-34,y:-52};
export const SILVA_BANK={floor:-2,x:10,y:3},SILVA_ENTRY={x:34,y:49};
export const SILVA_MARSH={floor:7,x:0,y:18},SILVA_MARSH_TWIN={x:50,y:26};
export const SILVA_MOUTH={x:42,y:17},SILVA_CAVE_ENTRY={x:3,y:3};
export const SILVA_SHAFT_SEAM={floor:8,x:0,y:3},SILVA_CAVE_SEAM={x:18,y:16};
export const SILVA_BP=data.floors.find(f=>f.id===SILVA_WEST)! as unknown as StaticFloorBlueprint;
export const SILVA_CAVE_BP=data.floors.find(f=>f.id===SILVA_CAVE)! as unknown as StaticFloorBlueprint;
export const SILVA_BANK_PORTAL:TilePortal={targetFloor:SILVA_WEST,targetX:34,targetY:49,targetDir:0,label:'Vydat se do západního lesa'};
export const SILVA_RETURN_PORTAL:TilePortal={targetFloor:-2,targetX:10,targetY:3,targetDir:2,label:'Vrátit se ke klášteru'};
export const isSilvaWest=(m?:FloorMap)=>m?.id===SILVA_WEST&&m.width===51&&m.height===50&&!!m.rooms?.some(r=>r.id==='silva_occidentalis');
export const isSilvaCave=(m?:FloorMap)=>m?.id===SILVA_CAVE&&m.width===19&&m.height===18&&!!m.rooms?.some(r=>r.id==='silva_cavern');
type OnMap=Pick<GameState,'floor'>&Partial<Pick<GameState,'floors'>>;
export const inSilvaWest=(s:OnMap)=>s.floor===SILVA_WEST&&(!s.floors||isSilvaWest(s.floors[SILVA_WEST]));
export const inSilvaCave=(s:OnMap)=>s.floor===SILVA_CAVE&&(!s.floors||isSilvaCave(s.floors[SILVA_CAVE]));
export const silvaDeepAt=(s:OnMap,x:number,y:number)=>inSilvaWest(s)&&s.floors?.[SILVA_WEST]?.tiles[y]?.[x]?.kind==='cave_pool';
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
/** Stream centreline, in metres; the last point lies in the Morava. */
export const BROOK_POINTS=[[28.5,16.5],[40.5,28.5],[40.5,37.5],[55.5,43.5],[52.5,55.5],[67.5,67.5],[64.5,79.5],[82.5,88.5],[88.5,103.5],[91.5,117.5]] as const;
const lengths=BROOK_POINTS.slice(1).map((b,i)=>Math.hypot(b[0]-BROOK_POINTS[i][0],b[1]-BROOK_POINTS[i][1]));
const total=lengths.reduce((a,b)=>a+b,0);
export const brookLevel=(t:number)=>PALUS_WATER+6.6*(1-clamp(t));
export function brookAt(x:number,z:number){
 let dist=Infinity,along=0,passed=0;
 for(let i=0;i<lengths.length;i++){
  const a=BROOK_POINTS[i],b=BROOK_POINTS[i+1],len=lengths[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(len*len));
  const d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
  if(d<dist){dist=d;along=(passed+len*t)/total;}
  passed+=len;
 }
 return {dist,along,level:brookLevel(along)};
}
/** Banks are low at the confluence and join the existing Palus terrain at x=150. */
export function silvaBed(x:number,z:number){
 const north=114+1.6*Math.sin(x*.043);
 const river=PALUS_WATER+clamp(Math.max((north-z)*.9,(z-145.55)*1.58),-2.05,2.4);
 const ridge=smooth((north-z)/35)*(4.2+1.4*Math.sin(x*.062+z*.035)+1.2*Math.cos(z*.067-x*.025));
 let base=river+ridge;
 const b=brookAt(x,z);
 if(b.dist<12&&z<119){
  const channel=b.level-.42+Math.max(0,b.dist-0.65)*.64;
  base=Math.min(base,channel);
  // A low spring bed and tributary cut: water never climbs uphill.
  if(b.dist<1.4)base=channel;
 }
 const blend=smooth((x-135)/15);
 return base*(1-blend)+palusBed(x-150,z-24)*blend;
}
export function silvaBedMesh(x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=silvaBed(i,j),b=silvaBed(i+1,j),c=silvaBed(i+1,j+1),d=silvaBed(i,j+1);
 return v>=u?a*(1-v)+d*(v-u)+c*u:a*(1-u)+b*(u-v)+c*v;
}
export const silvaBridgeAt=(x:number,y:number,m?:FloorMap)=>x===34&&y>=37&&y<=48&&(!m||m.tiles[y]?.[x]?.kind==='floor');
export const silvaBridgeDeck=(z:number)=>.03-1.42*Math.min(1,Math.max(0,Math.min(z-111,147-z)/5));
export function silvaGround(x:number,z:number,m?:FloorMap){
 const h=silvaBedMesh(x,z);
 return silvaBridgeAt(Math.floor(x/3),Math.floor(z/3),m)?Math.max(h,silvaBridgeDeck(z)):h;
}
/** Descends continuously from the rock mouth to the exact P8 datum. */
const entranceHeight=silvaGround((SILVA_MOUTH.x+.5)*3,(SILVA_MOUTH.y+.5)*3)-.45;
export const silvaCaveGround=(x:number,z:number)=>{
 const progress=clamp((x+z-21)/78);
 return entranceHeight+(tunnelGround(10.5)-entranceHeight)*progress;
};
type Spot={floor:number;x:number;y:number};
export function silvaShift(before:Spot,after:Spot,dx:number,dy:number){
 const pair=before.floor===7&&after.floor===9?[50,8]:before.floor===9&&after.floor===7?[-50,-8]:before.floor===8&&after.floor===10?[18,13]:before.floor===10&&after.floor===8?[-18,-13]:null;
 if(!pair)return null;
 const [x,y]=pair;
 return after.x===before.x+dx+x&&after.y===before.y+dy+y?{x,y}:null;
}
