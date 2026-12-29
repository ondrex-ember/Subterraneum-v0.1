/** Where one can sit down: chairs, benches, stools, the logs by a fire and the edge of the bed.
 * Sitting is only a way of looking. The body stays where it stood, nothing of it is saved. */
import {CELLA,WING,MONASTERY_FLOOR} from './monasteryData';
import {DAIS,SIDE_CHAIR_X} from './monasterySolids';
import {CAVE_CAMP} from './world/caveRelief';
import {onLevel} from './world/caveLevels';
import {worldLayout,isRoom,roomAnchor} from './world/worldLayout';
import {caveChunk,chunkOf,CHUNK,TILE_METERS as S,VECTORS} from './world/coords';
import {swimming} from './swim';
import type {GameState} from './types';

/** Metres. `top` is the seat above the ground under it, `eye` the eyes of one who sits there, `yaw` where he faces,
 * `pitch` (radians) how far down he looks as he settles. */
export interface Seat {x:number;z:number;top:number;eye:number;yaw:number;pitch?:number}
const EAST=0,SOUTH=Math.PI/2,WEST=Math.PI,NORTH=-Math.PI/2;
const towards=(x:number,z:number,tx:number,tz:number)=>Math.atan2(tz-z,tx-x);
/** Eyes above the seat; a soft bed gives way more. */
const seat=(x:number,z:number,top:number,yaw:number,over=.64):Seat=>({x,z,top,eye:top+over,yaw});

const bedX=(CELLA.x0+1)*S+1.19,wingX=WING.x0*S+3.40,stool={x:98.28,z:4.09};
export const HOUSE_SEATS:readonly Seat[]=[
 // the guests' chairs at the abbot's table; he has the middle one
 seat(DAIS.x-SIDE_CHAIR_X,4.66,DAIS.top+.55,SOUTH),seat(DAIS.x+SIDE_CHAIR_X,4.66,DAIS.top+.55,SOUTH),
 // the brothers' benches, a place for each square of the table
 ...[13.5,16.5,19.5].map(z=>seat(39.42,z,.55,EAST)),
 ...[16.5,19.5,22.5].map(z=>seat(50.58,z,.55,WEST)),
 // the bench by the hearth, and the one under the cloaks in the north wing
 seat(3.76,13.25,.62,EAST),
 seat(wingX,7.5,.50,EAST),
 // the Cella: the stool at the desk, the edge of the bed
 seat(stool.x,stool.z,.44,towards(stool.x,stool.z,97.6,3.3)),
 seat(bedX,14.6,.81,EAST,.48),seat(bedX,16.1,.81,EAST,.48),
];

/** The camp by the pool: two logs, each turned to the fire and looking down into it. */
const fire={x:(CAVE_CAMP.x+.5)*S,z:(CAVE_CAMP.y+.5)*S};
export const CAMP_LOG_SEATS:readonly Seat[]=[
 {...seat(fire.x-1.24,fire.z-.1,.37,EAST),pitch:-.3},
 {...seat(fire.x+.05,fire.z+1.24,.35,NORTH),pitch:-.3},
];
/** A pitched camp has a stool by its fire. The offsets are those of `camp()` in the chunk renderer. */
export function campStool(tx:number,ty:number):Seat{
 const mx=(tx+.5)*S,mz=(ty+.5)*S,x=mx-.88,z=mz+.68;
 return {...seat(x,z,.55,towards(x,z,mx-.70,mz-.64)),pitch:-.25};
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

/** The seats standing on one square of the party's floor. */
export function seatsOn(state:GameState,tx:number,ty:number):Seat[]{
 const on=(s:Seat)=>Math.floor(s.x/S)===tx&&Math.floor(s.z/S)===ty;
 if(state.floor===MONASTERY_FLOOR)return HOUSE_SEATS.filter(on);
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
/** What the party could sit down on from where it stands: its own square first, else the one it faces. */
export function seatsInReach(state:GameState):Seat[]{
 if(state.mode!=='playing'||state.activeEnemyId||swimming(state)||onLevel(state)||state.party.player.hp<=0)return [];
 if(state.enemies.some(e=>e.floor===state.floor&&!e.defeated&&Math.abs(e.x-state.x)+Math.abs(e.y-state.y)<=WARY))return [];
 const here=seatsOn(state,state.x,state.y);
 if(here.length)return here;
 const [dx,dy]=VECTORS[state.dir];
 return seatsOn(state,state.x+dx,state.y+dy);
}
