/** The west tower of the church: its spiral stair and the organ loft at the head of the first flight of it.
 * The stair is led (spiral.ts): on it one goes by the metres of its path, up or down, and looks where one likes.
 * The loft is a level of the grounds over the squares of the nave, like the overhang in the cave: the same squares,
 * six metres up. Numbers in metres of the church's plot unless said otherwise. No drawing, no changes of the state. */
import {buildSpiral,turnBetween} from './spiral';
import {CHURCH_AT} from './churchSolids';
import {PRECINCT} from './precinctData';
import {DIR_TO_RAD} from './raycasterMath';
import {TILE_METERS as S} from './world/coords';
import type {Direction} from './types';

const NEWEL:readonly [number,number]=[4.5,7.05],RADIUS=.95,FROM=25,TO=690,CLIMB=6;
const onArc=(deg:number):readonly [number,number]=>[NEWEL[0]+RADIUS*Math.cos(deg*Math.PI/180),NEWEL[1]+RADIUS*Math.sin(deg*Math.PI/180)];
/** Where the path comes out at the foot: north of the middle of the square, or the pier beside it is in the way. */
const FOOT_Z=7.1;
/** The treads are those of the model: two turns to the loft. */
export const TOWER=buildSpiral({
 newel:NEWEL,radius:RADIUS,treads:[[3,0],[10,.18],[31,.35],[712,CLIMB]],from:FROM,to:TO,
 head:[[7.5,FOOT_Z],[6.6,FOOT_Z],[5.8,FOOT_Z],onArc(FROM)],
 tail:[onArc(TO),[5.9,6.85],[6.55,7.1],[6.75,7.45],[6.75,7.9]],
});
export const LOFT_HEIGHT=CLIMB;
/** The 34 wedges of the model up to the loft, each 23 degrees wide, their middles 21.2 degrees apart. */
export const TOWER_NOSINGS={newel:NEWEL,inner:.32,outer:1.66,
 treads:Array.from({length:34},(_,i)=>({deg:31+(i-1)*(709-31)/32-11.5,y:(i+1)*CLIMB/34}))};
/** Metres of the path a second: a stair is climbed slower than a floor is walked. */
export const CLIMB_PACE=1.7;

// ---- squares --------------------------------------------------------------------------------------------------------

/** The corner square of the plot on the grounds. */
const ORIGIN={x:Math.round(CHURCH_AT.x/S),y:Math.round(CHURCH_AT.z/S)};
const square=(col:number,row:number)=>({x:ORIGIN.x+col,y:ORIGIN.y+row});
/** The square before the door of the tower, the square of the tower itself and the landing over the door. */
export const TOWER_DOOR=square(2,2),TOWER_NEWEL=square(1,2),TOWER_LANDING=TOWER_DOOR;
/** The squares of the loft: the landing with its bridge and the gallery, less the case of the organ. */
const LOFT=new Set([[2,2],[0,3],[1,3],[2,3],[1,4],[2,4],[1,5],[2,5],[0,6],[1,6],[2,6],[0,7],[1,7],[2,7]].map(([c,r])=>{const q=square(c,r);return q.x+','+q.y;}));
export const loftCell=(x:number,y:number):boolean=>LOFT.has(x+','+y);
export const towerCell=(x:number,y:number):boolean=>x===TOWER_NEWEL.x&&y===TOWER_NEWEL.y;

/** Where the body of the free view may be on the loft, x0,x1,z0,z1: inside the rail, round the organ. */
const LOFT_RECTS:ReadonlyArray<readonly [number,number,number,number]>=[
 [3.85,7.4,9.8,23.2],[1.9,4.2,9.8,11.65],[1.9,4.2,19.45,23.2],[6.45,7.2,7.2,10.2],[6.3,7.3,6.75,8],
];
/** A point of the free view, in squares of the grounds, held on the loft. */
export function clampToLoft(x:number,y:number):{x:number;y:number}{
 const px=x*S-CHURCH_AT.x,pz=y*S-CHURCH_AT.z;
 let best={x:px,z:pz},far=Infinity;
 for(const [x0,x1,z0,z1] of LOFT_RECTS){
  const q={x:Math.min(x1,Math.max(x0,px)),z:Math.min(z1,Math.max(z0,pz))},d=Math.hypot(q.x-px,q.z-pz);
  if(d<far){far=d;best=q;}
  if(!d)break;
 }
 return far?{x:(CHURCH_AT.x+best.x)/S,y:(CHURCH_AT.z+best.z)/S}:{x,y};
}
/** Over which points of the grounds the floor underfoot is the loft's. */
export const overLoft=(x:number,z:number):boolean=>{
 const px=x-CHURCH_AT.x,pz=z-CHURCH_AT.z;
 return px>1.4&&px<8.3&&pz>6.4&&pz<23.6;
};
/** Where the eye stands in a square of the loft on the grid, in metres of the grounds; off the rail and the organ. */
export function loftSpot(x:number,y:number):{x:number;z:number}{
 const col=x-ORIGIN.x,row=y-ORIGIN.y;
 const to=row===2?{x:6.75,z:7.9}:{x:col<=0?2.4:col===1?4.5:6.9,z:(row+.5)*S};
 return {x:CHURCH_AT.x+to.x,z:CHURCH_AT.z+to.z};
}

