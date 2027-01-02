import {cellaPoint,cellaDeltaYaw,CELLA_ORIGIN,type CellaLayout} from './cellaLayout';
import {GOTHIC_FURNITURE} from './gothicFurnitureData';
/** GOLDEN: whatever one may sit on (docs/SEDANI.md). Every bench, stall, chair, stool, log and bed edge drawn in
 * a world is written down here with its family, and from that alone it can be sat on. It may not only when the piece
 * says so (`closed`) or somebody sits there just now. seats.guard.test.ts reads what is drawn and fails on a wooden
 * seat nobody has written down.
 *
 * Sitting is only a way of looking. The body stays where it stood, nothing of it is saved. */
import {CELLA,CELLA_DESK,CELLA_DESK_ALONG_OFFSET,WING,MONASTERY_FLOOR} from './monasteryData';
import {DAIS,SIDE_CHAIR_X} from './monasterySolids';
import {propShown,wallShown} from './cellaFeatures';
import {takenPlaces} from './monasteryFigures';
import type {Point} from './monasteryWalk';
import {churchSquare} from './churchData';
import {CHURCH_AT} from './churchSolids';
import {PRECINCT} from './precinctData';
import {CAVE_CAMP} from './world/caveRelief';
import {onLevel} from './world/caveLevels';
import {worldLayout,isRoom,roomAnchor} from './world/worldLayout';
import {caveChunk,chunkOf,CHUNK,TILE_METERS as S,VECTORS} from './world/coords';
import {isCellaFriend} from './cellaSpider';
import {swimming} from './swim';
import type {GameState} from './types';

/** Metres. `top` is the seat above the ground under it, `eye` the eyes of one who sits there, `yaw` where he faces,
 * `pitch` (radians) how far down he looks as he settles. */
export interface Seat {x:number;z:number;top:number;eye:number;yaw:number;pitch?:number}
const EAST=0,SOUTH=Math.PI/2,WEST=Math.PI,NORTH=-Math.PI/2;
const towards=(x:number,z:number,tx:number,tz:number)=>Math.atan2(tz-z,tx-x);

export type SeatFamily='bench'|'stall'|'chair'|'stool'|'log'|'bed';
/** `over`: the eyes above the seat (a soft bed gives way more); `place`: metres of it one sitter takes. */
export const SEAT_FAMILIES:Readonly<Record<SeatFamily,{name:string;over:number;place:number}>>={
 bench:{name:'lavice',over:.64,place:1.1},
 stall:{name:'chórové sedadlo',over:.64,place:1.1},
 chair:{name:'křeslo a židle',over:.64,place:.8},
 stool:{name:'stolička',over:.64,place:.6},
 log:{name:'kmen u ohně',over:.64,place:1.2},
 bed:{name:'pelest lůžka',over:.48,place:1.5},
};

/** One piece of furniture: `x`,`z` its middle, `yaw` where one who sits on it faces. */
export interface Furniture {
 family:SeatFamily;x:number;z:number;top:number;yaw:number;
 /** Metres from end to end, for a piece that seats more than one: a place for each sitter's width. */
 length?:number;
 pitch?:number;
 /** Why nobody is offered it. */
 closed?:string;
}
export function placesOf(f:Furniture):Seat[]{
 if(f.closed)return [];
 const family=SEAT_FAMILIES[f.family],length=f.length??0,n=Math.max(1,Math.round(length/family.place));
 return Array.from({length:n},(_,i)=>{
  const off=(i+.5)*length/n-length/2;
  return {x:f.x-Math.sin(f.yaw)*off,z:f.z+Math.cos(f.yaw)*off,top:f.top,eye:f.top+family.over,yaw:f.yaw,...(f.pitch===undefined?{}:{pitch:f.pitch})};
 });
}
const piece=(family:SeatFamily,x:number,z:number,top:number,yaw:number,more:Partial<Furniture>={}):Furniture=>({family,x,z,top,yaw,...more});

