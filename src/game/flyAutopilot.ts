/** GOLDEN: something small that goes about a room on its own (docs/AUTOPILOT.md). It flies from perch to perch,
 * sits, crawls a little way and turns about. The perches are data, so the same code serves any insect, any room,
 * and later anything that wants to know where it has been (the ids do not change). Given a room it can feel (a ray),
 * it also finds walls and vault for itself and walks over them as it pleases.
 *
 * The same seed gives the same flight. Nothing here touches the game: it only says where the eyes are.
 * World metres, y up. */
import {Matrix4,Quaternion,Vector3} from 'three';
import {rng32} from './world/coords';
import {createFlyMotion,flyTurn,stepFly,FLY_CLEARANCE,type FlyMotion,type FlyProbe,type FlyWorld} from './muscaMotion';

export interface Perch {
 id:string;name:string;
 /** The point on the surface and the way the surface looks. */
 at:readonly [number,number,number];n:readonly [number,number,number];
 /** Metres it may crawl from the point. */
 r:number;
 food:boolean;
 /** How often it is chosen, against the others. */
 weight:number;
 /** Radians the eyes nod towards the surface; below zero they look out from it, as on a wall. */
 tilt?:number;
 /** Metres the eyes stand off it; PERCH_EYE when not said. */
 stand?:number;
}

/** A room a fly may feel out for herself: a ray that says what it meets, and the box she stays in. */
export interface FlyRoom {probe:FlyProbe;min:readonly [number,number,number];max:readonly [number,number,number]}

/** GOLDEN: how freely it roams a room it can feel. Every knob of its whims stands here. */
export const WANDER={
 /** How often it makes for a wall or the vault rather than a place of the room: from the food, and from elsewhere. */
 fromFood:.8,elsewhere:.7,
 /** Seconds it walks a wall before lifting off, and sits on food (shorter than without a room). */
 stay:[7,22],food:[3,8],
 /** Metres a second on foot; seconds between two minds; radians a second it may bend; how often it stops. */
 pace:[.08,.5],mind:[.2,1.6],bend:3,halt:.18,
 /** Lengths of the way ahead she feels in one frame before lifting off, and tries before she walks on a while. */
 feel:6,tries:6,
 /** Metres a second the eyes may hurry after the feet round a corner. */
 catchUp:.9,
 /** Below this it does not care to walk. */
 low:1.05,
} as const;

/** Metres the eyes stand off a surface. */
export const PERCH_EYE=.07;
export const CRAWL_SPEED=.045;
/** Seconds on a perch: food holds it longer. */
export const STAY={food:[5,11],other:[2,4]} as const;

const UP=new Vector3(0,1,0);
const vec=(a:readonly [number,number,number])=>new Vector3(a[0],a[1],a[2]);
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(t:number)=>t*t*t*(t*(t*6-15)+10);
const turnTo=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const lookAlong=(forward:Vector3,up:Vector3)=>new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(),forward,up));

interface Flight {p0:Vector3;p1:Vector3;p2:Vector3;p3:Vector3;t:number;seconds:number;side:Vector3;amp:number;wave:number;phase:number}
/** A way being felt out, a little each frame, while she holds still before lifting off. */
interface Plan {goal:Perch;index:number;flight:Flight;last:Vector3;i:number;steps:number}
interface Stay {u:number;v:number;heading:number;toU:number;toV:number;pause:number;left:number}
/** `trail`: where the feet have been and the eyes have yet to come. */
interface Walk {fly:FlyMotion;left:number;pause:number;mind:number;bend:number;pace:number;stuck:number;trail:Vector3[]}
export interface Autopilot {
 perches:readonly Perch[];
 position:Vector3;
 quaternion:Quaternion;
 /** Where it is or where it is bound: a place of the room, or -1 for a spot it found itself. */
 target:number;
 spot:Perch;
 flight:Flight|null;
 stay:Stay|null;
 walk:Walk|null;
 plan:Plan|null;
 tries:number;
 room?:FlyRoom;
 random:()=>number;
}
export interface AutopilotView {position:Vector3;quaternion:Quaternion;speed:number;vertical:number;attached:boolean;perch:string|null}

