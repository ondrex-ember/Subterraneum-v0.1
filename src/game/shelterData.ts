/** The nine shelters of the farmyard, set out from the pieces of the author's model (assets/subterraneum/shelters,
 * tools/export_kit.py). Plain data in metres of the precinct: what is drawn and what stands in the way come from the
 * same numbers. In every piece the front is +z and the floor is y = 0. */
import info from '../assets/subterraneum/shelters/info.json';
import {PLAN,SITES,onMap,siteById,type Site} from './precinctData';
import type {Solid} from './ground';
import {TILE_METERS as S} from './world/coords';

export type ShelterPiece=keyof typeof info;
export type Side=NonNullable<Site['entry']>;
/** Where a piece stands: `yaw` turns its front, `y` lifts it, `high` stretches it upwards. */
export interface Placed {x:number;z:number;yaw:number;y?:number;high?:number}
/** A lean-to of thatch: its plan, the side it falls to and the height of the two eaves. */
export interface Canopy {pen:string;x0:number;x1:number;z0:number;z1:number;back:Side;low:number;high:number}

const OUT:Record<Side,readonly [number,number]>={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]},OPPOSITE:Record<Side,Side>={N:'S',S:'N',W:'E',E:'W'};
/** Squares along the back of the parcel that get something, counted from its north or west end. */
interface Furnishing {jesle?:readonly number[];bidlo?:readonly number[];kotec?:readonly number[];slama?:readonly number[];
 /** The trough stands against a side fence: its square and that side. */
 zlab?:readonly [number,number,Side]}
const FURNISHED:Record<string,Furnishing>={
 bovile:{jesle:[0,2,4],slama:[1,3],zlab:[-40,2,'W']},
 stabulum:{jesle:[0,3],slama:[1,2],zlab:[-34,2,'W']},
 asinarium:{jesle:[0,2],slama:[1],zlab:[-28,1,'N']},
 ovile:{jesle:[0,2],slama:[1],zlab:[-38,7,'S']},
 caprile:{jesle:[0],slama:[1],zlab:[-38,10,'S']},
 suile:{slama:[0,2],zlab:[-40,13,'W']},
 gallinarium:{bidlo:[0,1],slama:[0]},
 cuniculi:{kotec:[0,1],slama:[1]},
 columbarium:{},
};
export const PENS:readonly Site[]=SITES.filter(s=>s.style==='pen');
/** The dovecote is a house on a post and has no roof of thatch round it. */
const DOVECOTE='columbarium';

/** Half the thickness of a fence; furniture stands a little off it. */
const FENCE=.075,OFF=FENCE+.05;
/** How far in from the back fence the back posts stand, how far the eaves reach past the posts. */
const POST_IN=.22,EAVE=.3,POST_HIGH=2.4,BACK_HIGH=.82,PURLIN=.2;
/** Where a gate leaf turns, along the fence from the middle of the gate and in from its line. */
const HINGE=info.branka.osa_zavesu_prava_m[0],HINGE_IN=info.branka.osa_zavesu_prava_m[2],LEAF=info.branka_kridlo;

const metres=(x:number,y:number)=>[(x-PLAN.x0)*S,(y-PLAN.y0)*S] as const;
/** The yaw that turns the front of a piece towards a direction. */
const facing=(dx:number,dz:number)=>Math.atan2(dx,dz);
/** The squares of a parcel along one of its sides, west to east or north to south. */
export function edgeSquares(s:Site,side:Side):[number,number][]{
 if(side==='N'||side==='S')return Array.from({length:s.w},(_,i)=>[s.x+i,side==='N'?s.y:s.y+s.h-1]);
 return Array.from({length:s.h},(_,i)=>[side==='W'?s.x:s.x+s.w-1,s.y+i]);
}
/** The square a gate is in. */
export function gateSquare(s:Site):[number,number]{const row=edgeSquares(s,s.entry!);return row[Math.floor((row.length-1)/2)];}
/** The middle of one side of a square, in metres. */
function edgeMiddle(x:number,y:number,side:Side):[number,number]{const [ox,oz]=metres(x,y),[dx,dz]=OUT[side];return [ox+S/2+dx*S/2,oz+S/2+dz*S/2];}

