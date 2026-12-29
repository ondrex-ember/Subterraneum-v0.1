/** Abbot Bernard gets up now and then: he pushes his chair back, takes his book, fetches his staff
 * from the wall, walks one slow round of the refectory with his head bowed and sits down again. Like
 * the walking brother it is only what the eye sees: no rules, no square of the map and nothing in a
 * save. He waits for whoever stands in his way. */
import {createWalk,stepWalk,inTheWay,WALK_LENGTH,type WalkState,type Point} from './monasteryWalk';
import {DAIS} from './monasterySolids';

/** Metres in the house: his place at the table, the spot beside his chair and below his staff. */
export const SEAT:Point={x:45,z:4.78};
const BESIDE:Point={x:43.9,z:4.75},AT_STAFF:Point={x:43.9,z:3.7};
/** From his seat to the oval: behind the guest's chair, down the step west of the table and in. */
export const WAY_OUT:readonly Point[]=[SEAT,BESIDE,AT_STAFF,{x:42,z:3.7},{x:41.6,z:4.2},{x:41.6,z:7},{x:43.2,z:9.3}];

/** The refectory, where his first rising is counted from the player's coming. */
export const HALL={x0:39,x1:51,z0:3,z1:27};
export const FIRST_RISE=30,REST_MIN=120,REST_MAX=180;
/** Metres a second, and metres to one turn of the walk clip (two short steps). */
export const ROUND_SPEED=.375,STRIDE=.6;
/** How far the chair goes back, and how long rising and sitting down take. */
export const CHAIR_BACK=.55,RISE_SECONDS=2.6,SIT_SECONDS=2.8;
/** He waits longer than the walking brother, who turns away first when the two meet. */
const PATIENCE=8,TURN=1.9,TAKE=1.2;

export type Phase='sitting'|'rising'|'out'|'round'|'back'|'settling';
export interface BernardState {
 phase:Phase;
 /** Seconds left of sitting, or seconds into rising, sitting down or a reach for the staff. */
 timer:number;
 x:number;z:number;yaw:number;
 /** 0 sitting, 1 standing; 0 standing still, 1 walking; metres walked, which sets the pace. */
 up:number;gait:number;walked:number;
 /** How far his chair is pushed back, metres; what is in his hands. */
 chair:number;book:boolean;staff:boolean;
 /** The point of the way he walks to; his round and the metres of it behind him. */
 leg:number;round:WalkState;went:number;
 /** How many times he has sat down again. */
 sits:number;
}

export function createBernard():BernardState{
 return {phase:'sitting',timer:FIRST_RISE,x:SEAT.x,z:SEAT.z,yaw:0,up:0,gait:0,walked:0,chair:0,book:false,staff:false,
  leg:1,round:createWalk(0),went:0,sits:0};
}

/** Seconds he sits after the `n`th walk: between two and three minutes, not twice the same in a row. */
export const restAfter=(n:number)=>REST_MIN+((n*47)%(REST_MAX-REST_MIN+1));

const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const ease=(from:number,to:number,v:number)=>{const t=clamp((v-from)/(to-from));return t*t*(3-2*t);};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const near=(a:Point,b:Point,d:number)=>Math.hypot(a.x-b.x,a.z-b.z)<d;
const chairPlace:Point={x:SEAT.x,z:SEAT.z-.55};

/** Height of the floor under him: the abbot's step or the floor of the hall. */
export const floorUnder=(x:number,z:number)=>z<DAIS.z+DAIS.depth/2+.05?DAIS.top*ease(DAIS.x-DAIS.width/2-.2,DAIS.x-DAIS.width/2+.2,x):0;

/** Turns him towards `yaw`; true once he faces nearly that way. */
function face(b:BernardState,yaw:number,dt:number):boolean{
 const d=wrap(yaw-b.yaw);
 b.yaw=wrap(b.yaw+Math.sign(d)*Math.min(Math.abs(d),TURN*dt));
 return Math.abs(wrap(yaw-b.yaw))<=.6;
}
const pace=(b:BernardState,walking:boolean,dt:number)=>{b.gait+=((walking?1:0)-b.gait)*Math.min(1,dt*3);};

