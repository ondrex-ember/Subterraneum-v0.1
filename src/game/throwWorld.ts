/** The floor the party is on, as a flying stone meets it: ground, water, holes, walls, furniture and bodies.
 * Reads the state only. */
import type {DungeonEnemy,DungeonTile,GameState} from './types';
import {isPassable} from './engine';
import {openOnFoot,monasterySolids} from './monasterySolids';
import {gardenSolids} from './cloisterData';
import {yardSolids,DUMMIES} from './physicsYard';
import {terrainHeight} from './ground';
import {depthAt,groundAt} from './ponds';
import {PLAN,PRECINCT,siteById} from './precinctData';
import {isIced} from './spells';
import {crackDepth} from './cracks';
import {tileAt} from './world/worldStore';
import {TILE_METERS as S,VECTORS} from './world/coords';
import {awarenessOf} from './enemyRoaming';
import {STONE_RADIUS,type Build,type ThrowBody,type ThrowWorld} from './stoneThrow';

/** Under a vault or a cave roof the stone meets stone overhead. */
export const INDOOR_CEILING=3;

/** How high what fills a square stands; 0 where a stone flies over the ground. */
function standing(floor:number,t:DungeonTile|undefined):number{
 if(!t)return Infinity;
 if(isPassable(t)||openOnFoot(t)||t.kind==='water'||t.kind==='cave_pool'||t.kind==='cave_pit')return 0;
 if(floor!==PRECINCT)return Infinity;
 // Out of doors most things have a top: a bed, a hedge, a well, a wall, a tree, a house
 if(t.kind==='bush_wall')return t.yard==='bed'?.3:t.yard==='hedge'||t.silva?.asset?.startsWith('shrub')?1.3:7;
 if(t.kind==='fixture'){
  if(t.site==='morava'||t.site==='brod'||t.site&&siteById(t.site)?.style==='pond')return 0;
  return t.site?.startsWith('studna')?1:6;
 }
 return t.kind==='wall'?3.3:6;
}

export const buildOf=(e:Pick<DungeonEnemy,'sprite'|'dnd'>):Build=>
 e.sprite==='stone_giant'?'giant':e.sprite==='spiderling'?'small':e.sprite==='wolf'?'hound'
 :e.dnd.archetype==='beast'||e.sprite==='spider_mother'?'beast':'man';

/** A foe as the real-time fight has it: its place in squares and what it is about. */
export interface MovedFoe{wx:number;wz:number;aiState?:string}
/** The way a creature is drawn looking: at rest the way it was left, fleeing away from the party, else at it. */
function front(state:GameState,e:DungeonEnemy,x:number,z:number,eye:{x:number;z:number},doing:string):{x:number;z:number}{
 if(doing==='idle'){const [fx,fz]=VECTORS[awarenessOf(e,state).facing];return {x:fx,z:fz};}
 const dx=eye.x-x,dz=eye.z-z,d=Math.hypot(dx,dz)||1,away=doing==='fleeing'?-1:1;
 return {x:dx/d*away,z:dz/d*away};
}

/** Where the foes of the floor stand, in metres. `moved` holds their places in real time; `eye` is the thrower's. */
export function foeBodies(state:GameState,moved?:ReadonlyMap<string,MovedFoe>,eye?:{x:number;z:number}):ThrowBody[]{
 const from=eye??{x:(state.x+.5)*S,z:(state.y+.5)*S};
 return state.enemies.filter(e=>e.floor===state.floor&&!e.defeated&&Math.abs(e.x-state.x)+Math.abs(e.y-state.y)<=8).map(e=>{
  const at=moved?.get(e.id),x=(at?at.wx:e.x+.5)*S,z=(at?at.wz:e.y+.5)*S;
  return {id:e.id,x,z,base:terrainHeight(state,x,z),build:buildOf(e),front:front(state,e,x,z,from,at?.aiState??'idle')};
 });
}

/** The straw men of the movement yard, while the yard is there. */
export const dummyBodies=(state:GameState):ThrowBody[]=>yardSolids(state).length
 ?DUMMIES.map(d=>({id:d.id,x:d.x,z:d.z,base:terrainHeight(state,d.x,d.z),build:'man' as const})):[];

export function throwWorld(state:GameState,outdoors:boolean,bodies:readonly ThrowBody[]):ThrowWorld{
 const tile=(x:number,z:number)=>tileAt(state,state.floor,Math.floor(x/S),Math.floor(z/S));
 return {
  floorAt(x,z){
   const tx=Math.floor(x/S),tz=Math.floor(z/S),t=tile(x,z),y=terrainHeight(state,x,z);
   if(state.floor===PRECINCT){
    const u=x/S+PLAN.x0,v=z/S+PLAN.y0,depth=depthAt(state.ponds,u,v);
    // under the ice of winter or of Glacies the ground answers with the ice itself, above the water
    if(depth>0&&y<groundAt(u,v)+depth)return {y,water:groundAt(u,v)+depth};
    if(t?.site==='morava'||t?.site==='brod')return {y,water:y};
   }
   if((t?.kind==='water'||t?.kind==='cave_pool')&&!isIced(state,state.floor,tx,tz))return {y,water:y};
   if(t?.kind==='cave_pit'||crackDepth(state.floor,x/S,z/S,STONE_RADIUS/S)>0)return {y,pit:true};
   return {y};
  },
  wallAt:(x,z)=>standing(state.floor,tile(x,z)),
  ceiling:outdoors?Infinity:INDOOR_CEILING,
  solids:[...yardSolids(state),...gardenSolids(state),...monasterySolids(state)],
  bodies,
 };
}
