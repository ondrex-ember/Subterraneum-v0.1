/** Visual-only biped motion. A step is an interpolation between TWO planted stances:
 * the support boot keeps its world position and yaw; only the swing boot travels.
 * No game coordinates or combat state are written. */
import type {GameState} from './types';
import {ContinuousGait} from './continuousGait';
import {awarenessOf} from './enemyRoaming';

const TAU=Math.PI*2;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const ease=(t:number)=>t*t*(3-2*t);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const mixAngle=(a:number,b:number,t:number)=>a+angleDelta(a,b)*t;
const S=1.82/361;
// Must match the ankle pivots of SmugglerVitModel. +Z is the actor's front.
export const VIT_ANKLE_HEIGHT=30*S;
export const VIT_FEET=[{x:(141-192)*S,z:0},{x:(232-192)*S,z:2*S}] as const;
export type VitFoot={x:number;z:number;yaw:number;lift:number;pitch:number};
export type VitGroundPose={x:number;z:number;yaw:number;feet:[VitFoot,VitFoot];motion:'idle'|'walk'|'turn';phase:number;swing:0|1;pace:number;stride:number};
export type VitFootfall={foot:VitFoot;kind:'walk'|'turn'};
type Stance={x:number;z:number;yaw:number;feet:[VitFoot,VitFoot]};
type Step={from:Stance;to:Stance;kind:'walk'|'turn';swing:0|1;seconds:number;stride:number;first:boolean;last:boolean};

const footAt=(x:number,z:number,yaw:number,i:0|1):VitFoot=>{
 const f=VIT_FEET[i],c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:x+f.x*c+f.z*s,z:z-f.x*s+f.z*c,yaw,lift:0,pitch:0};
};
export function vitStanding(x=0,z=0,yaw=0):VitGroundPose{
 return {x,z,yaw,feet:[footAt(x,z,yaw,0),footAt(x,z,yaw,1)],motion:'idle',phase:0,swing:0,pace:0,stride:0};
}
/** One opening attack may already have been resolved on the same turn as a
 * three-metre approach. Delay its PRESENTATION so the boots sound first.
 * The turn, HP, dice and save still commit synchronously. */
export function vitApproachDelay(before:GameState,after:GameState,visual:boolean):number{
 if(!visual||before.floor!==after.floor||before.activeEnemyId==='smuggler_vit'||after.activeEnemyId!=='smuggler_vit')return 0;
 const a=before.enemies.find(e=>e.id==='smuggler_vit'),b=after.enemies.find(e=>e.id==='smuggler_vit');
 if(!a||!b||b.defeated)return 0;
 const dx=b.x-a.x,dz=b.y-a.y,step=Math.abs(dx)+Math.abs(dz);
 const start=Math.PI-awarenessOf(a,before).facing*Math.PI/2,end=Math.atan2(after.x-b.x,after.y-b.y);
 const turnSeconds=(from:number,to:number)=>{const d=Math.abs(angleDelta(from,to));return d<.018?0:Math.max(2,Math.ceil(d/(Math.PI/4))+1)*.19;};
 if(step!==1)return step===0?turnSeconds(start,end)/1.3:0;
 const heading=Math.atan2(dx,dz);
 const count=Math.ceil(3/.45)+1;
 const seconds=.33+(count-2)*.225+turnSeconds(start,heading)+turnSeconds(heading,end);
 return seconds/1.3+.045;
}
const STANCE=(p:VitGroundPose):Stance=>({x:p.x,z:p.z,yaw:p.yaw,feet:p.feet});
/** A turn uses actual fixed-foot pivots, not yaw-only interpolation. A tile walk uses
 * shorter first/last steps, so both boots finish on the ground at the logical tile. */
export class VitLocomotion {
 private current:Stance=STANCE(vitStanding());
 private steps:Step[]=[];
 private footfalls:VitFootfall[]=[];
 private clock=0;
 private elapsed=0;
 private initialized=false;
 private targetX=0;private targetZ=0;
 private nextFoot:0|1=0;
 private sample:VitGroundPose=vitStanding();
 private continuous=new ContinuousGait(VIT_FEET.map(f=>[f.x,f.z] as const),[[0],[1]],.37,.13);private rt=false;

