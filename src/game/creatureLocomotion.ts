/** Shared renderer-only gait: continuous positions in real time, visual tile
 * transitions in turn-based mode. Never modifies simulation or saved data. */
import type {ActorContact} from './bestiaryLocomotion';
import {angleDelta,clamp} from './enemyModelArt';
export type CreatureGround={x:number;z:number;yaw:number;motion:'idle'|'walk'|'turn';phase:number;pace:number};
export const standing=(x=0,z=0,yaw=0):CreatureGround=>({x,z,yaw,motion:'idle',phase:0,pace:0});
export class CreatureLocomotion{
 private g=standing();private ready=false;private t=0;private lastX=0;private lastZ=0;private phase=0;private events:ActorContact[]=[];private realtime=false;
 constructor(private id:string,private kind:ActorContact['kind'],private stride=.52,private speed=2.8){}
 resetVisual(){this.ready=false;this.events=[];}
 drainContacts(){const out=this.events;this.events=[];return out;}
 update(t:number,x:number,z:number,yaw:number,engaged=false,realtime=false):CreatureGround{
  if(!this.ready||t<this.t||this.realtime!==realtime||Math.hypot(x-this.lastX,z-this.lastZ)>(realtime?1.5:3.1)){
   this.ready=true;this.realtime=realtime;this.t=t;this.lastX=x;this.lastZ=z;this.phase=0;return this.g=standing(x,z,yaw);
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
  if(move&&Math.floor(this.phase)>Math.floor(old))this.events.push({enemyId:this.id,x:nx,z:nz,motion:step>.0008?'walk':'turn',kind:this.kind});
  const pace=move?clamp(metric/Math.max(dt,.001)*.48,.23,1):Math.max(0,this.g.pace-dt*7);
  return this.g={x:nx,z:nz,yaw:ny,motion:move?(step>.0008?'walk':'turn'):'idle',phase:this.phase%1,pace};
 }
}