/** A place on the stair in metres of the grounds. */
export function towerPoint(s:number){
 const p=TOWER.at(s);
 return {x:CHURCH_AT.x+p.x,z:CHURCH_AT.z+p.z,y:p.y,yaw:p.yaw};
}

/** Where the eye turns of itself inside the shaft. Looking straight along the path one has the wall a step ahead, so
 * the look goes into the bend, towards the newel, and down at the treads: a little on the way up, more on the way down.
 * `along` is 1 facing up the stair, -1 facing down, 0 across it. Nothing of it at the two doors. */
const BEND=.55,TILT_UP=.2,TILT_DOWN=.62,FREE_NOD=1.4;
const within=(s:number):number=>Math.max(0,Math.min(1,(s-1.4)/1.2,(TOWER.length-1.4-s)/1.2));
export const stairBend=(s:number,along:number):number=>along*BEND*within(s);
export const stairNod=(s:number,along:number):number=>-within(s)*Math.abs(along)*(along>0?TILT_UP:TILT_DOWN);

// ---- the grid: eight quarter turns ----------------------------------------------------------------------------------

/** Metres of the path at the stations of the grid: 0 before the door, 1 to 7 a quarter turn apart, 8 on the loft. */
export const STATIONS:readonly number[]=[0,...[1,2,3,4,5,6,7].map(k=>TOWER.metres(90*k)),TOWER.length];
export const stationAt=(s:number):number=>STATIONS.reduce((best,at,k)=>k>0&&k<8&&Math.abs(at-s)<Math.abs(STATIONS[best]-s)?k:best,1);
/** The way up, or down, at station k: the four winds in turn. */
export const stairDir=(k:number,sense:1|-1):Direction=>((2+k+(sense>0?0:2))%4) as Direction;
const opposite=(d:Direction):Direction=>((d+2)%4) as Direction;

export interface TowerState{floor:number;x:number;y:number;dir:Direction;relief?:string;climb?:number}
/** Where the stair puts the party. */
export interface TowerPlace{x:number;y:number;dir:Direction;relief?:'loft'|'turris';climb?:number}

/** On the grid a step `moveDir` on the tower stair or through one of its doors: where it leads, why it does not go,
 * or null when it is none of the stair's business. `back`: stepping backwards, the face stays the other way. */
export function towerStep(s:TowerState,moveDir:Direction,back:boolean):TowerPlace|{bump:string}|null{
 if(s.floor!==PRECINCT)return null;
 const face=(d:Direction)=>back?opposite(d):d;
 if(s.relief!=='turris'){
  // on the loft the way down is west of the landing, and north of it too: who turns round walks the way he came
  const down=s.relief==='loft'&&moveDir===0;
  if(moveDir!==3&&!down||s.x!==TOWER_DOOR.x||s.y!==TOWER_DOOR.y||s.relief&&s.relief!=='loft')return null;
  const k=s.relief==='loft'?7:1;
  return {...TOWER_NEWEL,relief:'turris',climb:STATIONS[k],dir:face(stairDir(k,k===1?1:-1))};
 }
 const k=stationAt(s.climb??0),up=stairDir(k,1);
 const sense=moveDir===up?1:moveDir===opposite(up)?-1:0;
 if(!sense)return {bump:'Po točitých schodech se jde jen nahoru, nebo dolů.'};
 const n=k+sense;
 if(n>=8)return {...TOWER_LANDING,relief:'loft',dir:face(2)};
 if(n<=0)return {...TOWER_DOOR,dir:face(1)};
 return {...TOWER_NEWEL,relief:'turris',climb:STATIONS[n],dir:face(stairDir(n,sense))};
}