 private reset(x:number,z:number,yaw:number,time:number){
  this.initialized=true;this.clock=time;this.elapsed=0;this.steps=[];this.footfalls=[];
  this.targetX=x;this.targetZ=z;this.current=STANCE(vitStanding(x,z,yaw));
  this.sample=vitStanding(x,z,yaw);
  return this.sample;
 }
 resetVisual(){this.initialized=false;this.steps=[];this.footfalls=[];this.rt=false;this.continuous.reset();}
 drainFootfalls(){const result=this.footfalls;this.footfalls=[];return result;}
 private tail(){return this.steps.length?this.steps[this.steps.length-1].to:this.current;}
 private addTurn(goal:number){
  const origin=this.tail(),d=angleDelta(origin.yaw,goal);
  if(Math.abs(d)<.018)return;
  // 45-degree (or smaller) boot placements, including a closing step.
  const n=Math.max(2,Math.ceil(Math.abs(d)/(Math.PI/4))+1),unit=d/(n-1);
  let from=origin;
  // First move the foot on the outside of the turn; alternate thereafter.
  let swing:0|1=d>0?0:1;
  for(let i=0;i<n;i++){
   const yaw=origin.yaw+unit*Math.min(n-1,i+.5);
   const landYaw=origin.yaw+unit*Math.min(n-1,i+1);
   const feet:[VitFoot,VitFoot]=[from.feet[0],from.feet[1]];
   feet[swing]=footAt(origin.x,origin.z,landYaw,swing);
   const to:Stance={x:origin.x,z:origin.z,yaw,feet};
   this.steps.push({from,to,kind:'turn',swing,seconds:.19,stride:Math.abs(unit),first:i===0,last:i===n-1});
   from=to;swing=swing===0?1:0;
  }
  this.nextFoot=swing;
 }
 private addWalk(x:number,z:number){
  const previous=this.tail(),dx=x-previous.x,dz=z-previous.z;
  const distance=Math.hypot(dx,dz);if(distance<.004)return;
  this.addTurn(Math.atan2(dx,dz));
  const origin=this.tail(),n=Math.max(2,Math.ceil(distance/.45)+1),step=distance/(n-1);
  const ux=dx/distance,uz=dz/distance;
  let from=origin,swing=this.nextFoot;
  for(let i=0;i<n;i++){
   const body=Math.min(distance,(i+.5)*step),land=Math.min(distance,(i+1)*step);
   const bx=origin.x+ux*body,bz=origin.z+uz*body;
   const feet:[VitFoot,VitFoot]=[from.feet[0],from.feet[1]];
   feet[swing]=footAt(origin.x+ux*land,origin.z+uz*land,origin.yaw,swing);
   const to:Stance={x:bx,z:bz,yaw:origin.yaw,feet};
   // About 1.5 m/s, with a shorter gathering step at each endpoint.
   const seconds=(i===0||i===n-1)?.165:.225;
   this.steps.push({from,to,kind:'walk',swing,seconds,stride:step,first:i===0,last:i===n-1});
   from=to;swing=swing===0?1:0;
  }
  this.nextFoot=swing;
 }
 updateContinuous(time:number,x:number,z:number,yaw:number):VitGroundPose{
  if(!this.rt){this.resetVisual();this.rt=true;}
  const g=this.continuous.update(time,x,z,yaw,(foot,_i,kind)=>this.footfalls.push({foot,kind}));
  return {...g,feet:g.feet as [VitFoot,VitFoot],swing:g.pair as 0|1,stride:.37};
 }
 update(time:number,x:number,z:number,facing:number,engaged=false):VitGroundPose{
  if(this.rt)this.resetVisual();
  if(!this.initialized||time<this.clock)return this.reset(x,z,facing,time);
  // A true relocation (new scene, restored save, teleport) is not a walk through walls.
  const dx=x-this.targetX,dz=z-this.targetZ,shift=Math.hypot(dx,dz);
  if(shift>.003){
   if(Math.abs(shift-3)>.02||Math.abs(dx)>.01&&Math.abs(dz)>.01)
    return this.reset(x,z,facing,time);
   this.addWalk(x,z);this.targetX=x;this.targetZ=z;
  }
  const elapsed=clamp(time-this.clock,0,.15);this.clock=time;
  // Rapid input can leave several already committed steps queued. Keep their corners
  // rather than cutting diagonally; modest visual catch-up never changes the engine.
  let dt=elapsed*(this.steps.length>16?1.95:this.steps.length>9?1.5:engaged?1.3:1);
  if(!this.steps.length)this.addTurn(facing);
  while(this.steps.length&&dt>0){
   const s=this.steps[0],remaining=s.seconds-this.elapsed;
   if(dt>=remaining-1e-8){
    dt-=remaining;this.current=s.to;this.footfalls.push({foot:s.to.feet[s.swing],kind:s.kind});this.steps.shift();this.elapsed=0;
    if(!this.steps.length)this.addTurn(facing);
   }else{this.elapsed+=dt;dt=0;}
  }
  if(!this.steps.length){
   // Both final placements are ground contacts, not a return-to-idle teleport.
   this.sample={...this.current,motion:'idle',phase:0,pace:0,stride:0,swing:this.nextFoot};
   return this.sample;
  }
  const s=this.steps[0],t=clamp(this.elapsed/s.seconds,0,1),k=ease(t),lift=Math.sin(t*Math.PI);
  const feet:[VitFoot,VitFoot]=[s.from.feet[0],s.from.feet[1]];
  const a=s.from.feet[s.swing],b=s.to.feet[s.swing];
  feet[s.swing]={x:mix(a.x,b.x,k),z:mix(a.z,b.z,k),yaw:mixAngle(a.yaw,b.yaw,k),
   lift:(s.kind==='walk'?.112:.085)*Math.pow(lift,1.15),pitch:s.kind==='walk'?.14*Math.sin(t*TAU)*lift:0};
  const travel=s.kind==='turn'?k:t;
  const pace=(s.first?ease(t):1)*(s.last?1-ease(t):1);
  this.sample={x:mix(s.from.x,s.to.x,travel),z:mix(s.from.z,s.to.z,travel),yaw:mixAngle(s.from.yaw,s.to.yaw,travel),
   feet,motion:s.kind,phase:t,swing:s.swing,pace,stride:s.stride};
  return this.sample;
 }
}