/** In a room with no places of its own she begins where she is, in the air, and looks about from there. */
const AIR='vzduch';
/** Two directions lying in the surface. */
function basis(n:Vector3):[Vector3,Vector3]{
 const t1=(Math.abs(n.y)>.9?new Vector3(1,0,0):UP).clone();
 t1.addScaledVector(n,-t1.dot(n)).normalize();
 return [t1,n.clone().cross(t1).normalize()];
}
const perchEye=(p:Perch)=>vec(p.at).addScaledVector(vec(p.n).normalize(),p.stand??PERCH_EYE);
const span=(random:()=>number,[lo,hi]:readonly [number,number])=>lo+(hi-lo)*random();
const inside=(room:FlyRoom,v:Vector3)=>v.x>room.min[0]-.02&&v.x<room.max[0]+.02&&v.y>room.min[1]&&v.y<room.max[1]&&v.z>room.min[2]-.02&&v.z<room.max[2]+.02;
/** Nothing stands between the two points, nor a finger beyond: the feeler starts a little behind, for a surface a
 * hair in front of it would otherwise go unfelt. */
function clear(room:FlyRoom,from:Vector3,to:Vector3):boolean{
 const d=to.clone().sub(from),far=d.length();
 if(far<1e-6)return true;
 d.divideScalar(far);
 return !room.probe(from.clone().addScaledVector(d,-.005),d,far+.025);
}

/** The next perch: never the one it is on, and never two things in a row that are no food. */
export function choosePerch(perches:readonly Perch[],from:number,random:()=>number):number{
 const hungry=from<0||!perches[from].food;
 let pool=perches.map((p,i)=>({p,i})).filter(({p,i})=>i!==from&&(!hungry||p.food));
 if(!pool.length)pool=perches.map((p,i)=>({p,i})).filter(({i})=>i!==from||perches.length===1);
 let pick=random()*pool.reduce((s,{p})=>s+p.weight,0);
 for(const {p,i} of pool){pick-=p.weight;if(pick<=0)return i;}
 return pool[pool.length-1].i;
}

/** A place on a wall or the vault, found by looking about from somewhere in the open. Null: nothing this time. */
export function findSpot(room:FlyRoom,random:()=>number):Perch|null{
 const {min,max}=room;
 const from=new Vector3(span(random,[min[0]+1,max[0]-1]),span(random,[1.4,2.6]),span(random,[min[2]+1,max[2]-1]));
 const turn=random()*Math.PI*2,up=random()<.3;
 const dir=up?new Vector3(Math.cos(turn)*.6*random(),1,Math.sin(turn)*.6*random()):new Vector3(Math.cos(turn),span(random,[-.15,.7]),Math.sin(turn));
 const hit=room.probe(from,dir.normalize(),20);
 if(!hit)return null;
 const n=hit.normal.clone().normalize(),at=hit.point;
 // a wall or the vault, not a floor or a table top, and with room to stand in front of it
 if(n.y>.5||at.y<WANDER.low+.2||!inside(room,at)||room.probe(at.clone().addScaledVector(n,FLY_CLEARANCE),n,.25))return null;
 const roof=n.y<-.5;
 return {id:roof?'strop':'stena',name:roof?'strop':'stěna',at:[at.x,at.y,at.z],n:[n.x,n.y,n.z],r:0,food:false,weight:0,
  tilt:span(random,[-.5,.15]),stand:FLY_CLEARANCE};
}

const along=(f:Flight,u:number,out:Vector3):Vector3=>{
 const t=smooth(u),m=1-t;
 out.set(0,0,0).addScaledVector(f.p0,m*m*m).addScaledVector(f.p1,3*m*m*t).addScaledVector(f.p2,3*m*t*t).addScaledVector(f.p3,t*t*t);
 // the zigzag of a fly, gone by the time it takes off or touches down
 const fade=Math.sin(Math.PI*t)**2,turn=f.phase+t*Math.PI*2*f.wave;
 out.addScaledVector(f.side,Math.sin(turn)*f.amp*fade);
 out.y+=Math.sin(turn*1.7)*f.amp*.45*fade;
 return out;
};

