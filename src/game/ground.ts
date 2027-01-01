import {SILVA_WEST,inSilvaWest,inSilvaCave,silvaGround,silvaCaveGround} from './silvaOccidentalisData';
import {PALUS,inPalus,inPalusTunnel,palusGround,tunnelGround} from './palusData';
/** Where the ground is and what stands on it, in metres. The free view takes the height of the eye from here,
 * the body walks and jumps on it, and whatever is drawn there is drawn from the same numbers.
 * Plain arithmetic, no drawing and no changes of the state. */
import {LACUS,inLacus,lacusGround} from './lacusData';
import {undercroftGround} from './undercroft';
import {PLAN,PRECINCT} from './precinctData';
import {churchGround} from './churchSolids';
import {towerGround} from './churchTower';
import {PONDS,groundAt,pondAt} from './ponds';
import {isIced} from './spells';
import {frozenPond,openHole} from './swim';
import {LEVELS,onLevel} from './world/caveLevels';
import {TILE_METERS as S} from './world/coords';
import type {GameState} from './types';

export type GroundState=Pick<GameState,'floor'|'x'|'y'|'relief'|'climb'|'frost'|'ponds'|'ice'>&Partial<Pick<GameState,'floors'>>;

/** The height of the ground at a point of the floor the party is on: the banks of the ponds, the ice on them,
 * the bottom of the pit and the top of the overhang. Boxes standing on it are not counted. */
export function terrainHeight(state:GroundState,x:number,z:number):number{
 // The bottom of the pit and the top of the overhang are ground of their own
 const level=onLevel(state);
 if(level==='pit'||level==='top')return LEVELS[level].height;
 // the floors and stairs of the tower are over a few squares only: the rest of the grounds keeps its own height
 const high=level?towerGround(level,state.climb,x,z):undefined;
 if(high!==undefined)return high;
 if(inSilvaWest(state))return silvaGround(x,z,state.floors?.[SILVA_WEST]);
 if(inSilvaCave(state))return silvaCaveGround(x,z);
 if(inPalus(state))return palusGround(x,z,state.floors?.[PALUS]);
 if(inPalusTunnel(state))return tunnelGround(z);
 if(inLacus(state))return lacusGround(x,z,state.floors?.[LACUS]);
 if(state.floor!==PRECINCT)return undercroftGround(state,x,z);
 const u=x/S+PLAN.x0,v=z/S+PLAN.y0;
 let h=groundAt(u,v);
 // On the ice of winter or of Glacies one stands on the water instead of wading in it.
 const at=pondAt(u,v);
 if(at&&((state.frost&&frozenPond(state.ponds,at.index)&&!openHole(state,Math.floor(x/S),Math.floor(z/S)))||isIced(state,PRECINCT,Math.floor(x/S),Math.floor(z/S))))
  h=Math.max(h,(state.ponds?.level[at.index]??PONDS[at.index].full)+.03);
 return h+churchGround(state,x,z);
}

/** A block in the world. Without `bottom` it stands on the ground; with it there is room underneath. */
export interface Solid {x0:number;x1:number;z0:number;z1:number;top:number;bottom?:number}

/** How far a round body of radius `r` at x,z reaches into the plan of a block; 0 when clear of it. */
export function penetration(o:Solid,x:number,z:number,r:number):number{
 const dx=Math.max(o.x0-x,0,x-o.x1),dz=Math.max(o.z0-z,0,z-o.z1);
 if(dx>0||dz>0)return Math.max(0,r-Math.hypot(dx,dz));
 return r+Math.min(x-o.x0,o.x1-x,z-o.z0,o.z1-z);
}

/** What the feet rest on at x,z: the ground, or the highest top under them that is not above `upTo`. */
export function supportAt(solids:readonly Solid[],terrain:number,x:number,z:number,upTo:number,foot:number):{y:number;solid:boolean}{
 let y=terrain,solid=false;
 for(const o of solids)if(o.top>y&&o.top<=upTo+1e-9&&penetration(o,x,z,foot)>0){y=o.top;solid=true;}
 return {y,solid};
}

/** The lowest underside over the head, or Infinity under the open sky. */
export function ceilingAt(solids:readonly Solid[],x:number,z:number,head:number,r:number):number{
 let least=Infinity;
 for(const o of solids)if(o.bottom!==undefined&&o.bottom>=head-.05&&o.bottom<least&&penetration(o,x,z,r)>0)least=o.bottom;
 return least;
}

/** Is a step stopped by the side of a block: one too high to step onto (`over`, the highest top the feet
 * clear) and not high enough to pass under (`head`). As with a crack, getting out is always allowed. */
export function blockedBy(solids:readonly Solid[],fromX:number,fromZ:number,toX:number,toZ:number,over:number,head:number,r:number):boolean{
 for(const o of solids){
  if(o.top<=over+1e-9||(o.bottom??-Infinity)>=head)continue;
  const to=penetration(o,toX,toZ,r);
  if(to>1e-9&&to>penetration(o,fromX,fromZ,r)+1e-9)return true;
 }
 return false;
}
