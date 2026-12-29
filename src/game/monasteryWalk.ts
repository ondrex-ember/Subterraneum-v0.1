/** A brother's thinking walk round the middle columns of the refectory: a long oval between
 * the abbot's step and the south windows, with a stop now and then. It is only what the eye sees:
 * no rules, no square of the map and nothing in a save. Whoever stands in his way is waited for,
 * and after a while he turns and goes the other way round. */

/** Metres in the house. The two straight sides run between the columns and the brothers' tables. */
export const WALK_WEST=43.2,WALK_EAST=46.8,WALK_NORTH=9.3,WALK_SOUTH=22.2;
const R=(WALK_EAST-WALK_WEST)/2,CX=(WALK_EAST+WALK_WEST)/2,SIDE=WALK_SOUTH-WALK_NORTH,ARC=Math.PI*R;
export const WALK_LENGTH=2*SIDE+2*ARC;
export const WALK_SPEED=.5;
/** How fast he turns on the spot, rad/s, and how long he waits for somebody before going back. */
const TURN=1.9,PATIENCE=3;

/** The point `s` metres along the oval: down the west side, round the south end, back up and round the north. */
export function walkPoint(s:number):{x:number;z:number;yaw:number}{
 s=((s%WALK_LENGTH)+WALK_LENGTH)%WALK_LENGTH;
 if(s<SIDE)return {x:WALK_WEST,z:WALK_NORTH+s,yaw:0};
 s-=SIDE;
 if(s<ARC){const a=s/R;return {x:CX-Math.cos(a)*R,z:WALK_SOUTH+Math.sin(a)*R,yaw:a};}
 s-=ARC;
 if(s<SIDE)return {x:WALK_EAST,z:WALK_SOUTH-s,yaw:Math.PI};
 const a=(s-SIDE)/R;return {x:CX+Math.cos(a)*R,z:WALK_NORTH-Math.sin(a)*R,yaw:Math.PI+a};
}

/** Where he stops to think: what he looks at (a yaw, 0 is south) and for how long. */
export const WALK_STOPS:readonly {s:number;yaw:number;seconds:number}[]=[
 // By the south windows
 {s:SIDE+ARC/2,yaw:0,seconds:7},
 // Half way up the east side, towards the windows
 {s:SIDE+ARC+SIDE*.55,yaw:Math.PI/2,seconds:5},
 // Before the abbot's table
 {s:2*SIDE+ARC+ARC/2,yaw:Math.PI,seconds:6},
];

export interface WalkState {s:number;way:1|-1;x:number;z:number;yaw:number;
 /** Seconds left of a stop and which one; seconds spent waiting for somebody. */
 rest:number;stop:number;waited:number;
 /** 0 standing, 1 walking, eased; `stride` is the angle of the pace, two steps to a turn. */
 gait:number;stride:number}

export function createWalk(s=3):WalkState{
 const p=walkPoint(s);return {s,way:1,x:p.x,z:p.z,yaw:p.yaw,rest:0,stop:-1,waited:0,gait:0,stride:0};
}

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Distance along the oval from `from` to `to` going `way`. */
const ahead=(from:number,to:number,way:1|-1)=>(((to-from)*way)%WALK_LENGTH+WALK_LENGTH)%WALK_LENGTH;

export interface Point {x:number;z:number}
/** Somebody at `eye` stands in front of him when he would walk with the heading `yaw`. */
export function inTheWay(w:Point,eye:Point,yaw:number):boolean{
 const dx=eye.x-w.x,dz=eye.z-w.z,d=Math.hypot(dx,dz);
 if(d>1.9)return false;
 const facing=d<.01?1:(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d;
 return facing>(d<1.2?-.2:.45);
}

/** Who else walks or stands in the hall, how fast this one goes and how long he waits. */
export interface Manner {others?:readonly Point[];speed?:number;patience?:number}

/** One step of time. `eye` is where the player looks from, in metres. */
export function stepWalk(w:WalkState,dt:number,eye:Point|null,{others=[],speed=WALK_SPEED,patience=PATIENCE}:Manner={}):void{
 dt=Math.max(0,Math.min(.1,dt));
 if(!dt)return;
 const heading=walkPoint(w.s).yaw+(w.way<0?Math.PI:0);
 const blocked=(!!eye&&inTheWay(w,eye,heading))||others.some(o=>inTheWay(w,o,heading));
 let target=heading,walking=false;
 if(w.rest>0){w.rest-=dt;target=WALK_STOPS[w.stop].yaw;w.waited=0;}
 else if(blocked){
  w.waited+=dt;target=w.yaw;
  if(w.waited>patience){w.way=w.way>0?-1:1;w.waited=0;w.stop=-1;}
 }else{w.waited=0;walking=true;}
 const turn=wrap(target-w.yaw);
 w.yaw=wrap(w.yaw+Math.sign(turn)*Math.min(Math.abs(turn),TURN*dt));
 // He sets off only when he has turned the way he is going
 if(Math.abs(wrap(target-w.yaw))>.6)walking=false;
 w.gait+=((walking?1:0)-w.gait)*Math.min(1,dt*3);
 if(!walking)return;
 const move=speed*w.gait*dt;
 const next=WALK_STOPS.findIndex((p,i)=>i!==w.stop&&ahead(w.s,p.s,w.way)<=move);
 w.s=(w.s+w.way*move+WALK_LENGTH)%WALK_LENGTH;
 // A short, heavy pace: about two thirds of a metre to a step
 w.stride=(w.stride+move/1.3*Math.PI*2)%(Math.PI*2);
 if(next>=0){w.stop=next;w.rest=WALK_STOPS[next].seconds;}
 else if(w.stop>=0&&ahead(WALK_STOPS[w.stop].s,w.s,w.way)>1)w.stop=-1;
 const p=walkPoint(w.s);w.x=p.x;w.z=p.z;
}
