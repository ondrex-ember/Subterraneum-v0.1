/** Golden: what any tower, gallery or roof needs. A flight is a spiral path (spiral.ts) between two floors, a floor is
 * a level laid over squares of the ground. Metres of whatever site the caller owns, and no site of its own.
 * Plain rules: no drawing and no changes of the state. The church tower (churchTower.ts) is built of these. */
import {turnBetween,type Spiral} from './spiral';
import type {Direction} from './types';

/** x0,x1,z0,z1 */
export type Rect=readonly [number,number,number,number];

export const inRect=([x0,x1,z0,z1]:Rect,x:number,z:number):boolean=>x>x0&&x<x1&&z>z0&&z<z1;

/** The nearest point of x,z that lies in one of the rectangles. Rectangles that should join must overlap. */
export function clampToRects(rects:readonly Rect[],x:number,z:number):{x:number;z:number}{
 let best={x,z},far=Infinity;
 for(const [x0,x1,z0,z1] of rects){
  const q={x:Math.min(x1,Math.max(x0,x)),z:Math.min(z1,Math.max(z0,z))},d=Math.hypot(q.x-x,q.z-z);
  if(d<far){far=d;best=q;}
  if(!d)break;
 }
 return best;
}

/** The nearest of the four winds to a yaw (east 0, south a quarter turn). */
export const cardinal=(yaw:number):Direction=>(((Math.round(yaw/(Math.PI/2))+1)%4+4)%4) as Direction;

// ---- stations of the grid -------------------------------------------------------------------------------------------

/** Metres of the path where the grid stops: the floor below, the given angles of the arc, the floor above. */
export const stationsAt=(path:Spiral,degs:readonly number[]):readonly number[]=>[0,...degs.map(d=>path.metres(d)),path.length];
/** The station on the stair (never one of the two floors) nearest to `s`. */
export const nearestStation=(stations:readonly number[],s:number):number=>
 stations.reduce((best,at,k)=>k>0&&k<stations.length-1&&Math.abs(at-s)<Math.abs(stations[best]-s)?k:best,1);
/** The way one faces at station k going up (1) or down (-1). */
export const stationDir=(path:Spiral,stations:readonly number[],k:number,sense:1|-1):Direction=>
 cardinal(path.at(stations[k]).yaw+(sense>0?0:Math.PI));

// ---- where the eye turns of itself inside the shaft -----------------------------------------------------------------

/** Looking straight along the path one has the wall a step ahead, so the look goes into the bend, towards the newel,
 * and down at the treads: a little on the way up, more on the way down. `along` is 1 facing up the stair, -1 facing
 * down, 0 across it. Nothing of it at the two ends. */
const BEND=.55,TILT_UP=.2,TILT_DOWN=.62,FREE_NOD=1.4;
const within=(s:number,length:number):number=>Math.max(0,Math.min(1,(s-1.4)/1.2,(length-1.4-s)/1.2));
export const bendAt=(s:number,along:number,length:number):number=>along*BEND*within(s,length);
export const nodAt=(s:number,along:number,length:number):number=>-within(s,length)*Math.abs(along)*(along>0?TILT_UP:TILT_DOWN);

// ---- the free view: led along the path ------------------------------------------------------------------------------

/** One on a flight in the free view: metres of the path, which way W leads and whether a key is already held.
 * `slip` is how far from the path he stepped onto it and `skew` how far his face was off the way through the door;
 * both die away as he goes, so that he stands square to the stair by its first steps. */
export interface Lead{s:number;sense:1|-1;held:boolean;slip:{x:number;z:number};skew:number;target:number|null}

/** Steps onto the path near one of its ends, walking (hx, hz) with the eye turned to `look`. */
export function leadFrom(path:Spiral,end:'lower'|'upper',x:number,z:number,hx:number,hz:number,look:number):Lead{
 const below=end==='lower';
 const s=below?path.near(x,z,0,2):path.near(x,z,path.length-2,path.length),p=path.at(s);
 // one who backs in keeps his face to where he came from
 const back=Math.cos(look)*hx+Math.sin(look)*hz<0;
 return {s,sense:below?1:-1,held:true,slip:{x:x-p.x,z:z-p.z},skew:turnBetween(p.yaw+(below===back?Math.PI:0),look),target:null};
}

/** One frame on a flight: `forward` is W less S, `look` where the eye is turned, `step` the metres the legs make.
 * Gives the new place, how far the path turned on the way and which end, if any, one has reached. */
export function leadStep(path:Spiral,c:Lead,forward:number,look:number,step:number):
 {x:number;z:number;y:number;turn:number;tilt:number;end:'lower'|'upper'|null}{
 const was=path.at(c.s);
 // which way W leads is settled as the key goes down: after that one may look back over the shoulder
 if(forward&&!c.held){const along=Math.cos(look-was.yaw);if(Math.abs(along)>.35)c.sense=along>0?1:-1;}
 c.held=forward!==0;
 let gone=0,end:'lower'|'upper'|null=null;
 if(forward){c.target=null;gone=forward*c.sense*step;}
 else if(c.target!==null){
  gone=Math.max(-step,Math.min(step,c.target-c.s));
  if(Math.abs(c.target-c.s)<=step)c.target=null;
 }
 c.s=Math.max(0,Math.min(path.length,c.s+gone));
 if(c.s<=0&&gone<0)end='lower';
 if(c.s>=path.length&&gone>0)end='upper';
 const fade=Math.exp(-Math.abs(gone)*4),settle=c.skew*(1-Math.exp(-Math.abs(gone)*2));
 c.slip.x*=fade;c.slip.z*=fade;c.skew-=settle;
 const p=path.at(c.s);
 // the look goes round with the path and into its bend; whatever the player turned it by, it keeps
 const turn=turnBetween(was.yaw,p.yaw)+bendAt(c.s,c.sense,path.length)-bendAt(c.s-gone,c.sense,path.length)-settle;
 // the free view keeps its bars over the foot of the picture: it nods deeper than the grid does
 return {x:p.x+c.slip.x,z:p.z+c.slip.z,y:p.y,turn,tilt:nodAt(c.s,Math.cos(look+turn-p.yaw),path.length)*FREE_NOD,end};
}
