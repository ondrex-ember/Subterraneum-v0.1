/** Shared renderer-only gait: continuous positions in real time, visual tile
 * transitions in turn-based mode. Never modifies simulation or saved data.
 * Animals with a `GaitStyle` keep their feet where they put them: paws step in
 * diagonal pairs, a toad crouches, leaps and lands. */
import type {ActorContact} from './bestiaryLocomotion';
import {ContinuousGait,type ContinuousFoot} from './continuousGait';
import {angleDelta,clamp} from './enemyModelArt';
/** `u` is the flight of one leap (0 take-off, 1 touch-down), `load` the crouch before it. */
export type Hop={u:number;load:number;height:number};
export type CreatureGround={x:number;z:number;yaw:number;motion:'idle'|'walk'|'turn';phase:number;pace:number;feet?:ContinuousFoot[];hop?:Hop};
export type GaitStyle=
 |{kind:'paws';rest:[number,number][];step:number;maxStep:number;lift:number}
 |{kind:'hop';length:number;height:number};
export const standing=(x=0,z=0,yaw=0):CreatureGround=>({x,z,yaw,motion:'idle',phase:0,pace:0});
const CROUCH=.28;
type Leap={x:number;z:number;yaw:number;phase:number};
export class CreatureLocomotion{
 private g=standing();private ready=false;private t=0;private lastX=0;private lastZ=0;private phase=0;private events:ActorContact[]=[];private realtime=false;
 private paws?:ContinuousGait;private leap?:Leap;private seen={x:0,z:0,yaw:0};
 constructor(private id:string,private kind:ActorContact['kind'],private stride=.52,private speed=2.8,private style?:GaitStyle){
  if(style?.kind==='paws')this.paws=new ContinuousGait(style.rest,[[0,3],[1,2]],style.step,style.lift,{max:style.maxStep,at:1.1});
 }
 resetVisual(){this.ready=false;this.events=[];this.paws?.reset();this.leap=undefined;}
 drainContacts(){const out=this.events;this.events=[];return out;}
 private land(x:number,z:number,motion:'walk'|'turn'){this.events.push({enemyId:this.id,x,z,motion,kind:this.kind});}
 update(t:number,x:number,z:number,yaw:number,engaged=false,realtime=false):CreatureGround{
  if(!this.ready||t<this.t||this.realtime!==realtime||Math.hypot(x-this.lastX,z-this.lastZ)>(realtime?1.5:3.1)){
   this.ready=true;this.realtime=realtime;this.t=t;this.lastX=x;this.lastZ=z;this.phase=0;this.g=standing(x,z,yaw);
   this.paws?.reset();this.leap=undefined;this.seen={x,z,yaw};
   return this.dress(t,0);
  }
  this.lastX=x;this.lastZ=z;const dt=clamp(t-this.t,0,.12);this.t=t;
  const dx=x-this.g.x,dz=z-this.g.z,d=Math.hypot(dx,dz);
  const step=realtime?d:Math.min(d,dt*this.speed*(engaged?1.30:1));
  const nx=d>.0001?this.g.x+dx/d*step:x,nz=d>.0001?this.g.z+dz/d*step:z;
  const targetYaw=!realtime&&d>.025?Math.atan2(dx,dz):yaw,dy=angleDelta(this.g.yaw,targetYaw),rot=clamp(dy,-dt*7,dt*7);
  const ny=this.g.yaw+rot,metric=step+Math.abs(rot)*.20,move=metric>.0008;
  const old=this.phase;
  if(move)this.phase+=metric/this.stride;
  else this.phase=Math.ceil(this.phase-1e-6);
  if(!this.style&&move&&Math.floor(this.phase)>Math.floor(old))this.land(nx,nz,step>.0008?'walk':'turn');
  const pace=move?clamp(metric/Math.max(dt,.001)*.48,.23,1):Math.max(0,this.g.pace-dt*7);
  this.g={x:nx,z:nz,yaw:ny,motion:move?(step>.0008?'walk':'turn'):'idle',phase:this.phase%1,pace};
  return this.dress(t,dt,dx,dz,step);
 }
 /** The visible body: the followed position, plus planted paws or a leap. */
 private dress(t:number,dt:number,dx=0,dz=0,travelled=0):CreatureGround{
  const g=this.g,style=this.style;
  if(!style)return g;
  if(style.kind==='paws'){
   const s=this.paws!.update(t,g.x,g.z,g.yaw,(foot,i,motion)=>{if(i===0||i===1)this.land(foot.x,foot.z,motion);});
   // `motion` stays the body's: the last paw settling must not hold back a blow.
   return {...g,yaw:s.yaw,feet:s.feet,phase:s.phase,pace:s.motion==='idle'?0:s.pace};
  }
  return this.hopping(style,dt,dx,dz,travelled);
 }
 private hopping(style:Extract<GaitStyle,{kind:'hop'}>,dt:number,dx:number,dz:number,travelled:number):CreatureGround{
  const g=this.g,seen=this.seen;
  const off=Math.hypot(g.x-seen.x,g.z-seen.z),turn=angleDelta(seen.yaw,g.yaw);
  if(!this.leap&&dt>0&&(off>.02||Math.abs(turn)>.09))this.leap={...seen,phase:0};
  const leap=this.leap;
  if(!leap)return {...g,x:seen.x,z:seen.z,yaw:seen.yaw,motion:'idle',phase:0,pace:0,hop:{u:0,load:0,height:0}};
  // Distance drives the leap; a short one still finishes in under half a second.
  leap.phase=Math.min(1,leap.phase+Math.max(travelled/style.length,dt/.46));
  const u=clamp((leap.phase-CROUCH)/(1-CROUCH)),k=u*u*(3-2*u),d=Math.hypot(dx,dz);
  // Aim where the body will be at touch-down, so the leap never lags behind.
  const ahead=travelled>.0005&&d>.0005?(1-leap.phase)*style.length:0;
  const tx=g.x+(ahead?dx/d*ahead:0),tz=g.z+(ahead?dz/d*ahead:0);
  seen.x=leap.x+(tx-leap.x)*k;seen.z=leap.z+(tz-leap.z)*k;seen.yaw=leap.yaw+angleDelta(leap.yaw,g.yaw)*k;
  const span=clamp(Math.hypot(tx-leap.x,tz-leap.z)/style.length+.25,.3,1);
  const hop:Hop={u,load:leap.phase<CROUCH?Math.sin(leap.phase/CROUCH*Math.PI):0,height:style.height*span*Math.sin(u*Math.PI)};
  if(leap.phase>=1){this.leap=undefined;this.land(seen.x,seen.z,off>.02?'walk':'turn');}
  return {...g,x:seen.x,z:seen.z,yaw:seen.yaw,motion:'walk',phase:leap.phase,pace:1,hop};
 }
}
