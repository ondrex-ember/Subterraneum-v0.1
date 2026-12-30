/** The church on its plot, in metres of the precinct: what of it stops a body, and how high its floor lies. */
import {CHURCH_WALLS,churchRise} from './churchData';
import {RAIL_AROUND,WALLS_WITHIN,inHole,stairDepth} from './churchStair';
import {PLAN,PRECINCT,siteById} from './precinctData';
import type {Solid} from './ground';
import {TILE_METERS as S} from './world/coords';

const site=siteById('kostel')!;
/** The north-west corner of the plot; the model of the church counts from here. */
export const CHURCH_AT={x:(site.x-PLAN.x0)*S,z:(site.y-PLAN.y0)*S} as const;
const placed=(walls:ReadonlyArray<readonly [number,number,number,number]>):readonly Solid[]=>
 walls.map(([x0,x1,z0,z1])=>({x0:CHURCH_AT.x+x0,x1:CHURCH_AT.x+x1,z0:CHURCH_AT.z+z0,z1:CHURCH_AT.z+z1,top:6}));
export const CHURCH_SOLIDS:readonly Solid[]=placed(CHURCH_WALLS);
const AROUND=placed(RAIL_AROUND),WITHIN=placed(WALLS_WITHIN),NONE:readonly Solid[]=[];
/** The rail or the walls of the stair down, for one who stands at x,z: which of the two depends on where he stands. */
export const stairSolids=(state:{floor:number},x:number,z:number):readonly Solid[]=>
 state.floor!==PRECINCT?NONE:inHole(x-CHURCH_AT.x,z-CHURCH_AT.z)?WITHIN:AROUND;
/** How far the floor at x,z of the precinct lies above the ground: the presbytery and the altar steps; below it
 * in the well of the stair down. */
export const churchGround=(state:{floor:number},x:number,z:number):number=>
 state.floor===PRECINCT?churchRise(x-CHURCH_AT.x,z-CHURCH_AT.z)-stairDepth(x-CHURCH_AT.x,z-CHURCH_AT.z):0;
