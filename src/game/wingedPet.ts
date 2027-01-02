import {Matrix4,Quaternion,Vector3} from 'three';
import {createFlyMotion,stepFly,toggleFlySnap,type FlyWorld,type FlyMotion} from './muscaMotion';
import {FLYERS} from './flyers';
import {WINGED,type WingedSpell} from './winged';
import type {WingedRoute,WingedStop} from './wingedRoutes';
import {TILE_METERS} from './world/coords';
export interface WingedPet{
 motion:FlyMotion;position:Vector3;quaternion:Quaternion;airborne:boolean;home:Vector3;age:number;rest:number;
 /** A resident on its round (wingedRoutes.ts). */
 patrol?:WingedPatrol;
}
export interface WingedPatrol{
 /** the stop it is making for, or sitting at */
 next:number;
 sitting:boolean;
 /** s into the leg, and how long the leg takes */
 t:number;dur:number;
 from:Vector3;mid:Vector3;to:Vector3;
 /** the way was blocked: this leg is flown without feeling for walls */
 ghost:boolean;
}
export function createWingedPet(spell:WingedSpell,friend:boolean,position:Vector3):WingedPet{
 const p=FLYERS[spell],profile=WINGED[spell],flyer=friend?p:{...p,air:5.2*profile.enemyMultiplier,wingspan:profile.enemySize,clearance:p.clearance*1.35};
 const motion=createFlyMotion(position.x,position.y,position.z,0,flyer);
 return {motion,position:position.clone(),quaternion:new Quaternion(),airborne:true,home:position.clone(),age:0,rest:0};
}
/** A resident's pace in the house, m/s: well under what the same body does when someone is in it. */
export const PATROL={bat:2.4,jackdaw:2.8,fire:1.9,shortest:.6} as const;
const UP=new Vector3(0,1,0),DOWN=new Vector3(0,-1,0);
/** m up from head height within which a roof is looked for; the dome over the lake is some 10 m high */
const ROOF_REACH=16;
const pose=(p:WingedPet)=>{
 const f=p.motion,up=f.normal??UP,ahead=f.heading;
 p.position.copy(f.position);p.airborne=!f.normal;
 p.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(ahead).normalize(),up,ahead));
};
/** Where a stop is in the world, as the house there really is: under its roof, on its floor or its table. */
export function stopPoint(stop:WingedStop,spell:WingedSpell,world:FlyWorld,waterline=-Infinity):Vector3{
 const x=stop.x*TILE_METERS,z=stop.y*TILE_METERS,bat=spell==='vespertilio',clear=FLYERS[spell].clearance;
 const ground=Math.max(waterline,world.ground(new Vector3(x,0,z)));
 const roof=world.geometry?world.probe(new Vector3(x,ground+1.2,z),UP,ROOF_REACH)?.point.y:undefined;
 let y=ground+stop.h;
 if(stop.perch&&bat){if(roof!==undefined)y=roof-clear;}
 else if(stop.perch){
  const under=world.geometry?world.probe(new Vector3(x,ground+1.1,z),DOWN,1.3)?.point.y:undefined;
  y=(under??ground)+clear;
 }else if(roof!==undefined)y=Math.min(y,roof-clear-.25);
 return new Vector3(x,y,z);
}
function leave(p:WingedPet,route:WingedRoute,spell:WingedSpell,world:FlyWorld,next:number){
 const stop=route.stops[next],from=p.motion.position.clone(),to=stopPoint(stop,spell,world,route.waterline);
 // the middle of the leg: at the height asked of it, so a jackdaw hops up and a bat drops from the roof
 const mid=from.clone().add(to).multiplyScalar(.5);
 mid.y=stopPoint({x:mid.x/TILE_METERS,y:mid.z/TILE_METERS,h:stop.h},spell,world,route.waterline).y;
 const speed=spell==='vespertilio'?PATROL.bat:PATROL.jackdaw;
 const dur=Math.max(PATROL.shortest,(from.distanceTo(mid)+mid.distanceTo(to))/speed);
 p.patrol={next,sitting:false,t:0,dur,from,mid,to,ghost:false};
 p.motion.normal=null;p.rest=0;
}
/** Which stop lies nearest to where it is: the round is taken up from there. */
function nearest(route:WingedRoute,at:Vector3):number{
 let best=0,far=Infinity;
 route.stops.forEach((s,i)=>{const d=Math.hypot(s.x*TILE_METERS-at.x,s.y*TILE_METERS-at.z);if(d<far){far=d;best=i;}});
 return best;
}
/** GOLDEN: a resident going its round: from stop to stop, settling where the route says so. A bat leaves its place
 * at once when fire comes near it. With no walls to feel (out of doors, seen from the ground) the round is flown as
 * written. World metres, y up; nothing of the game is touched and nothing is saved. */