const bedX=(CELLA.x0+1)*S+1.19,wingX=WING.x0*S+3.40;
// the desk stands on the west wall of its square, and its stool goes where the desk goes
const deskX=CELLA_DESK.x*S,deskZ=(CELLA_DESK.y+.5)*S+CELLA_DESK_ALONG_OFFSET,stool={x:deskX+1.09,z:deskZ-.78};
export const HOUSE_FURNITURE:readonly Furniture[]=[
 // the abbot's table: the middle chair is his, the two beside it are for guests
 piece('chair',DAIS.x-SIDE_CHAIR_X,4.66,DAIS.top+.55,SOUTH),
 piece('chair',DAIS.x,4.66,DAIS.top+.55,SOUTH,{closed:'opatovo křeslo'}),
 piece('chair',DAIS.x+SIDE_CHAIR_X,4.66,DAIS.top+.55,SOUTH),
 // the brothers' benches, a place for each square of the table
 ...[13.5,16.5,19.5].map(z=>piece('bench',39.42,z,.55,EAST)),
 ...[16.5,19.5,22.5].map(z=>piece('bench',50.58,z,.55,WEST)),
 // the bench by the hearth, and the one under the cloaks in the north wing
 piece('bench',3.76,13.25,.62,EAST),
 piece('bench',wingX,7.5,.50,EAST),
 // the Cella: the stool at the desk, the edge of the bed
 piece('stool',stool.x,stool.z,.44,towards(stool.x,stool.z,deskX+.30,deskZ-.10)),
 piece('bed',bedX,14.6,.81,EAST),piece('bed',bedX,16.1,.81,EAST),
];
export const HOUSE_SEATS:readonly Seat[]=HOUSE_FURNITURE.flatMap(placesOf);

/** The armchairs put into the Cella in its editor. A model faces +z at yaw 0, a sitter's yaw 0 is east. */
export function cellaPropFurniture(layout:CellaLayout|undefined,hidden?:readonly string[]):Furniture[]{
 const {seat,seatZ}=GOTHIC_FURNITURE.armchair;
 return (layout?.props??[]).filter(p=>p.asset==='armchair'&&propShown(hidden,p.asset)).map(({pose:a})=>
  piece('chair',CELLA_ORIGIN.x+a.x+Math.sin(a.yaw)*seatZ*a.scale,CELLA_ORIGIN.z+a.z+Math.cos(a.yaw)*seatZ*a.scale,seat*a.scale,SOUTH-a.yaw));
}

/** The house as a Cella layout leaves it: the stool and the bed's edge move with their stations, the chairs put
 * in by the editor come on top. A thing the list of the Cella hides cannot be sat on. */
export function houseFurniture(layout:CellaLayout|undefined,hidden?:readonly string[]):Furniture[]{
 if(!layout&&!hidden?.length)return [...HOUSE_FURNITURE];
 const moved=HOUSE_FURNITURE.slice(-3).flatMap((f,i)=>{
  const id=i===0?'desk':'bed',[x,top,z]=cellaPoint(layout,id,[f.x,f.top,f.z]);
  return wallShown(hidden,id)?[{...f,x,z,top,yaw:f.yaw-cellaDeltaYaw(layout,id)}]:[];
 });
 return [...HOUSE_FURNITURE.slice(0,-3),...moved,...cellaPropFurniture(layout,hidden)];
}

/** The abbey church, in metres from the corner of its plot, as its model counts: the oak benches along the side
 * walls and the two rows of the choir stalls. */
export const CHURCH_FURNITURE:readonly Furniture[]=[
 ...[15.6,30.1,39.0].flatMap(x=>[piece('bench',x,2.4,.65,SOUTH,{length:2.2}),piece('bench',x,30.6,.65,NORTH,{length:2.2})]),
 ...[46.8,48.1,49.5,50.8,52.1,53.5,54.8,56.2,57.5,58.8,60.2,61.5].flatMap(x=>[piece('stall',x,12.2,.64,SOUTH),piece('stall',x,20.8,.64,NORTH)]),
];
/** The same seats on the grounds. */
export const CHURCH_SEATS:readonly Seat[]=CHURCH_FURNITURE.flatMap(placesOf).map(s=>({...s,x:s.x+CHURCH_AT.x,z:s.z+CHURCH_AT.z}));

/** The camp by the pool: two logs, each turned to the fire and looking down into it. */
const fire={x:(CAVE_CAMP.x+.5)*S,z:(CAVE_CAMP.y+.5)*S};
export const CAMP_LOG_SEATS:readonly Seat[]=[
 piece('log',fire.x-1.24,fire.z-.1,.37,EAST,{pitch:-.3}),
 piece('log',fire.x+.05,fire.z+1.24,.35,NORTH,{pitch:-.3}),
].flatMap(placesOf);
/** A pitched camp has a stool by its fire. The offsets are those of `camp()` in the chunk renderer. */
export function campStool(tx:number,ty:number):Seat{
 const mx=(tx+.5)*S,mz=(ty+.5)*S,x=mx-.88,z=mz+.68;
 return placesOf(piece('stool',x,z,.55,towards(x,z,mx-.70,mz-.64),{pitch:-.25}))[0];
}
function stoolSquare(state:GameState,tx:number,ty:number):boolean{
 const cx=chunkOf(tx),cy=chunkOf(ty),version=state.world.generatorVersion;
 if(caveChunk(cx,cy))return tx===6&&ty===24;
 if(version<2)return false;
 const layout=worldLayout(state.world.seed,cx,cy,version);
 if(layout!=='camp'||!isRoom(layout))return false;
 const [lx,ly]=roomAnchor(layout);
 return tx===cx*CHUNK+lx&&ty===cy*CHUNK+ly;
}

