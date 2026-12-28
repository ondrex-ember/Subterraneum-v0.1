/** A jump of the free view: how far it carries, onto what, and the way there. Points across are squares of
 * the floor, everything else metres and seconds. Plain arithmetic, no drawing and no changes of the state. */
import {supportAt,type Solid} from './ground';
import {BODY_R,FOOT_R,GRAVITY,JUMP_APEX,JUMP_SPEED,MANTLE_MAX,MANTLE_SEC,STEP_UP,jumpBody,mantleBody,stepBody,substeps,type Body} from './body';
import {TILE_METERS as S} from './world/coords';

/** A ledge this much above the take-off is landed on; a higher one is taken with the hands. */
export const LAND_MAX=JUMP_APEX-.04;
const APEX_SEC=JUMP_SPEED/GRAVITY,LOOK=.04;

/** Seconds in the air until the feet are `rise` metres above where they left the ground. */
export const airTime=(rise:number):number=>(JUMP_SPEED+Math.sqrt(Math.max(0,JUMP_SPEED*JUMP_SPEED-2*GRAVITY*rise)))/GRAVITY;

export interface Leap{
 /** Take-off and the direction, a unit vector. */
 x:number;y:number;dx:number;dy:number;
 /** Metres across: the whole way, the way made so far, and metres a second. */
 len:number;go:number;speed:number;
 /** Seconds since the take-off. */
 t:number;
 /** Feet at the take-off, and the highest top the leap goes over. */
 from:number;reach:number;
 mantle?:{at:number;to:number;top:number;begun:boolean};
}

/** `len` is how far the jump would carry on open ground, in squares (cracks.jumpLength). Only a ledge ahead
 * changes it: the jump then ends on the ledge, or with the hands on it, or short of what is too high. */
export function planLeap(x:number,y:number,dx:number,dy:number,len:number,from:number,solids:readonly Solid[]):Leap{
 const open=len*S,leap:Leap={x,y,dx,dy,len:open,go:0,speed:open/airTime(0),t:0,from,reach:from};
 if(!solids.length)return leap;
 // what stands on the ground; a beam overhead is no ledge
 const standing=solids.filter(o=>o.bottom===undefined||o.bottom<from+STEP_UP);
 const heightAt=(d:number)=>supportAt(standing,0,x*S+dx*d,y*S+dy*d,Infinity,FOOT_R).y;
 let last=heightAt(0),target:number|undefined;
 for(let d=LOOK;d<=open+BODY_R+1e-9;d+=LOOK){
  const h=heightAt(d),rise=h-last,face=d+FOOT_R;
  if(h-from>LAND_MAX){
   if(rise>STEP_UP&&h-from<=MANTLE_MAX){
    const at=Math.max(0,face-.2);
    return {...leap,len:at,speed:at/APEX_SEC,reach:h,mantle:{at,to:face+BODY_R,top:h,begun:false}};
   }
   target=Math.max(0,d-(BODY_R-FOOT_R)-.01);
   break;
  }
  if(rise>STEP_UP&&d<=open){target=Math.min(d+BODY_R,Math.max(open,d+.12));break;}
  last=h;
 }
 const end=target??open,climb=heightAt(end)-from;
 leap.reach=from+LAND_MAX;
 if(climb>.02){leap.len=end;leap.speed=end/airTime(climb);}
 else if(target!==undefined){leap.len=end;leap.speed=end/airTime(0);}
 return leap;
}

/** May the body move from one point to another on its way? `over` is true past the planned end. */
export type LeapWall=(fromX:number,fromY:number,toX:number,toY:number,over:boolean)=>boolean;

/** One frame of the leap; moves `pos` and the body. `done` once the feet are down. */
export function stepLeap(leap:Leap,body:Body,pos:{x:number;y:number},solids:readonly Solid[],dt:number,wall:LeapWall):{done:boolean;impact:number}{
 const {n,h}=substeps(dt);
 for(let i=0;i<n;i++){
  const m=leap.mantle;
  let go=leap.go,over=false;
  if(body.mantle&&m){
   go=m.at+(m.to-m.at)*Math.min(1,body.mantle.t/MANTLE_SEC);
  }else{
   leap.t+=h;
   // a jump off a block goes on as it went until the feet find something
   const far=leap.speed*leap.t;
   over=far>leap.len&&!m&&leap.from>.05;
   go=over?far:Math.min(leap.len,far);
  }
  if(go!==leap.go){
   const nx=leap.x+leap.dx*go/S,ny=leap.y+leap.dy*go/S;
   if(!wall(pos.x,pos.y,nx,ny,over)){pos.x=nx;pos.y=ny;}
   leap.go=go;
  }
  if(m&&!m.begun&&leap.t>=APEX_SEC){
   // the hands take hold only if the way led to the edge; something may have stopped it short
   if(Math.hypot(pos.x-leap.x-leap.dx*m.at/S,pos.y-leap.y-leap.dy*m.at/S)*S<.3){m.begun=true;mantleBody(body,m.top);continue;}
   leap.mantle=undefined;leap.len=leap.go;leap.reach=leap.from+LAND_MAX;
  }
  const hit=stepBody(body,solids,pos.x*S,pos.y*S,h,leap.mantle?-Infinity:leap.reach);
  if(hit!==null)return {done:true,impact:hit};
  if(m?.begun&&body.grounded)return {done:true,impact:0};
 }
 return {done:false,impact:0};
}

/** Take off: the body leaves the ground and the way ahead is laid. Nothing when the feet have no purchase. */
export function takeOff(body:Body,x:number,y:number,dx:number,dy:number,len:number,solids:readonly Solid[]):Leap|null{
 const from=body.y;
 return jumpBody(body)?planLeap(x,y,dx,dy,len,from,solids):null;
}