/** One step towards the point of the way he is bound for; true when he has reached it. */
function stepTowards(b:BernardState,target:Point,dt:number,eye:Point|null,others:readonly Point[],sideways:boolean):boolean{
 const dx=target.x-b.x,dz=target.z-b.z,d=Math.hypot(dx,dz);
 if(d<1e-6)return true;
 const heading=Math.atan2(dx,dz);
 const blocked=[eye,...others].some(p=>!!p&&inTheWay(b,p,heading));
 // Beside the chair he steps sideways and does not turn: there is no room for it
 const turned=face(b,blocked?b.yaw:sideways?0:heading,dt);
 pace(b,!blocked&&turned,dt);
 if(blocked||!turned)return false;
 const move=Math.min(d,ROUND_SPEED*b.gait*dt);
 b.x+=dx/d*move;b.z+=dz/d*move;b.walked+=move;
 return d-move<1e-3;
}

/** One step of time. `eye` is where the player looks from, `others` who else is on foot. */
export function stepBernard(b:BernardState,dt:number,eye:Point|null,others:readonly Point[]=[]):void{
 dt=Math.max(0,Math.min(.1,dt));
 if(!dt)return;
 if(b.phase==='sitting'){
  // The first time he waits for company; after that he keeps his own hours
  const counts=b.sits>0||(!!eye&&eye.x>HALL.x0&&eye.x<HALL.x1&&eye.z>HALL.z0&&eye.z<HALL.z1);
  if(counts)b.timer=Math.max(0,b.timer-dt);
  // He does not push his chair into somebody
  if(b.timer>0||(eye&&near(eye,chairPlace,1.3)))return;
  b.phase='rising';b.timer=0;return;
 }
 if(b.phase==='rising'){
  b.timer+=dt;
  b.chair=CHAIR_BACK*ease(.3,1.3,b.timer);
  b.up=ease(.2,2.1,b.timer);
  b.book=b.timer>1.4;
  if(b.timer>=RISE_SECONDS){b.phase='out';b.leg=1;b.timer=0;b.up=1;}
  return;
 }
 if(b.phase==='settling'){
  b.timer+=dt;
  b.book=b.timer<.8;
  b.chair=CHAIR_BACK*(1-ease(.2,1.3,b.timer));
  b.up=1-ease(.6,2.4,b.timer);
  if(b.timer>=SIT_SECONDS){b.phase='sitting';b.up=0;b.chair=0;b.sits++;b.timer=restAfter(b.sits);}
  return;
 }
 if(b.phase==='round'){
  const w=b.round,x=w.x,z=w.z;
  stepWalk(w,dt,eye,{others,speed:ROUND_SPEED,patience:PATIENCE});
  const moved=Math.hypot(w.x-x,w.z-z);
  b.went+=moved;b.walked+=moved;b.x=w.x;b.z=w.z;b.yaw=w.yaw;b.gait=w.gait;
  const home=Math.min(w.s,WALK_LENGTH-w.s);
  if(b.went>WALK_LENGTH*.75&&home<.2){b.phase='back';b.leg=WAY_OUT.length-2;b.timer=0;}
  return;
 }
 const out=b.phase==='out';
 // By the wall: he faces it, and the staff changes hands
 if(near(b,AT_STAFF,.02)&&b.staff!==out){
  pace(b,false,dt);
  if(!face(b,Math.PI,dt))return;
  b.timer+=dt;
  if(b.timer>=TAKE){b.staff=out;b.timer=0;}
  return;
 }
 // The chair stays pushed back until he is past it, and goes back again as he comes home
 const pushed=out?b.leg<=2:b.leg<=1;
 b.chair=Math.max(0,Math.min(CHAIR_BACK,b.chair+(pushed?dt:-dt)*.8));
 const sideways=out?b.leg===1:b.leg===0;
 if(!stepTowards(b,WAY_OUT[b.leg],dt,eye,others,sideways))return;
 if(out){
  if(b.leg<WAY_OUT.length-1){b.leg++;return;}
  b.phase='round';b.round=createWalk(0);b.round.yaw=b.yaw;b.round.gait=b.gait;b.went=0;
 }else{
  if(b.leg>0){b.leg--;return;}
  face(b,0,dt);
  if(Math.abs(b.yaw)>.05){pace(b,false,dt);return;}
  b.phase='settling';b.timer=0;b.gait=0;b.x=SEAT.x;b.z=SEAT.z;b.yaw=0;
 }
}