// ---- the free view: led along the path ------------------------------------------------------------------------------

/** One on the stair in the free view: metres of the path, which way W leads and whether a key is already held.
 * `slip` is how far from the path he stepped onto it and `skew` how far his face was off the way through the door;
 * both die away as he goes, so that he stands square to the stair by its first steps. */
export interface Climb{s:number;sense:1|-1;held:boolean;slip:{x:number;z:number};skew:number;target:number|null}

/** Is one at x,z (metres of the grounds) walking (hx, hz) into the door of the stair? Gives where on the path.
 * The door is walked into westward; on the loft also northward, at the end of the bridge. */
export function towerDoor(floor:number,relief:string|undefined,x:number,z:number,hx:number,hz:number,look=Math.atan2(hz,hx)):Climb|null{
 const way=Math.hypot(hx,hz),west=hx<=-.5*way,north=hz<=-.5*way;
 if(floor!==PRECINCT||!way||!west&&!north)return null;
 const px=x-CHURCH_AT.x,pz=z-CHURCH_AT.z;
 const below=west&&!relief&&px<7.15&&px>6.3&&pz>6.3&&pz<7.9;
 const above=relief==='loft'&&px>6.2&&pz>6.7&&(west&&px<7&&pz<8||north&&px<7.35&&pz<7.6);
 if(!below&&!above)return null;
 const s=below?TOWER.near(px,pz,0,2):TOWER.near(px,pz,TOWER.length-2,TOWER.length),p=TOWER.at(s);
 // one who backs in keeps his face to where he came from
 const back=Math.cos(look)*hx+Math.sin(look)*hz<0;
 return {s,sense:below?1:-1,held:true,slip:{x:px-p.x,z:pz-p.z},skew:turnBetween(p.yaw+(below===back?Math.PI:0),look),target:null};
}

/** One frame on the stair: `forward` is W less S, `look` where the eye is turned, `step` the metres the legs make.
 * Gives the new place, how far the path turned on the way and, at either end, which floor one has reached. */
export function climbStep(c:Climb,forward:number,look:number,step:number):
 {x:number;z:number;y:number;turn:number;tilt:number;done:'ground'|'loft'|null}{
 const was=TOWER.at(c.s);
 // which way W leads is settled as the key goes down: after that one may look back over the shoulder
 if(forward&&!c.held){const along=Math.cos(look-was.yaw);if(Math.abs(along)>.35)c.sense=along>0?1:-1;}
 c.held=forward!==0;
 let gone=0,done:'ground'|'loft'|null=null;
 if(forward){c.target=null;gone=forward*c.sense*step;}
 else if(c.target!==null){
  gone=Math.max(-step,Math.min(step,c.target-c.s));
  if(Math.abs(c.target-c.s)<=step)c.target=null;
 }
 c.s=Math.max(0,Math.min(TOWER.length,c.s+gone));
 if(c.s<=0&&gone<0)done='ground';
 if(c.s>=TOWER.length&&gone>0)done='loft';
 const fade=Math.exp(-Math.abs(gone)*4),settle=c.skew*(1-Math.exp(-Math.abs(gone)*2));
 c.slip.x*=fade;c.slip.z*=fade;c.skew-=settle;
 const p=TOWER.at(c.s);
 // the look goes round with the path and into its bend; whatever the player turned it by, it keeps
 const turn=turnBetween(was.yaw,p.yaw)+stairBend(c.s,c.sense)-stairBend(c.s-gone,c.sense)-settle;
 // the free view keeps its bars over the foot of the picture: it nods deeper than the grid does
 return {x:CHURCH_AT.x+p.x+c.slip.x,z:CHURCH_AT.z+p.z+c.slip.z,y:p.y,turn,tilt:stairNod(c.s,Math.cos(look+turn-p.yaw))*FREE_NOD,done};
}

// ---- the grid: the eye glides along the path ------------------------------------------------------------------------

