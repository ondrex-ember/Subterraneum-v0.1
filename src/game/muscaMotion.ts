import {Vector3} from 'three';
import {FLYERS,type Flyer} from './flyers';

/** World metres, not tile units. The same motion works on a wall or vault facet; what flies says how fast (flyers.ts). */
export const FLY_CLEARANCE=FLYERS.musca.clearance, FLY_SNAP_REACH=FLYERS.musca.snap, FLY_CEILING_LIMIT=FLYERS.musca.ceiling;
const UP=new Vector3(0,1,0);
const flat=(yaw:number)=>new Vector3(Math.cos(yaw),0,Math.sin(yaw));
export type FlyHit={point:Vector3;normal:Vector3;distance:number};
export type FlyProbe=(origin:Vector3,direction:Vector3,distance:number)=>FlyHit|undefined;
export interface FlyWorld{probe:FlyProbe;valid:(from:Vector3,to:Vector3)=>boolean;ground:(at:Vector3)=>number;geometry:boolean;
 /** Out of doors: the profile's `outdoor` numbers count. */
 open?:boolean}
export interface FlyMotion{position:Vector3;heading:Vector3;normal:Vector3|null;yaw:number;speed:number;vertical:number;flyer?:Flyer;clearance?:number;pace?:number}
export function createFlyMotion(x:number,y:number,z:number,yaw:number,flyer:Flyer=FLYERS.musca):FlyMotion{
 return {position:new Vector3(x,y,z),heading:flat(yaw),normal:null,yaw,speed:0,vertical:0,flyer};
}
const flyerOf=(f:FlyMotion):Flyer=>f.flyer??FLYERS.musca;
const project=(v:Vector3,n:Vector3)=>v.clone().addScaledVector(n,-v.dot(n));
function tangent(want:Vector3,n:Vector3){
 const d=project(want,n);if(d.lengthSq()>.025)return d.normalize();
 const u=project(UP,n);return u.lengthSq()>.025?u.normalize():project(new Vector3(1,0,0),n).normalize();
}
/** Local yaw is relative to the insect's feet; ceiling yaw is naturally inverted. */
export function flyTurn(f:FlyMotion,yaw:number){
 if(f.normal)f.heading.applyAxisAngle(f.normal,-(yaw-f.yaw)).normalize();else f.heading.copy(flat(yaw));
 f.yaw=yaw;
}
export function flyView(f:FlyMotion,pitch:number){
 const up=f.normal?.clone()??UP.clone();
 const forward=f.heading.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch)).normalize();
 return {position:f.position.clone(),forward,up};
}
export function flySurface(f:FlyMotion):'floor'|'wall'|'ceiling'|'air'{
 return !f.normal?'air':f.normal.y>.65?'floor':f.normal.y<-.65?'ceiling':'wall';
}
export function cling(f:FlyMotion,hit:FlyHit,world:FlyWorld,want:Vector3):boolean{
 const n=hit.normal.clone().normalize();
 const perch=flyerOf(f).perch;if(perch==='ceiling'&&n.y>-.65||perch==='floor'&&n.y<.65)return false;
 const p=hit.point.clone().addScaledVector(n,f.clearance??flyerOf(f).clearance);
 if(!world.valid(f.position,p))return false;
 f.position.copy(p);f.heading.copy(tangent(want,n));f.normal=n;return true;
}
/** G: attach to the faced surface, or a very near surface (including above/below). G again releases. */
export function toggleFlySnap(f:FlyMotion,w:FlyWorld,pitch:number):boolean{
 if(f.normal){f.normal=null;f.heading.copy(flat(f.yaw));return true;}
 const flyer=flyerOf(f);
 if(!w.geometry||!flyer.clings)return false;
 const aim=flyView(f,pitch).forward;
 const front=w.probe(f.position,aim,flyer.snap);
 if(front&&cling(f,front,w,aim))return true;
 const dirs=[UP,new Vector3(0,-1,0),flat(f.yaw),flat(f.yaw+Math.PI/2),flat(f.yaw+Math.PI),flat(f.yaw-Math.PI/2)];
 const near=dirs.map(d=>w.probe(f.position,d,flyer.near)).filter((v):v is FlyHit=>!!v).sort((a,b)=>a.distance-b.distance);
 return near.some(h=>cling(f,h,w,aim));
}
/** Short swept segments stop at the true visible surface. In crawl mode a support ray follows its normal, and
 * an approaching different surface allows inside-corner transfer. Lost support stops rather than tunnelling. */
