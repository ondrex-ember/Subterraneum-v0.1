/** A step, or a leap, over the lip of the pit in the free view: where the lip runs and how one flies down.
 * Plain rules, no drawing. What the landing costs is decided in the engine, once the feet strike the bottom.
 * On the grid the pit stays closed and only the rope leads down. */
import type {GameState} from './types';
import {CAVE_PIT} from './world/caveRelief';
import {TILE_METERS as S} from './world/coords';
import {onLevel} from './world/caveLevels';

/** Positions are in squares, heights in metres. */
export const PIT_AXIS={x:CAVE_PIT.cx/S,y:CAVE_PIT.cz/S};
/** Feet nearer the axis than this have nothing under them; one who creeps stops at the outer line. */
export const PIT_LIP=2.65/S,PIT_CREEP=2.85/S;
/** Below the lip the shaft has a shelf in it: the falling eyes stay this close to the axis. */
export const PIT_SHAFT=1.4/S;
const GRAVITY=9.81,HOP=3.1,DRAW_IN=.45;

export const pitOut=(x:number,y:number)=>Math.hypot(x-PIT_AXIS.x,y-PIT_AXIS.y);
/** A square of the pit seen from its rim: ground up to the lip, air past it. */
export function pitSquare(s:Pick<GameState,'floor'|'x'|'y'|'relief'>,tx:number,ty:number):boolean{
 return s.floor===3&&!onLevel(s)&&tx>=CAVE_PIT.x0&&tx<CAVE_PIT.x1&&ty>=CAVE_PIT.y0&&ty<CAVE_PIT.y1;
}
/** 1k6 for every ten feet fallen, at most twenty dice (SRD 5.2). */
export const fallDice=(metres:number)=>Math.min(20,Math.max(0,Math.floor(metres/3.048)));

export interface PitFall{t:number;x:number;y:number;vx:number;vy:number;height:number;rise:number;from:number;jumped:boolean}
/** `vx`, `vy` are squares a second. A leap goes up first and is fast enough to carry over the lip. */
export function startPitFall(x:number,y:number,vx:number,vy:number,jumped:boolean):PitFall{
 return {t:0,x,y,vx,vy,height:0,rise:jumped?HOP:0,from:Math.max(PIT_SHAFT,pitOut(x,y)),jumped};
}
/** A jump of the free view taken towards (`dx`, `dy`), a unit vector. */
export function startPitLeap(x:number,y:number,dx:number,dy:number):PitFall{
 const speed=Math.max(1.7,(pitOut(x,y)-PIT_SHAFT)/DRAW_IN);
 return startPitFall(x,y,dx*speed,dy*speed,true);
}
/** One frame of the way down; true when the bottom is reached. */
export function stepPitFall(f:PitFall,dt:number):boolean{
 f.t+=dt;
 f.rise-=GRAVITY*dt;
 f.height+=f.rise*dt;
 f.x+=f.vx*dt;f.y+=f.vy*dt;
 const drag=Math.exp(-2.5*dt);f.vx*=drag;f.vy*=drag;
 const most=f.from+(PIT_SHAFT-f.from)*Math.min(1,f.t/DRAW_IN),out=pitOut(f.x,f.y);
 if(out>most){f.x=PIT_AXIS.x+(f.x-PIT_AXIS.x)*most/out;f.y=PIT_AXIS.y+(f.y-PIT_AXIS.y)*most/out;}
 // nobody sinks into the floor while he is still over it
 if(pitOut(f.x,f.y)>PIT_LIP&&f.height<0){f.height=0;f.rise=0;}
 if(f.height>-CAVE_PIT.depth)return false;
 f.height=-CAVE_PIT.depth;
 return true;
}

/** How far the eyes sink on landing, `t` seconds after it; a bad landing lays one on the ground for a while. */
export interface Landing{t:number;hard:boolean}
export const landingBusy=(l:Landing|null):boolean=>!!l&&l.t<(l.hard?1.6:.25);
export const landingDone=(l:Landing):boolean=>l.t>=(l.hard?1.9:.55);
export function landingDip(l:Landing):number{
 const ease=(v:number)=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t);};
 return l.hard?1.05*ease(l.t/.14)*(1-ease((l.t-1.1)/.8)):.42*ease(l.t/.12)*(1-ease((l.t-.15)/.4));
}