/** On the grid the state jumps a quarter turn; this takes the eye there along the path. */
export class TowerTravel{
 private s:number|null=null;
 private look=0;
 private was:string|undefined;
 private first=true;
 /** Once a frame. Null when the eye is not on the stair. */
 step(state:{floor:number;relief?:string;climb?:number;dir:Direction},dt:number):{x:number;z:number;y:number;yaw:number;pitch:number}|null{
  const on=state.floor===PRECINCT&&state.relief==='turris';
  const came=this.was,first=this.first;
  this.was=state.floor===PRECINCT?state.relief:undefined;this.first=false;
  if(state.floor!==PRECINCT){this.s=null;return null;}
  if(!on&&this.s===null)return null;
  const target=on?state.climb??0:state.relief==='loft'?TOWER.length:0;
  const starting=this.s===null;
  if(starting)this.s=first?target:came==='loft'?TOWER.length:0;
  const most=Math.max(3.6,Math.abs(target-this.s!)*3)*dt;
  this.s=this.s!+Math.max(-most,Math.min(most,target-this.s!));
  const arrived=Math.abs(target-this.s)<1e-3;
  const p=towerPoint(this.s);
  // how far the face is turned from the way up, at the station one is going to
  const way=on?towerPoint(target).yaw:p.yaw;
  const want=turnBetween(way,DIR_TO_RAD[state.dir]);
  if(starting)this.look=want;
  else this.look+=turnBetween(this.look,want)*Math.min(1,dt*9);
  if(!on&&arrived&&Math.abs(turnBetween(this.look,want))<.02){this.s=null;return null;}
  const along=Math.cos(this.look);
  // the grid stands in the middle of the square before the door: the last metre leads there
  const middle=Math.max(0,1-this.s)*((TOWER_DOOR.y+.5)*S-(CHURCH_AT.z+FOOT_Z));
  return {...p,z:p.z+middle,yaw:p.yaw+this.look+stairBend(this.s,along),pitch:stairNod(this.s,along)};
 }
}

/** The light of the torch kept inside the shaft of the stair, in metres of the grounds; null when the eye is not in it. */
export function towerLamp(floor:number,relief:string|undefined,eye:{x:number;z:number},lamp:{x:number;z:number}):{x:number;z:number}|null{
 if(floor!==PRECINCT||relief!=='turris')return null;
 const cx=CHURCH_AT.x+NEWEL[0],cz=CHURCH_AT.z+NEWEL[1];
 if(Math.hypot(eye.x-cx,eye.z-cz)>1.7)return null;
 const r=Math.hypot(lamp.x-cx,lamp.z-cz),to=Math.max(.45,Math.min(1.55,r));
 return to===r||!r?null:{x:cx+(lamp.x-cx)*to/r,z:cz+(lamp.z-cz)*to/r};
}

// ---- from the nave: the pier beside the door --------------------------------------------------------------------------

/** A pier stands before the niche on its south side: who walks straight at the door from the nave would stop on it.
 * The way in runs north of it (FOOT_Z). This far east of the door, in metres of the plot, one is eased onto that way. */
const FUNNEL_FROM=7.15,FUNNEL_TO=10.8,FUNNEL_NORTH=6.6;
/** How far the body of one walking (hx, hz) into the niche is shifted across this frame, at most `step`, in metres of
 * the grounds; north is negative. 0 when he is not on his way into it. */
export function towerFunnel(floor:number,relief:string|undefined,x:number,z:number,hx:number,hz:number,step:number):number{
 if(floor!==PRECINCT||relief||hx>=-.5*Math.hypot(hx,hz))return 0;
 const px=x-CHURCH_AT.x,pz=z-CHURCH_AT.z;
 if(px<=FUNNEL_FROM||px>=FUNNEL_TO||pz<S*2||pz>=S*3)return 0;
 // one who aims past the door to the north is held to it as well, inside the square of the door only
 return pz>FOOT_Z?-Math.min(step,pz-FOOT_Z):pz<FUNNEL_NORTH?Math.min(step,FUNNEL_NORTH-pz):0;
}
/** The same for an arrow that walks a square: into the square before the door from the east it leads along that way,
 * not to the middle of the square. In metres of the grounds. */
export function towerArrow(floor:number,relief:string|undefined,from:{x:number;y:number},to:{x:number;y:number}):{x:number;z:number}|null{
 if(floor!==PRECINCT||relief||to.x!==TOWER_DOOR.x||to.y!==TOWER_DOOR.y||from.x!==TOWER_DOOR.x+1||from.y!==TOWER_DOOR.y)return null;
 return {x:(to.x+.5)*S,z:CHURCH_AT.z+FOOT_Z};
}