export interface FenceEdge {pen:string;x:number;y:number;side:Side}
/** Every side of a square that is fenced; the gate is the one gap of each parcel. */
export const FENCE_EDGES:readonly FenceEdge[]=PENS.flatMap(s=>{
 const [gx,gy]=gateSquare(s);
 return (['N','S','W','E'] as const).flatMap(side=>edgeSquares(s,side).filter(([x,y])=>!(side===s.entry&&x===gx&&y===gy)).map(([x,y])=>({pen:s.id,x,y,side})));
});
/** Steps the fences forbid, as "ax,ay,bx,by" in squares of the floor, both ways. */
export const SHELTER_EDGES:ReadonlySet<string>=new Set(FENCE_EDGES.flatMap(e=>{
 const [dx,dy]=OUT[e.side],a=onMap(e.x,e.y),b=onMap(e.x+dx,e.y+dy);
 return [`${a.x},${a.y},${b.x},${b.y}`,`${b.x},${b.y},${a.x},${a.y}`];
}));

/** A block for a piece standing at x,z and turned by a quarter. */
function block(piece:ShelterPiece,at:Placed):Solid{
 const [w,h,d]=info[piece].size,turned=Math.abs(Math.sin(at.yaw))>.5,ex=turned?d:w,ez=turned?w:d;
 return {x0:at.x-ex/2,x1:at.x+ex/2,z0:at.z-ez/2,z1:at.z+ez/2,top:(at.y??0)+h*(at.high??1)};
}

