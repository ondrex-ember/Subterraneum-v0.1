/** GOLDEN: something small that goes about a room on its own (docs/AUTOPILOT.md). It flies from perch to perch,
 * sits, crawls a little way and turns about. The perches are data, so the same code serves any insect, any room,
 * and later anything that wants to know where it has been (the ids do not change).
 *
 * The same seed gives the same flight. Nothing here touches the game: it only says where the eyes are.
 * World metres, y up. */
import {Matrix4,Quaternion,Vector3} from 'three';
import {rng32} from './world/coords';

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
}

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
interface Stay {u:number;v:number;heading:number;toU:number;toV:number;pause:number;left:number}
export interface Autopilot {
 perches:readonly Perch[];
 position:Vector3;
 quaternion:Quaternion;
 /** Where it is or where it is bound. */
 target:number;
 flight:Flight|null;
 stay:Stay|null;
 random:()=>number;
}
export interface AutopilotView {position:Vector3;quaternion:Quaternion;speed:number;vertical:number;attached:boolean;perch:string|null}

/** Two directions lying in the surface. */
function basis(n:Vector3):[Vector3,Vector3]{
 const t1=(Math.abs(n.y)>.9?new Vector3(1,0,0):UP).clone();
 t1.addScaledVector(n,-t1.dot(n)).normalize();
 return [t1,n.clone().cross(t1).normalize()];
}
const perchEye=(p:Perch)=>vec(p.at).addScaledVector(vec(p.n).normalize(),PERCH_EYE);

/** The next perch: never the one it is on, and never two things in a row that are no food. */
export function choosePerch(perches:readonly Perch[],from:number,random:()=>number):number{
 const hungry=from<0||!perches[from].food;
 let pool=perches.map((p,i)=>({p,i})).filter(({p,i})=>i!==from&&(!hungry||p.food));
 if(!pool.length)pool=perches.map((p,i)=>({p,i})).filter(({i})=>i!==from||perches.length===1);
 let pick=random()*pool.reduce((s,{p})=>s+p.weight,0);
 for(const {p,i} of pool){pick-=p.weight;if(pick<=0)return i;}
 return pool[pool.length-1].i;
}

function takeOff(a:Autopilot,to:number){
 const from=a.stay?vec(a.perches[a.target].n).normalize():UP;
 const goal=a.perches[to],n=vec(goal.n).normalize();
 const p0=a.position.clone(),p3=perchEye(goal),span=p3.clone().sub(p0),far=span.length();
 const lift=Math.min(.9,.09+.20*far),flat=span.clone().setY(0);
 // it leaves and arrives steeply: a shallow glide would cut through whatever stands beside the perch
 const along=(most:number)=>flat.clone().multiplyScalar(Math.min(.12,most/Math.max(flat.length(),1e-6)));
 const p1=p0.clone().addScaledVector(from,lift).add(along(.45));
 const p2=p3.clone().addScaledVector(n,lift).sub(along(.09));
 // up and over whatever stands between, also on the shortest hop
 const over=Math.max(p0.y,p3.y)+Math.max(.24,lift);
 if(n.y>.5){p1.y=Math.max(p1.y,over);p2.y=Math.max(p2.y,over);}
 // across the room it goes over the furniture
 if(far>3){p1.y=Math.max(p1.y,2.15);p2.y=Math.max(p2.y,p3.y+.85);}
 const side=flat.clone().cross(UP);if(side.lengthSq()<1e-6)side.set(1,0,0);side.normalize();
 a.flight={p0,p1,p2,p3,t:0,seconds:clamp(far/(.45+.22*far),.8,6.5)*(.9+.3*a.random()),
  side,amp:Math.min(.20,.015+.045*far),wave:1.5+a.random()*1.5,phase:a.random()*Math.PI*2};
 a.stay=null;a.target=to;
}

function land(a:Autopilot,arriving:Vector3){
 const perch=a.perches[a.target],[t1,t2]=basis(vec(perch.n).normalize());
 const flat=Math.hypot(arriving.dot(t1),arriving.dot(t2));
 const [lo,hi]=perch.food?STAY.food:STAY.other;
 a.stay={u:0,v:0,heading:flat>.05?Math.atan2(arriving.dot(t2),arriving.dot(t1)):a.random()*Math.PI*2,
  toU:0,toV:0,pause:.5+a.random(),left:lo+(hi-lo)*a.random()};
 a.flight=null;
}

export function createAutopilot(perches:readonly Perch[],from:Vector3,looking:Quaternion,seed:number):Autopilot{
 const a:Autopilot={perches,position:from.clone(),quaternion:looking.clone(),target:-1,flight:null,stay:null,random:rng32(seed)};
 takeOff(a,choosePerch(perches,-1,a.random));
 return a;
}

/** Level eyes that look to where it is bound, never straight down and never at the ceiling. */
function inFlight(a:Autopilot):Vector3{
 const goal=vec(a.perches[a.target].at).sub(a.position);
 let flat=Math.hypot(goal.x,goal.z);
 if(flat<.12){
  const ahead=new Vector3(0,0,-1).applyQuaternion(a.quaternion);
  goal.x=ahead.x;goal.z=ahead.z;flat=Math.hypot(goal.x,goal.z)||1;
 }
 const pitch=clamp(Math.atan2(goal.y,flat),-.65,.25);
 return new Vector3(goal.x/flat*Math.cos(pitch),Math.sin(pitch),goal.z/flat*Math.cos(pitch));
}

function onPerch(a:Autopilot):{forward:Vector3;up:Vector3}{
 const perch=a.perches[a.target],s=a.stay!,up=vec(perch.n).normalize(),[t1,t2]=basis(up);
 const tilt=perch.tilt??.42;
 const forward=t1.multiplyScalar(Math.cos(s.heading)).addScaledVector(t2,Math.sin(s.heading))
  .multiplyScalar(Math.cos(tilt)).addScaledVector(up,-Math.sin(tilt));
 return {forward,up};
}

function crawl(a:Autopilot,dt:number){
 const s=a.stay!,perch=a.perches[a.target];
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
 const t=smooth(f.t),m=1-t;
 a.position.set(0,0,0).addScaledVector(f.p0,m*m*m).addScaledVector(f.p1,3*m*m*t).addScaledVector(f.p2,3*m*t*t).addScaledVector(f.p3,t*t*t);
 // the zigzag of a fly, gone by the time it takes off or touches down
 const fade=Math.sin(Math.PI*t)**2,turn=f.phase+t*Math.PI*2*f.wave;
 a.position.addScaledVector(f.side,Math.sin(turn)*f.amp*fade);
 a.position.y+=Math.sin(turn*1.7)*f.amp*.45*fade;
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
   const n=vec(a.perches[a.target].n).normalize();up.lerp(n,near).normalize();
  }
  if(a.stay)({forward,up}=onPerch(a));
 }else{
  a.stay!.left-=step;
  crawl(a,step);
  ({forward,up}=onPerch(a));
  if(a.stay!.left<=0)takeOff(a,choosePerch(a.perches,a.target,a.random));
 }
 a.quaternion.slerp(lookAlong(forward,up),1-Math.exp(-6*step));
 const moved=a.position.clone().sub(before),rate=1/Math.max(step,.001);
 return {position:a.position,quaternion:a.quaternion,speed:moved.length()*rate,vertical:moved.y*rate,
  attached:!!a.stay,perch:a.stay?a.perches[a.target].id:null};
}
