/** Augustin the prior reads at the pulpit, comes down to the brothers' east table, sits a while and
 * goes back to his reading. Like the other two he is only what the eye sees: no rules, no square of
 * the map and nothing in a save. He waits for whoever stands in his way or sits in his place. */
import {inTheWay,type Point} from './monasteryWalk';
import {PULPIT} from './monasterySolids';
import {HALL} from './bernardRound';

/** Metres in the house: where he stands to read, and his place on the bench. */
export const LECTERN:Point={x:50.42,z:10.18},SEAT:Point={x:50.4,z:16.62};
/** From the desk to his place: to the head of the pulpit stairs, down, past the pillar and in
 * between the bench and the table from its end. The last point is beside the seat. */
export const WAY:readonly Point[]=[LECTERN,{x:50.44,z:10.93},{x:50.44,z:12.15},{x:50.1,z:14.75},{x:50.1,z:SEAT.z}];
/** He faces the hall both at the desk and at the table. */
export const FACE_HALL=-Math.PI/2;

export const READ_MIN=120,READ_MAX=180,SIT_MIN=60,SIT_MAX=90;
/** Metres a second, and metres to one turn of the walk clip (two short steps). */
export const AUGUSTIN_SPEED=.45,AUGUSTIN_STRIDE=.56;
export const SETTLE_SECONDS=2.4,GET_UP_SECONDS=2.4;
const TURN=2.2;

export type AugustinPhase='reading'|'going'|'settling'|'sitting'|'rising'|'returning';
export interface AugustinState {
 phase:AugustinPhase;
 /** Seconds left of reading or sitting, or seconds into sitting down or getting up. */
 timer:number;
 x:number;z:number;yaw:number;
 /** 0 sitting, 1 standing; 0 standing still, 1 walking; 0 to 1 bent over the book. */
 up:number;gait:number;read:number;
 /** Metres walked, which sets the pace; the point of the way he walks to; times he has sat. */
 walked:number;leg:number;sits:number;
}

export function createAugustin():AugustinState{
 return {phase:'reading',timer:READ_MIN,x:LECTERN.x,z:LECTERN.z,yaw:FACE_HALL,up:1,gait:0,read:1,walked:0,leg:1,sits:0};
}

/** Seconds of reading after the `n`th sitting, and seconds of the `n`th sitting. */
export const readAfter=(n:number)=>READ_MIN+((n*37)%(READ_MAX-READ_MIN+1));
export const sitAfter=(n:number)=>SIT_MIN+((n*17)%(SIT_MAX-SIT_MIN+1));

// Midway along a tread he is at its height; between two he is on his way from one to the other
const RISES:readonly (readonly [number,number])[]=[
 [PULPIT.z+PULPIT.stairs[0].x0,PULPIT.top],
 ...PULPIT.stairs.map(s=>[PULPIT.z+(s.x0+s.x1)/2,s.top] as const),
 [PULPIT.z+PULPIT.stairs[PULPIT.stairs.length-1].x1+.15,0],
];
/** His place on the bench is taken from the moment he lets himself down until he has got up. */
export const onHisSeat=(a:AugustinState):boolean=>a.phase==='sitting'||a.phase==='rising'||(a.phase==='settling'&&a.timer>0);

/** Height of what is under him along his way. */
export function augustinFloor(z:number):number{
 if(z<=RISES[0][0])return PULPIT.top;
 for(let i=1;i<RISES.length;i++){
  const [from,high]=RISES[i-1],[to,low]=RISES[i];
  if(z<=to)return high+(low-high)*(z-from)/(to-from);
 }
 return 0;
}

const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(from:number,to:number,v:number)=>{const t=clamp((v-from)/(to-from));return t*t*(3-2*t);};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const near=(a:Point,b:Point,d:number)=>Math.hypot(a.x-b.x,a.z-b.z)<d;

/** Turns him towards `yaw`; true once he faces nearly that way. */
function face(a:AugustinState,yaw:number,dt:number):boolean{
 const d=wrap(yaw-a.yaw);
 a.yaw=wrap(a.yaw+Math.sign(d)*Math.min(Math.abs(d),TURN*dt));
 return Math.abs(wrap(yaw-a.yaw))<=.6;
}
/** Eases one of his measures towards 0 or 1. */
const towards=(v:number,to:number,dt:number)=>v+(to-v)*Math.min(1,dt*3);

/** One step of time. `eye` is where the player looks from, in metres. */
export function stepAugustin(a:AugustinState,dt:number,eye:Point|null):void{
 dt=Math.max(0,Math.min(.1,dt));
 if(!dt)return;
 a.read=towards(a.read,a.phase==='reading'?1:0,dt);
 const taken=!!eye&&near(eye,SEAT,1.2);
 if(a.phase==='reading'){
  face(a,FACE_HALL,dt);a.gait=towards(a.gait,0,dt);
  // The first time he waits for company; after that he keeps his own hours
  if(a.sits>0||(!!eye&&eye.x>HALL.x0&&eye.x<HALL.x1&&eye.z>HALL.z0&&eye.z<HALL.z1))a.timer=Math.max(0,a.timer-dt);
  if(a.timer>0||taken)return;
  a.phase='going';a.leg=1;return;
 }
 if(a.phase==='sitting'){
  a.timer-=dt;
  if(a.timer<=0){a.phase='rising';a.timer=0;}
  return;
 }
 if(a.phase==='settling'){
  // He does not sit down on anybody
  if(a.timer===0&&taken){a.gait=towards(a.gait,0,dt);return;}
  a.timer+=dt;a.gait=0;
  face(a,FACE_HALL,dt);
  a.x=WAY[WAY.length-1].x+(SEAT.x-WAY[WAY.length-1].x)*ease(.5,2,a.timer);
  a.up=1-ease(.6,2.2,a.timer);
  if(a.timer>=SETTLE_SECONDS){a.phase='sitting';a.up=0;a.x=SEAT.x;a.yaw=FACE_HALL;a.timer=sitAfter(a.sits);}
  return;
 }
 if(a.phase==='rising'){
  a.timer+=dt;
  a.up=ease(.2,1.8,a.timer);
  a.x=SEAT.x+(WAY[WAY.length-1].x-SEAT.x)*ease(.4,1.9,a.timer);
  if(a.timer>=GET_UP_SECONDS){a.phase='returning';a.up=1;a.x=WAY[WAY.length-1].x;a.leg=WAY.length-2;a.sits++;a.timer=0;}
  return;
 }
 const target=WAY[a.leg],dx=target.x-a.x,dz=target.z-a.z,d=Math.hypot(dx,dz);
 const heading=d>1e-6?Math.atan2(dx,dz):a.yaw;
 const blocked=!!eye&&inTheWay(a,eye,heading);
 const turned=face(a,blocked?a.yaw:heading,dt);
 a.gait=towards(a.gait,!blocked&&turned?1:0,dt);
 if(blocked||!turned)return;
 const move=Math.min(d,AUGUSTIN_SPEED*a.gait*dt);
 if(d>1e-6){a.x+=dx/d*move;a.z+=dz/d*move;a.walked+=move;}
 if(d-move>=1e-3)return;
 if(a.phase==='going'){
  if(a.leg<WAY.length-1)a.leg++;else{a.phase='settling';a.timer=0;}
 }else if(a.leg>0)a.leg--;
 else{a.phase='reading';a.timer=readAfter(a.sits);}
}