function layOut(){
 const at=Object.fromEntries(Object.keys(info).map(k=>[k,[] as Placed[]])) as Record<ShelterPiece,Placed[]>;
 const solids:Solid[]=[],canopies:Canopy[]=[];
 const put=(piece:ShelterPiece,p:Placed,solid=true)=>{at[piece].push(p);if(solid)solids.push(block(piece,p));};
 /** A piece in a square with its back to one side of it, `off` from the line of that side. */
 const against=(piece:ShelterPiece,x:number,y:number,side:Side,off=OFF,solid=true)=>{
  const [ex,ez]=edgeMiddle(x,y,side),[dx,dz]=OUT[side],r=off+info[piece].size[2]/2;
  put(piece,{x:ex-dx*r,z:ez-dz*r,yaw:facing(-dx,-dz)},solid);
 };
 for(const e of FENCE_EDGES){
  const [x,z]=edgeMiddle(e.x,e.y,e.side),[dx,dz]=OUT[e.side];
  put('ohradka',{x,z,yaw:facing(-dx,-dz)});
 }
 for(const s of PENS){
  const entry=s.entry!,back=OPPOSITE[entry],[gx,gy]=gateSquare(s),f=FURNISHED[s.id];
  // The gate: its frame in the fence and two leaves standing open inwards
  {
   const [ex,ez]=edgeMiddle(gx,gy,entry),[ox,oz]=OUT[entry],nx=-ox,nz=-oz,yaw=facing(nx,nz),ax=Math.abs(nz),az=Math.abs(nx);
   put('branka',{x:ex,z:ez,yaw},false);
   for(const k of [-1,1]){
    // the frame beside the opening, from the hinge to the end of the segment
    const a=ex+ax*k*HINGE,b=ex+ax*k*S/2,c=ez+az*k*HINGE,d=ez+az*k*S/2;
    solids.push({x0:Math.min(a,b)-az*FENCE,x1:Math.max(a,b)+az*FENCE,z0:Math.min(c,d)-ax*FENCE,z1:Math.max(c,d)+ax*FENCE,top:info.branka.size[1]});
    const hx=ex+ax*k*HINGE+nx*HINGE_IN,hz=ez+az*k*HINGE+nz*HINGE_IN,reach=-LEAF.osa_zavesu_lokalni_m[0];
    put('branka_kridlo',{x:hx+nx*reach,z:hz+nz*reach,y:LEAF.vyska_osazeni_m,yaw:Math.atan2(-nz,nx)},false);
    const fx=hx+nx*LEAF.size[0],fz=hz+nz*LEAF.size[0],t=LEAF.size[2]/2;
    solids.push({x0:Math.min(hx,fx)-ax*t,x1:Math.max(hx,fx)+ax*t,z0:Math.min(hz,fz)-az*t,z1:Math.max(hz,fz)+az*t,top:LEAF.vyska_osazeni_m+LEAF.size[1]});
   }
  }
  if(s.id===DOVECOTE){
   const [ox,oz]=metres(s.x,s.y),x=ox+s.w*S/2,z=oz+s.h*S/2,[dx,dz]=OUT[entry];
   put('holubnik',{x,z,yaw:facing(dx,dz)},false);
   // A post one walks round and a house above one's head
   solids.push({x0:x-.17,x1:x+.17,z0:z-.17,z1:z+.17,top:1.8},{x0:x-.6,x1:x+.6,z0:z-.6,z1:z+.6,bottom:1.8,top:info.holubnik.size[1]});
   continue;
  }
  // The roofed strip: the row of squares opposite the gate
  const strip=edgeSquares(s,back),n=strip.length,[sx,sz]=metres(...strip[0]),alongX=back==='N'||back==='S',[bx,bz]=OUT[back];
  const start=alongX?sx:sz,edge=alongX?(back==='N'?sz:sz+S):(back==='W'?sx:sx+S),into=-(alongX?bz:bx);
  const lines=[{v:edge+into*POST_IN,high:BACK_HIGH},{v:edge+into*S,high:1}];
  const spot=(u:number,v:number)=>alongX?{x:u,z:v}:{x:v,z:u};
  for(const line of lines){
   // the end posts step in off the side fences
   for(let i=0;i<=n;i++)put('sloup',{...spot(start+i*S+(i===0?POST_IN:i===n?-POST_IN:0),line.v),yaw:0,high:line.high});
   for(let i=0;i<n;i++)put('vaznice',{...spot(start+(i+.5)*S,line.v),yaw:alongX?0:Math.PI/2,y:POST_HIGH*line.high},false);
  }
  {
   const a=edge+into*(POST_IN-EAVE),b=edge+into*(S+EAVE),lo=Math.min(a,b),hi=Math.max(a,b),u0=start-.1,u1=start+n*S+.1;
   canopies.push({pen:s.id,back,low:POST_HIGH*BACK_HIGH+PURLIN,high:POST_HIGH+PURLIN,
    ...(alongX?{x0:u0,x1:u1,z0:lo,z1:hi}:{x0:lo,x1:hi,z0:u0,z1:u1})});
  }
  for(const i of f.jesle??[])against('jesle',...strip[i],back);
  for(const i of f.bidlo??[])against('bidlo',...strip[i],back);
  for(const i of f.kotec??[])against('kotec',...strip[i],back);
  for(const i of f.slama??[])against('slama',...strip[i],back,.5,false);
  if(f.zlab)against('zlab',...f.zlab);
 }
 return {at,solids,canopies};
}
const LAID=layOut();
export const shelterPlacements=():Record<ShelterPiece,Placed[]>=>LAID.at;
/** What stands in the way, with true heights. */
export const SHELTER_SOLIDS:readonly Solid[]=LAID.solids;
export const SHELTER_CANOPIES:readonly Canopy[]=LAID.canopies;
/** Ground that stays dry: x0,z0,x1,z1. */
export const SHELTER_ROOFS:ReadonlyArray<readonly [number,number,number,number]>=LAID.canopies.map(c=>[c.x0,c.z0,c.x1,c.z1] as const);

/** The board with the name of a pen stands outside the fence, beside the gate. */
export function shelterBoard(id:string):{x:number;z:number;yaw:number}{
 const s=siteById(id)!,row=edgeSquares(s,s.entry!),i=Math.floor((row.length-1)/2),[x,y]=row[i+1]??row[i-1];
 const [ex,ez]=edgeMiddle(x,y,s.entry!),[dx,dz]=OUT[s.entry!];
 return {x:ex+dx*.2,z:ez+dz*.2,yaw:facing(dx,dz)};
}
