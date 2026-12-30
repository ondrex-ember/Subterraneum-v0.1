/** The finished ambit: where its pieces stand, in metres of the precinct. Plain numbers, no drawing. */
import {cemeteryPosts} from './cemeteryData';
import {PLAN,PRECINCT,siteById} from './precinctData';
import {CHURCH_SOLIDS} from './churchSolids';
import type {Solid} from './ground';
import {undercroftSolids} from './undercroft';
import type {GameState} from './types';
import {TILE_METERS as S} from './world/coords';

/** The middle of the garth. The building fills the fifteen squares of the old site around it. */
export const CLOISTER={x:(8.5-PLAN.x0)*S,z:(29.5-PLAN.y0)*S} as const;
/** The four sides are the north one turned round the middle: north, east, south, west. */
export const SIDE_TURN=[0,-Math.PI/2,Math.PI,Math.PI/2] as const;
/** Eleven bays to a side; bay `j` is centred this far along the north side. */
export const bayAt=(j:number)=>-15+3*j;
export const BAYS=11,LANTERN_BAYS=[1,4,7,10] as const;
/** Which piece of the arcade stands where. The south side has no gate. */
export const bayPiece=(side:number,j:number):'first'|'bay'|'gate'|'last'=>j===0?'first':j===BAYS-1?'last':j===5&&side!==2?'gate':'bay';
/** A point of the north side, turned to `side`. */
export function turned(side:number,x:number,z:number):readonly [number,number]{
 const a=SIDE_TURN[side],c=Math.cos(a),s=Math.sin(a);
 return [x*c+z*s,-x*s+z*c];
}
/** The two lindens of the model, from the middle of the garth. */
export const LINDENS=[[-12.1,1.8],[12.9,1.8]] as const;

const post=(x:number,z:number,half:number,top:number):Solid=>({x0:CLOISTER.x+x-half,x1:CLOISTER.x+x+half,z0:CLOISTER.z+z-half,z1:CLOISTER.z+z+half,top});
const TRUNKS=LINDENS.map(([x,z])=>post(x,z,.45,8));
/** The piers of the arcade stand between walk and garth, one where two bays meet; the openings stay free. */
const PIERS=SIDE_TURN.flatMap((_,side)=>Array.from({length:BAYS},(_,j)=>{const [x,z]=turned(side,bayAt(j)-1.5,-16.49);return post(x,z,.3,5);}));
const churchyard=siteById('hrbitov')!;
const IN_THE_WAY:readonly Solid[]=[...TRUNKS,...PIERS,...cemeteryPosts((churchyard.x-PLAN.x0)*S,(churchyard.y-PLAN.y0)*S,S),...CHURCH_SOLIDS];
/** What a body cannot walk through here although the square itself is open. */
// up the church's tower (churchTower.ts) nothing of the ground floor is in the way
export const gardenSolids=(state:{floor:number;relief?:string;floors?:GameState['floors']}):readonly Solid[]=>state.floor===PRECINCT?state.relief==='loft'||state.relief==='turris'?[]:IN_THE_WAY:undercroftSolids(state);