/** Drawn wood at the height of a seat that is none, and why. `where` is the house, the church, the crypt or a part of
 * an outdoor kit; the box is in that one's own metres. */
const anywhere={x0:-99,x1:99,z0:-99,z1:99};
const spot=(x:number,z:number)=>({x0:x-.3,x1:x+.3,z0:z-.3,z1:z+.3});
export const NOT_SEATS:ReadonlyArray<{where:string;x0:number;x1:number;z0:number;z1:number;why:string}>=[
 {where:'house',...spot(17.2,3.71),why:'sud u polic'},
 {where:'house',...spot(34.49,14.15),why:'sud ve spíži'},
 {where:'house',...spot(145.5,28.6),why:'sud v severním křídle'},
 {where:'house',...spot(94.5,17.4),why:'truhla'},
 {where:'house',...spot(139.54,24.48),why:'špalek se zaseknutou sekerou'},
 {where:'house',x0:21,x1:36,z0:26,z1:27.3,why:'truhlíky v zimní zahradě'},
 {where:'crypt',x0:15,x1:19,z0:33,z1:39,why:'truhly a regál v Uzavřeném archivu'},
 {where:'shelters/zlab',...anywhere,why:'koryto pro zvěř'},
 {where:'shelters/jesle',...anywhere,why:'jesle na seno'},
];

/** The seats standing on one square of the party's floor. */
export function seatsOn(state:GameState,tx:number,ty:number):Seat[]{
 const on=(s:Seat)=>Math.floor(s.x/S)===tx&&Math.floor(s.z/S)===ty;
 if(state.floor===MONASTERY_FLOOR){
  const map=state.floors[MONASTERY_FLOOR],layout=map?.cellaLayout,hidden=map?.cellaHidden;
  return (layout||hidden?houseFurniture(layout,hidden).flatMap(placesOf):HOUSE_SEATS).filter(on);
 }
 if(state.floor===PRECINCT)return CHURCH_SEATS.filter(on);
 if(state.floor!==3)return [];
 return [...CAMP_LOG_SEATS.filter(on),...(stoolSquare(state,tx,ty)?[campStool(tx,ty)]:[])];
}

/** Seconds to sit down or to stand up. */
export const SIT_SECONDS=.45;
/** A sitting under way: `k` runs from 0, standing, to 1, seated. */
export interface Sitting {seat:Seat;floor:number;k:number}
/** One frame of it. `wanted` are the seats asked for, or nothing once one gets up; `bx`, `bz` is where the body is. */
export function stepSitting(sitting:Sitting|null,wanted:readonly Seat[]|null,floor:number,bx:number,bz:number,dt:number):Sitting|null{
 // taken elsewhere: there is no way back to glide
 if(sitting&&sitting.floor!==floor)sitting=null;
 if(!sitting){
  if(!wanted?.length)return null;
  const off=(s:Seat)=>Math.hypot(s.x-bx,s.z-bz);
  sitting={seat:wanted.reduce((a,b)=>off(b)<off(a)?b:a),floor,k:0};
 }
 const k=Math.max(0,Math.min(1,sitting.k+(wanted?dt:-dt)/SIT_SECONDS));
 return !wanted&&k===0?null:{...sitting,k};
}
/** The ease of the glide. */
export const sitEase=(k:number)=>k*k*(3-2*k);

/** How near a living enemy may be for anyone to think of sitting down. */
const WARY=3;
/** How near a sitter's place nobody else squeezes in, metres. */
const SHOULDERS=.8;
/** What the party could sit down on from where it stands: its own square first, else the one it faces. `taken` are
 * the places in the house somebody sits on just now. */
export function seatsInReach(state:GameState,taken:readonly Point[]=takenPlaces()):Seat[]{
 if(state.mode!=='playing'||state.activeEnemyId||swimming(state)||onLevel(state)||state.party.player.hp<=0)return [];
 if(state.enemies.some(e=>!isCellaFriend(e)&&e.floor===state.floor&&!e.defeated&&Math.abs(e.x-state.x)+Math.abs(e.y-state.y)<=WARY))return [];
 // the church's seats are for one who stands inside it, never through its wall
 if(state.floor===PRECINCT&&churchSquare(state.x-CHURCH_AT.x/S,state.y-CHURCH_AT.z/S)!=='floor')return [];
 const free=(seats:Seat[])=>state.floor!==MONASTERY_FLOOR?seats:seats.filter(s=>!taken.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<SHOULDERS));
 const here=free(seatsOn(state,state.x,state.y));
 if(here.length)return here;
 const [dx,dy]=VECTORS[state.dir];
 return free(seatsOn(state,state.x+dx,state.y+dy));
}