export function stepPatrol(p:WingedPet,spell:WingedSpell,route:WingedRoute,world:FlyWorld,dt:number,fire?:Vector3){
 const f=p.motion,bat=spell==='vespertilio',step=Math.min(.1,Math.max(0,dt));p.age+=step;
 if(!p.patrol)leave(p,route,spell,world,nearest(route,f.position));
 const q=p.patrol!,stop=route.stops[q.next];
 if(q.sitting){
  p.rest+=step;f.speed=f.vertical=0;
  if(p.rest>(stop.rest??6)||bat&&fire&&fire.distanceTo(f.position)<PATROL.fire)leave(p,route,spell,world,(q.next+1)%route.stops.length);
  pose(p);return;
 }
 q.t=Math.min(q.dur,q.t+step);
 const u=q.t/q.dur,a=(1-u)*(1-u),b=2*u*(1-u),c=u*u;
 // `mid` is a point the curve passes through half way, not a pull from aside
 const ctrl=q.mid.clone().multiplyScalar(2).addScaledVector(q.from,-.5).addScaledVector(q.to,-.5);
 const at=q.from.clone().multiplyScalar(a).addScaledVector(ctrl,b).addScaledVector(q.to,c);
 // a long climb or drop must not swing past the three points the leg is drawn through
 at.y=Math.max(Math.min(q.from.y,q.mid.y,q.to.y),Math.min(Math.max(q.from.y,q.mid.y,q.to.y),at.y));
 at.y+=Math.sin(Math.PI*u)*Math.sin(p.age*(bat?11:6))*(bat?.06:.025);
 const way=at.clone().sub(f.position),len=way.length();
 if(world.geometry&&!q.ghost&&len>1e-4){
  const hit=world.probe(f.position,way.clone().divideScalar(len),len);
  // something stands in the way that the route did not reckon with: make for the following stop instead
  if(hit&&hit.distance<len){
   const blocked=q.t>.2;
   leave(p,route,spell,world,(q.next+1)%route.stops.length);p.patrol!.ghost=!blocked;pose(p);return;
  }
 }
 const flat=Math.hypot(way.x,way.z);
 if(flat>1e-3){f.heading.set(way.x/flat,0,way.z/flat);f.yaw=Math.atan2(way.z,way.x);}
 f.speed=len/Math.max(step,.001);f.vertical=way.y/Math.max(step,.001);
 f.position.copy(at);
 if(q.t>=q.dur){
  f.position.copy(q.to);
  // a bat hangs only from something: where the roof is out of reach it flies on
  const held=!bat||!world.geometry||!!world.probe(q.to,UP,FLYERS[spell].clearance+.2);
  if(stop.perch&&held){q.sitting=true;p.rest=0;f.normal=(bat?DOWN:UP).clone();f.speed=f.vertical=0;}
  else leave(p,route,spell,world,(q.next+1)%route.stops.length);
 }
 pose(p);
}
/** A bounded, geometry-probed roost controller for those who have no route: the giants before anyone has roused them. */
export function stepWingedPet(p:WingedPet,spell:WingedSpell,world:FlyWorld,dt:number,fire?:Vector3){
 const f=p.motion,bat=spell==='vespertilio';p.age+=dt;
 const away=bat&&fire?f.position.clone().sub(fire):undefined;
 const danger=!!away&&away.length()<1.9;
 if(f.normal){p.rest+=dt;if(danger||p.rest>7){toggleFlySnap(f,world,0);p.rest=0;}}
 if(!f.normal){
  const home=p.home.clone().sub(f.position);
  let forward=0,vertical=bat?1:-1,yaw=f.yaw;
  if(danger&&away){yaw=Math.atan2(away.z,away.x);forward=.7;vertical=away.y>0?.4:-.25;}
  else if(p.age%10<2||Math.hypot(home.x,home.z)>1.2){yaw=Math.hypot(home.x,home.z)>1.2?Math.atan2(home.z,home.x):p.age*.7;forward=.25;vertical=0;}
  else if(toggleFlySnap(f,world,bat?Math.PI/2:-Math.PI/2)){p.rest=0;vertical=0;}
  if(!f.normal)stepFly(f,world,{forward,strafe:0,vertical,yaw},dt);
 }
 pose(p);
}
