/** GOLDEN: how a spider gets about (docs/ARANEA.md). It never flies: it crawls with the motion of
 * Musca (floor, wall, vault, inside corners) and, having let go high up, hangs on its own thread. */
import {Vector3} from 'three';
import {createFlyMotion,cling,flyTurn,flyView,stepFly,type FlyMotion,type FlyWorld} from './muscaMotion';

export const SPIDER={
 /** Metres from what it stands on to its eyes. */
 clearance:.11,
 /** Metres a second: crawling, hauling itself up, being let down. */
 pace:2,climb:.8,drop:1.3,
} as const;
/** What differs between the two: height of the eyes, crawling pace, and the room the mother takes. */
export const SPIDER_BODY={
 young:{clearance:SPIDER.clearance,pace:SPIDER.pace,room:0},
 mother:{clearance:.55,pace:1.7,room:1.3},
} as const;
const UP=new Vector3(0,1,0);

export interface SpiderMotion extends FlyMotion{
 /** Where the thread is made fast, with the surface it left. */
 thread:{anchor:Vector3;normal:Vector3}|null;
}
export function createSpiderMotion(x:number,ground:number,z:number,yaw:number):SpiderMotion{
 const f=createFlyMotion(x,ground+SPIDER.clearance,z,yaw);
 return {...f,normal:UP.clone(),clearance:SPIDER.clearance,pace:SPIDER.pace,thread:null};
}
export const onFloor=(f:SpiderMotion)=>!!f.normal&&f.normal.y>.65;
export function spiderSurface(f:SpiderMotion):'floor'|'wall'|'ceiling'|'thread'{
 return f.thread?'thread':!f.normal||f.normal.y>.65?'floor':f.normal.y<-.65?'ceiling':'wall';
}
function land(f:SpiderMotion,w:FlyWorld){
 f.position.y=w.ground(f.position)+f.clearance!;f.normal=UP.clone();f.thread=null;f.heading.set(Math.cos(f.yaw),0,Math.sin(f.yaw));
}
/** G: on the floor, take hold of the faced surface; on a wall or the vault, let go on a thread;
 * on the thread, drop the rest of the way. */
export function toggleSpider(f:SpiderMotion,w:FlyWorld,pitch:number):boolean{
 if(f.thread){land(f,w);return true;}
 if(!onFloor(f)){
  const normal=f.normal!.clone(),anchor=f.position.clone();
  // off a wall it first swings clear of it
  if(Math.abs(normal.y)<.65){const out=anchor.clone().addScaledVector(normal,.08);if(w.valid(anchor,out))anchor.copy(out);}
  f.position.copy(anchor);f.thread={anchor,normal};f.normal=null;f.heading.set(Math.cos(f.yaw),0,Math.sin(f.yaw));
  return true;
 }
 if(!w.geometry)return false;
 // the floor is what it stands on already: only a wall or the vault counts
 const aim=flyView(f,pitch).forward,flat=(a:number)=>new Vector3(Math.cos(a),0,Math.sin(a));
 const hits=[aim,UP,flat(f.yaw+Math.PI/2),flat(f.yaw-Math.PI/2),flat(f.yaw+Math.PI)]
  .map((d,i)=>w.probe(f.position,d,f.clearance!+(i?.42:.72))).filter(h=>!!h&&h.normal.y<.65);
 return hits.some(h=>cling(f,h!,w,aim));
}
export function stepSpider(f:SpiderMotion,w:FlyWorld,input:{forward:number;strafe:number;vertical:number;yaw:number},dt:number){
 const t=Math.min(.10,Math.max(0,dt));
 if(!f.thread){
  stepFly(f,w,{...input,vertical:0},dt);return;
 }
 flyTurn(f,input.yaw);
 const before=f.position.y,v=Math.max(-1,Math.min(1,input.vertical));
 f.position.y=Math.min(f.thread.anchor.y,before+v*(v>0?SPIDER.climb:SPIDER.drop)*t);
 f.speed=Math.abs(f.position.y-before)/Math.max(t,.001);f.vertical=(f.position.y-before)/Math.max(t,.001);
 if(f.position.y<=w.ground(f.position)+f.clearance!)land(f,w);
 else if(v>0&&f.position.y>=f.thread.anchor.y-1e-4){
  // back where it let go: take hold again
  f.normal=f.thread.normal.clone();f.thread=null;
  const u=UP.clone().addScaledVector(f.normal,-UP.dot(f.normal));
  if(u.lengthSq()>.025)f.heading.copy(u.normalize());else f.heading.addScaledVector(f.normal,-f.heading.dot(f.normal)).normalize();
 }
}
export const spiderView=flyView;