function advance(f:FlyMotion,delta:Vector3,w:FlyWorld){
 const len=delta.length();if(len<1e-8)return;
 const d=delta.clone().divideScalar(len),p=f.position.clone().add(delta),c=f.clearance??flyerOf(f).clearance;
 const hit=w.probe(f.position,d,len+c);
 if(hit&&hit.distance<=len+c){
  if(f.normal&&f.normal.dot(hit.normal)<.85&&cling(f,hit,w,f.heading))return;
  const q=f.position.clone().addScaledVector(d,Math.max(0,hit.distance-c));
  if(!f.normal&&w.valid(f.position,q))f.position.copy(q);
  return;
 }
 if(!w.valid(f.position,p))return;
 const wings=flyerOf(f).wingspan;
 if(wings&&!f.normal){
  const side=f.heading.clone().cross(UP).normalize();
  for(const sign of [-1,1]){
   const wing=f.position.clone().addScaledVector(side,sign*wings/2);
   const dir=side.clone().multiplyScalar(sign),was=w.probe(f.position,dir,wings/2),next=w.probe(p,dir,wings/2);
   if(next&&(!was||next.distance<was.distance-.001)||!was&&w.probe(wing,d,len+c))return;
  }
 }
 if(f.normal){
  const n=f.normal,from=p.clone().addScaledVector(n,c+.10),support=w.probe(from,n.clone().negate(),c+.57);
  if(support&&support.normal.dot(n)>.25)cling(f,support,w,f.heading);
  return;
 }
 const ground=w.ground(p),flyer=flyerOf(f),max=ground+(w.open?flyer.outdoor.ceiling:w.geometry?flyer.ceiling:flyer.open);
 p.y=Math.max(ground+c,Math.min(max,p.y));
 if(w.valid(f.position,p))f.position.copy(p);
}
export function stepFly(f:FlyMotion,w:FlyWorld,input:{forward:number;strafe:number;vertical:number;yaw:number},dt:number){
 flyTurn(f,input.yaw);const start=f.position.clone();
 const up=f.normal??UP,right=f.heading.clone().cross(up).normalize();
 const dir=f.heading.clone().multiplyScalar(input.forward).addScaledVector(right,input.strafe);
 if(dir.lengthSq()>1)dir.normalize();const flyer=flyerOf(f);
 // high over the grounds there is nothing to thread: the wings open up
 const aloft=w.open?Math.max(0,Math.min(1,(f.position.y-w.ground(f.position)-flyer.outdoor.low)/(flyer.outdoor.high-flyer.outdoor.low))):0;
 const air=flyer.air+(flyer.outdoor.air-flyer.air)*aloft,rise=flyer.rise+(flyer.outdoor.rise-flyer.rise)*aloft;
 dir.multiplyScalar(f.normal?f.pace??flyer.crawl:air);
 if(!f.normal)dir.y+=Math.max(-1,Math.min(1,input.vertical))*rise;
 const dist=dir.length()*Math.min(.10,Math.max(0,dt)),steps=Math.max(1,Math.ceil(dist/.10));
 for(let i=0;i<steps;i++)advance(f,dir.clone().multiplyScalar(Math.min(.10,Math.max(0,dt))/steps),w);
 const elapsed=Math.max(dt,.001);f.speed=f.position.distanceTo(start)/elapsed;f.vertical=(f.position.y-start.y)/elapsed;
}
/** Smooth, bounded sound automation (no audible wing drone). */
export function flyAcoustic(speed:number,vertical:number,attached:boolean,flyer:Flyer=FLYERS.musca):{gain:number;rate:number;lowpass:number;wind?:number}{
 const pace=Math.min(1,Math.max(0,speed/flyer.air)),rise=Math.min(1,Math.max(-1,vertical/flyer.rise));
 return {gain:attached?.12+pace*.06:.19+pace*.14+Math.abs(rise)*.045,rate:attached?.84+pace*.08:1+rise*.14+pace*.09,lowpass:attached?1400+pace*850:2800+pace*2200+rise*800};
}
