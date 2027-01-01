/** The flight out of doors: through the bifora of the Cella and back, over the abbey. The body stays on the floor of the
 * house; only the eyes, and what is drawn for them, go out. Card: docs/LET-VENKU.md. */
import {Vector3} from 'three';
import {CELL_SIZE} from './gothicVaultGeo';
import {terrainHeight} from './ground';
import {CELLA,CELLA_WINDOW} from './monasteryData';
import type {FlyHit,FlyMotion,FlyWorld} from './muscaMotion';
import {PLAN,PRECINCT,PRECINCT_H,PRECINCT_W,siteById} from './precinctData';
import type {GameState} from './types';

/** One opening seen from one side: its middle, the plane of the wall, half its width, sill and head, in metres, and
 * which way along z leads through it. */
export interface Opening {x:number;z:number;half:number;y0:number;y1:number;through:1|-1}

const cella=siteById('cella')!;
/** The bifora from inside the room: it looks south. */
export const WINDOW_IN:Opening={x:(CELLA_WINDOW.x+.5)*CELL_SIZE,z:(CELLA_WINDOW.y+1)*CELL_SIZE,half:.87,y0:.95,y1:3.1,through:1};
/** The same window on the front of the house, where precinctView.ts draws it. */
export const WINDOW_OUT:Opening={x:(CELLA_WINDOW.x-CELLA.dx-PLAN.x0)*CELL_SIZE+1.5,z:(cella.y+cella.h-PLAN.y0)*CELL_SIZE-.35,half:.98,y0:1.15,y1:2.9,through:-1};
/** How near the wall one has to come, on each side. */
export const REACH_IN=.5,REACH_OUT=.5;
/** Where the eyes are after passing: a little way off the wall, looking on. */
export const OUTSIDE_START={x:WINDOW_OUT.x,y:2.1,z:WINDOW_OUT.z+1.1,yaw:Math.PI/2};
export const INSIDE_BACK={x:WINDOW_IN.x+.48,y:2.1,z:WINDOW_IN.z-1,yaw:-Math.PI/2};

/** Pushing on into the opening: close to the wall, within the frame, headed through. */
export function atOpening(o:Opening,f:Pick<FlyMotion,'position'|'heading'|'normal'>,forward:number):boolean{
 const p=f.position,gap=(o.z-p.z)*o.through,reach=o.through>0?REACH_IN:REACH_OUT;
 return !f.normal&&forward>0&&f.heading.z*o.through>.35&&Math.abs(p.x-o.x)<o.half&&p.y>o.y0&&p.y<o.y1&&gap<reach&&gap>-.3;
}

/** Puts the eyes at one of the two places above, on the wing and at rest. */
export function placeFly(f:FlyMotion,at:{x:number;y:number;z:number;yaw:number}):void{
 f.position.set(at.x,at.y,at.z);f.heading.set(Math.cos(at.yaw),0,Math.sin(at.yaw));f.yaw=at.yaw;f.normal=null;f.speed=0;f.vertical=0;
}

/** The square outside the window; what the view takes for where "one stands". */
export const OUTSIDE_SQUARE={x:Math.floor(OUTSIDE_START.x/CELL_SIZE),y:Math.floor(OUTSIDE_START.z/CELL_SIZE)} as const;
/** What is drawn and flown through while the eyes are out: the same game seen from the grounds. It is never saved and
 * nothing is decided by it. No torch flies along, so the fly carries the light of one as it does indoors. */
export function flightView(s:GameState):GameState{
 return {...s,floor:PRECINCT,x:OUTSIDE_SQUARE.x,y:OUTSIDE_SQUARE.y,dir:2,relief:undefined,climb:undefined,dive:undefined,activeEnemyId:null,activeContainerId:null};
}

/** How far from the edge of the map the eyes turn back. */
const EDGE=1.5;
export const insideMap=(p:{x:number;z:number}):boolean=>p.x>EDGE&&p.z>EDGE&&p.x<PRECINCT_W*CELL_SIZE-EDGE&&p.z<PRECINCT_H*CELL_SIZE-EDGE;
/** The air over the grounds for muscaMotion.ts: walls are what is drawn, not squares of the plan. */
export function outdoorWorld(view:GameState,probe:(o:Vector3,d:Vector3,far:number)=>FlyHit|undefined,ready:()=>boolean):FlyWorld{
 return {geometry:true,open:true,probe,valid:(_a,b)=>ready()&&insideMap(b),
  // never down into the river or a dug pit
  ground:p=>Math.max(-.05,terrainHeight(view,p.x,p.z))};
}

/** How loud the wind is, 0 to 1: more the higher and the faster. */
export function windLevel(altitude:number,speed:number):number{
 const k=(v:number)=>Math.max(0,Math.min(1,v));
 return .22+.5*k((altitude-2)/30)+.28*k(speed/13);
}
