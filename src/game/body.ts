/** The body of the free view: how high the feet are, and what gravity, a step, a ledge and a beam do to them.
 * Metres and seconds. Plain arithmetic, no drawing and no changes of the state. Where one stands across is
 * the business of freeLook; this takes that point and says how high.
 *
 * Heights are counted from the ground underfoot (ground.terrainHeight), which is 0 here: banks, ice and the
 * levels of the cave stay the business of whoever draws the view, and this is added on top of them. */
import {blockedBy,ceilingAt,supportAt,type Solid} from './ground';

export const GRAVITY=9.81;
/** How high the feet get in a jump. */
export const JUMP_APEX=.55;
export const JUMP_SPEED=Math.sqrt(2*GRAVITY*JUMP_APEX);
/** A rise walked up without a hop, and a drop walked down without a fall. */
export const STEP_UP=.30,STEP_DOWN=.35;
/** A ledge too high to land on, still low enough to pull oneself onto, and how long that takes. */
export const MANTLE_MAX=.90,MANTLE_SEC=.22;
/** A jump pressed just after an edge was left, or a moment before the feet are ready again, is still taken. */
export const COYOTE_SEC=.10,BUFFER_SEC=.12;
export const BODY_HEIGHT=1.62,BODY_R=.35,FOOT_R=.1,HEAD_R=.2;
/** In the air a top this little above the feet is still got onto. */
export const AIR_STEP=.1;
/** No step of the reckoning is longer, so that 30 and 144 pictures a second jump alike. */
export const SUBSTEP=1/120;
const SOFTEN_SEC=.08;

export interface Body{
 y:number;vy:number;
 grounded:boolean;
 /** Stands on a block, not on the ground. */
 onSolid:boolean;
 coyote:number;
 mantle:{from:number;to:number;t:number}|null;
 /** Metres the eye still lags behind the feet after a step. */
 soften:number;
}
export const standing=(y=0):Body=>({y,vy:0,grounded:true,onSolid:false,coyote:0,mantle:null,soften:0});
/** Where the eye counts the feet to be. */
export const eyeFeet=(b:Body):number=>b.y+b.soften;
/** Off the plain ground: then the eye goes by the body and not by the ground under it. */
export const aloft=(b:Body):boolean=>!b.grounded||b.onSolid||!!b.mantle||Math.abs(b.soften)>.004;
export const canJump=(b:Body):boolean=>!b.mantle&&(b.grounded||b.coyote>0);

export function jumpBody(b:Body):boolean{
 if(!canJump(b))return false;
 b.vy=JUMP_SPEED;b.grounded=false;b.onSolid=false;b.coyote=0;
 return true;
}
export function mantleBody(b:Body,top:number):void{
 b.mantle={from:b.y,to:top,t:0};b.vy=0;b.grounded=false;b.onSolid=false;b.coyote=0;
}

/** One step of at most SUBSTEP at x,z. Gives the speed of the impact when the feet strike after a flight.
 * `catches` is the highest top a leap under way may come down on, even if the feet passed its edge low. */
export function stepBody(b:Body,solids:readonly Solid[],x:number,z:number,h:number,catches=-Infinity):number|null{
 b.soften*=Math.exp(-h/SOFTEN_SEC);
 const m=b.mantle;
 if(m){
  m.t+=h;
  const k=Math.min(1,m.t/MANTLE_SEC);
  b.y=m.from+(m.to-m.from)*k*k*(3-2*k);
  if(k>=1){b.mantle=null;b.grounded=true;b.onSolid=true;}
  return null;
 }
 if(b.grounded){
  const s=supportAt(solids,0,x,z,b.y+STEP_UP*2,FOOT_R);
  if(!s.solid&&!b.onSolid){b.y=s.y;return null;}
  const d=s.y-b.y;
  if(d<-STEP_DOWN){b.grounded=false;b.onSolid=false;b.vy=0;b.coyote=COYOTE_SEC;return null;}
  b.y=s.y;b.onSolid=s.solid;b.soften-=d;
  return null;
 }
 b.coyote=Math.max(0,b.coyote-h);
 const before=b.y;
 b.y+=b.vy*h-GRAVITY*h*h/2;b.vy-=GRAVITY*h;
 const roof=ceilingAt(solids,x,z,before+BODY_HEIGHT,HEAD_R);
 if(b.y+BODY_HEIGHT>roof){b.y=roof-BODY_HEIGHT;b.vy=Math.min(0,b.vy);}
 if(b.vy>0)return null;
 const s=supportAt(solids,0,x,z,Math.max(before+AIR_STEP,catches),FOOT_R);
 if(b.y>s.y)return null;
 const hit=-b.vy;
 if(s.y>before)b.soften-=s.y-before;
 b.y=s.y;b.vy=0;b.grounded=true;b.onSolid=s.solid;b.coyote=0;
 return hit;
}

/** How a frame of `dt` seconds is cut into steps. */
export function substeps(dt:number):{n:number;h:number}{
 const n=Math.max(0,Math.ceil(dt/SUBSTEP-1e-9));
 return {n,h:n?dt/n:0};
}
/** A frame of standing, walking or falling at x,z. Gives the hardest impact of the frame. */
export function settle(b:Body,solids:readonly Solid[],x:number,z:number,dt:number):number|null{
 const {n,h}=substeps(dt);
 let hit:number|null=null;
 for(let i=0;i<n;i++){const v=stepBody(b,solids,x,z,h);if(v!==null)hit=Math.max(hit??0,v);}
 return hit;
}

/** How long the knees take a landing, and how far the eyes give way, `t` seconds after feet struck at `impact`. */
export const SINK_SEC=.24;
export const landingSink=(impact:number,t:number):number=>
 t>=SINK_SEC?0:Math.min(.12,Math.max(0,impact-2)*.035)*Math.sin(Math.PI*t/SINK_SEC);

/** Is a move across stopped by the side of a block? `reach` is the highest top a leap under way is going over. */
export function stops(b:Body,solids:readonly Solid[],fromX:number,fromZ:number,toX:number,toZ:number,reach=-Infinity):boolean{
 if(!solids.length)return false;
 // a walker part way up a flight stands on what is under him now, not on what he stood on a picture ago,
 // and steps up onto what the foot comes down on before anything further can stop him
 let feet=b.y;
 if(b.grounded){
  feet=Math.max(feet,supportAt(solids,0,fromX,fromZ,feet+STEP_UP*2,FOOT_R).y);
  feet=Math.max(feet,supportAt(solids,0,toX,toZ,feet+STEP_UP,FOOT_R).y);
 }
 const over=Math.max(reach,feet+(b.grounded?STEP_UP:AIR_STEP));
 return blockedBy(solids,fromX,fromZ,toX,toZ,over,feet+BODY_HEIGHT,BODY_R);
}
