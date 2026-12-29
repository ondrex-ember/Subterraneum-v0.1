/** The church on its plot, in metres of the precinct: what of it stops a body, and how high its floor lies. */
import {CHURCH_WALLS,churchRise} from './churchData';
import {PLAN,PRECINCT,siteById} from './precinctData';
import type {Solid} from './ground';
import {TILE_METERS as S} from './world/coords';

const site=siteById('kostel')!;
/** The north-west corner of the plot; the model of the church counts from here. */
export const CHURCH_AT={x:(site.x-PLAN.x0)*S,z:(site.y-PLAN.y0)*S} as const;
export const CHURCH_SOLIDS:readonly Solid[]=CHURCH_WALLS.map(([x0,x1,z0,z1])=>({x0:CHURCH_AT.x+x0,x1:CHURCH_AT.x+x1,z0:CHURCH_AT.z+z0,z1:CHURCH_AT.z+z1,top:6}));
/** How far the floor at x,z of the precinct lies above the ground: the presbytery and the altar steps. */
export const churchGround=(state:{floor:number},x:number,z:number):number=>state.floor===PRECINCT?churchRise(x-CHURCH_AT.x,z-CHURCH_AT.z):0;