function flightTo(a:Autopilot,goal:Perch):Flight{
 const on=a.walk?.fly.normal??(a.stay?vec(a.spot.n).normalize():UP),n=vec(goal.n).normalize();
 const p0=a.position.clone(),p3=perchEye(goal),gap=p3.clone().sub(p0),far=gap.length();
 // with a room to mind, now high and now barely off the surface, wide or straight, until a way is found
 const lift=Math.min(.9,.09+.20*far)*(a.room?.1+1.4*a.random():1),swing=a.room?a.random():1,flat=gap.clone().setY(0);
 // it leaves and arrives steeply: a shallow glide would cut through whatever stands beside the perch
 const lean=(most:number)=>flat.clone().multiplyScalar(Math.min(.12,most/Math.max(flat.length(),1e-6)));
 const p1=p0.clone().addScaledVector(on,lift).add(lean(.45));
 const p2=p3.clone().addScaledVector(n,lift).sub(lean(.09));
 // up and over whatever stands between, also on the shortest hop
 const over=Math.max(p0.y,p3.y)+Math.max(a.room?.08:.24,lift);
 if(n.y>.5){p1.y=Math.max(p1.y,over);p2.y=Math.max(p2.y,over);}
 // across the room it goes over the furniture
 if(far>3&&(!a.room||swing>.3)){p1.y=Math.max(p1.y,2.15);if(n.y>-.5)p2.y=Math.max(p2.y,p3.y+.85);}
 const side=flat.clone().cross(UP);if(side.lengthSq()<1e-6)side.set(1,0,0);side.normalize();
 // right across a room it takes its time: watched from her own eyes, a dash would be a blur
 const seconds=a.room?clamp(Math.max(far/(.45+.22*far),far/1.9),.8,12):clamp(far/(.45+.22*far),.8,6.5);
 return {p0,p1,p2,p3,t:0,seconds:seconds*(.9+.3*a.random()),
  side,amp:Math.min(.20,.015+.045*far)*swing,wave:1.5+a.random()*1.5,phase:a.random()*Math.PI*2};
}

function takeOff(a:Autopilot,goal:Perch,index:number,flight:Flight){
 a.flight=flight;a.stay=null;a.walk=null;a.target=index;a.spot=goal;
}

/** Makes up its mind where next and goes, if the way is free. With a room to mind, the way is felt along the very
 * curve in steps of a few centimetres, a little each frame, so that looking never stalls the game. */
function depart(a:Autopilot){
 const room=a.room;
 if(!room){
  const i=choosePerch(a.perches,a.target,a.random);
  takeOff(a,a.perches[i],i,flightTo(a,a.perches[i]));return;
 }
 if(!a.plan){
  let goal:Perch|null=null,index=-1;
  if(!a.perches.length||a.random()<(a.spot.food?WANDER.fromFood:WANDER.elsewhere))goal=findSpot(room,a.random);
  else{index=choosePerch(a.perches,a.target,a.random);goal=a.perches[index];}
  if(!goal)return;
  const f=flightTo(a,goal);
  // the bent way is never longer than the line through its four points
  const bent=f.p0.distanceTo(f.p1)+f.p1.distanceTo(f.p2)+f.p2.distanceTo(f.p3);
  a.plan={goal,index,flight:f,last:f.p0.clone(),i:0,steps:Math.max(48,Math.ceil(bent/.06))};
 }
 const plan=a.plan,next=new Vector3();
 for(let k=0;k<WANDER.feel;k++){
  along(plan.flight,++plan.i/plan.steps,next);
  if(!inside(room,next)||!clear(room,plan.last,next)){
   a.plan=null;
   // after a few ways that will not do, she potters about and looks from elsewhere
   if(++a.tries%WANDER.tries===0){
    const later=.3+a.random();
    if(a.walk)a.walk.left=later;else if(a.stay)a.stay.left=later;
   }
   return;
  }
  plan.last.copy(next);
  if(plan.i>=plan.steps){a.plan=null;a.tries=0;takeOff(a,plan.goal,plan.index,plan.flight);return;}
 }
}

function land(a:Autopilot,arriving:Vector3){
 const perch=a.spot,n=vec(perch.n).normalize(),[t1,t2]=basis(n);
 const flat=Math.hypot(arriving.dot(t1),arriving.dot(t2));
 const heading=flat>.05?Math.atan2(arriving.dot(t2),arriving.dot(t1)):a.random()*Math.PI*2;
 a.flight=null;
 if(a.target<0){
  // a wall it found: from here on it walks by the same feet as the fly one can become
  const fly=createFlyMotion(a.position.x,a.position.y,a.position.z,0);
  fly.normal=n;fly.heading.copy(t1).multiplyScalar(Math.cos(heading)).addScaledVector(t2,Math.sin(heading));
  a.walk={fly,left:span(a.random,WANDER.stay),pause:a.random()*.8,mind:0,bend:0,pace:0,stuck:0,trail:[]};
  return;
 }
 const [lo,hi]=perch.food?(a.room?WANDER.food:STAY.food):STAY.other;
 a.stay={u:0,v:0,heading,toU:0,toV:0,pause:.5+a.random(),left:lo+(hi-lo)*a.random()};
}

/** The eyes go after the feet along the very way they went, a little softly round the corners, and never cut
 * through what the feet went round. */
function follow(a:Autopilot,dt:number){
 const w=a.walk!,most=Math.max(w.pace,WANDER.catchUp)*dt;
 while(w.trail.length>1&&a.position.distanceTo(w.trail[1])<=most&&clear(a.room!,a.position,w.trail[1]))w.trail.shift();
 const next=w.trail[0];if(!next)return;
 const far=a.position.distanceTo(next);
 if(far<=most){a.position.copy(next);w.trail.shift();}else a.position.lerp(next,most/far);
}

/** On a wall or the vault, going wherever the next whim takes it. */
function roam(a:Autopilot,dt:number){
 const w=a.walk!,room=a.room!;
 if(w.pause>0)w.pause-=dt;
 else{
  w.mind-=dt;
  if(w.mind<=0){
   w.mind=span(a.random,WANDER.mind);w.bend=(a.random()*2-1)*WANDER.bend;w.pace=span(a.random,WANDER.pace);
   if(a.random()<WANDER.halt)w.pause=.3+a.random()*1.6;
  }
  const world:FlyWorld={probe:room.probe,geometry:true,ground:()=>room.min[1],
   // only short steps through free air: no leaping off a ledge to the wall behind it
   valid:(from,to)=>inside(room,to)&&from.distanceTo(to)<.24&&clear(room,from,to)};
  const was=w.fly.position.clone();
  stepFly(w.fly,world,{forward:w.pace/2.35,strafe:0,vertical:0,yaw:w.fly.yaw+w.bend*dt},dt);
  if(w.fly.position.distanceTo(was)>1e-6)w.trail.push(w.fly.position.clone());
  // the end of a beam or of its patience: it turns another way
  w.stuck=w.fly.speed<w.pace*.3?w.stuck+dt:0;
  if(w.stuck>.2){flyTurn(w.fly,w.fly.yaw+1.4+a.random()*3.4);w.stuck=0;}
 }
 follow(a,dt);
 if(w.fly.position.y<WANDER.low)w.left=Math.min(w.left,0);
}

export function createAutopilot(perches:readonly Perch[],from:Vector3,looking:Quaternion,seed:number,room?:FlyRoom):Autopilot{
 const a:Autopilot={perches,position:from.clone(),quaternion:looking.clone(),target:-1,spot:perches[0],flight:null,stay:null,walk:null,
  plan:null,tries:0,room,random:rng32(seed)};
 if(!perches.length){
  a.spot={id:AIR,name:'ve vzduchu',at:[from.x,from.y-PERCH_EYE,from.z],n:[0,1,0],r:0,food:false,weight:0,tilt:0};
  a.stay={u:0,v:0,heading:0,toU:0,toV:0,pause:0,left:0};
  return a;
 }
 const first=choosePerch(perches,-1,a.random);
 takeOff(a,perches[first],first,flightTo(a,perches[first]));
 return a;
}

/** Level eyes that look to where it is bound, never straight down and never at the ceiling. */
function inFlight(a:Autopilot):Vector3{
 const goal=vec(a.spot.at).sub(a.position);
 let flat=Math.hypot(goal.x,goal.z);
 if(flat<.12){
  const ahead=new Vector3(0,0,-1).applyQuaternion(a.quaternion);
  goal.x=ahead.x;goal.z=ahead.z;flat=Math.hypot(goal.x,goal.z)||1;
 }
 const pitch=clamp(Math.atan2(goal.y,flat),-.65,.25);
 return new Vector3(goal.x/flat*Math.cos(pitch),Math.sin(pitch),goal.z/flat*Math.cos(pitch));
}

function onPerch(a:Autopilot):{forward:Vector3;up:Vector3}{
 const perch=a.spot,s=a.stay!,up=vec(perch.n).normalize(),[t1,t2]=basis(up);
 const tilt=perch.tilt??.42;
 const forward=t1.multiplyScalar(Math.cos(s.heading)).addScaledVector(t2,Math.sin(s.heading))
  .multiplyScalar(Math.cos(tilt)).addScaledVector(up,-Math.sin(tilt));
 return {forward,up};
}

function onWall(a:Autopilot):{forward:Vector3;up:Vector3}{
 const {fly}=a.walk!,up=fly.normal!.clone(),tilt=a.spot.tilt??0;
 return {forward:fly.heading.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up,-Math.sin(tilt)),up};
}

function crawl(a:Autopilot,dt:number){
 const s=a.stay!,perch=a.spot;
 if(s.pause>0)s.pause-=dt;
 else{
  const du=s.toU-s.u,dv=s.toV-s.v,far=Math.hypot(du,dv);
  if(far<.004){
   // a rest, then another way; on a small spot it mostly turns about
   const r=perch.r*Math.sqrt(a.random()),w=a.random()*Math.PI*2;
   s.toU=Math.cos(w)*r;s.toV=Math.sin(w)*r;s.pause=.3+a.random()*1.5;
  }else{
   const off=turnTo(s.heading,Math.atan2(dv,du));
   s.heading+=clamp(off,-3.2*dt,3.2*dt);
   if(Math.abs(off)<.5){const step=Math.min(far,CRAWL_SPEED*dt);s.u+=du/far*step;s.v+=dv/far*step;}
  }
 }
 const [t1,t2]=basis(vec(perch.n).normalize());
 a.position.copy(perchEye(perch)).addScaledVector(t1,s.u).addScaledVector(t2,s.v);
}

function fly(a:Autopilot,dt:number){
 const f=a.flight!;
 f.t=Math.min(1,f.t+dt/f.seconds);
 along(f,f.t,a.position);
}

/** How the body hangs, for whoever draws it from outside: `up` from its feet, `ahead` the way it faces, `stand` the
 * metres its eyes are off what it stands on (0 in the air). */
export function autopilotStance(a:Autopilot):{up:Vector3;ahead:Vector3;stand:number}{
 if(a.walk)return {up:a.walk.fly.normal!.clone(),ahead:a.walk.fly.heading.clone(),stand:FLY_CLEARANCE};
 if(a.stay&&a.spot.id!==AIR){
  const up=vec(a.spot.n).normalize(),[t1,t2]=basis(up),h=a.stay.heading;
  return {up,ahead:t1.multiplyScalar(Math.cos(h)).addScaledVector(t2,Math.sin(h)),stand:a.spot.stand??PERCH_EYE};
 }
 const ahead=new Vector3(0,0,-1).applyQuaternion(a.quaternion).setY(0);
 if(ahead.lengthSq()<1e-6)ahead.set(0,0,-1);
 return {up:UP.clone(),ahead:ahead.normalize(),stand:0};
}

export function stepAutopilot(a:Autopilot,dt:number):AutopilotView{
 const step=clamp(dt,0,.05),before=a.position.clone();
 let forward:Vector3,up:Vector3;
 if(a.flight){
  fly(a,step);
  forward=inFlight(a);up=UP.clone();
  const near=clamp((a.flight.t-.65)/.35,0,1);
  if(a.flight.t>=1)land(a,forward);
  else if(near>0){
   // the eyes turn to the surface while it comes down
   up.lerp(vec(a.spot.n).normalize(),near).normalize();
  }
  if(a.stay)({forward,up}=onPerch(a));else if(a.walk)({forward,up}=onWall(a));
 }else if(a.walk){
  const w=a.walk;w.left-=step;
  if(w.left>0)roam(a,step);else if(w.trail.length)follow(a,step);
  ({forward,up}=onWall(a));
  // the eyes have caught up and she stands: now she may look for a way
  if(w.left<=0&&!w.trail.length)depart(a);
 }else{
  const s=a.stay!;s.left-=step;
  // without a room to mind nothing is felt out, and she is off the same instant
  if(!a.room||s.left>0)crawl(a,step);
  ({forward,up}=onPerch(a));
  if(s.left<=0)depart(a);
 }
 a.quaternion.slerp(lookAlong(forward,up),1-Math.exp(-6*step));
 const moved=a.position.clone().sub(before),rate=1/Math.max(step,.001);
 const n=a.walk?.fly.normal,perch=n?(n.y<-.5?'strop':n.y>.65?'podlaha':'stena'):a.stay&&a.spot.id!==AIR?a.spot.id:null;
 return {position:a.position,quaternion:a.quaternion,speed:moved.length()*rate,vertical:moved.y*rate,attached:!!perch,perch};
}
