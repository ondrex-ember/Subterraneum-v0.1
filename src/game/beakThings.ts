/** GOLDEN: small things a jackdaw can lift in its beak (docs/VTELENI.md). Data and rules only: where a thing lies, what
 * the bird may take and where it may let go. A thing for a new quest or a new map is one more entry here; the renderer,
 * the bird's R and the player's "Sebrat" take it up by themselves.
 *
 * Lifting is never written down. A thing is moved in the save only when it is let go, so a bird whose time runs out, a
 * reload or a change of floor leaves it where it was: nothing gets lost and nothing gets doubled. */
import {MONASTERY_FLOOR} from './monasteryData';
import {SHIPPED_CELLA_LAYOUT,cellaPoint,type CellaWallId} from './cellaLayout';
import {wallShown} from './cellaFeatures';
import type {ItemId} from './itemCatalog';
import type {GameState} from './types';
import {TILE_METERS} from './world/coords';

export interface BeakThing{
 id:string;floor:number;
 /** in squares, fractions included (the middle of square 31 is 31.5) */
 x:number;y:number;
 /** m above the floor of that square */
 h:number;
 item:ItemId;where:string;
 /** lies on this piece of the Cella: it moves with it in the layout editor and goes when the piece is not there */
 on?:CellaWallId;
}
export const BEAK_THINGS:readonly BeakThing[]=[
 // the first trial: higher than a man reaches, so only the bird gets it down
 {id:'cella_skrin_paklic',floor:MONASTERY_FLOOR,x:34.7,y:4.5,h:2.33,item:'lockpick',where:'nahoře na skříni s nářadím',on:'toolCabinet'},
];

/** m from the beak within which a thing is taken */
export const BEAK_REACH=.8;
/** m above the floor a man still reaches */
export const HAND_REACH=1.7;
/** m above what it falls on at which a thing let go comes to rest */
const RESTS=.03;

export interface BeakPlace{floor:number;x:number;y:number;h:number}
export interface BeakLying{thing:BeakThing;place:BeakPlace}

/** Where a thing lies now, or null when it is not to be had: already collected, or its piece of furniture is not there. */
export function beakPlace(state:GameState,thing:BeakThing):BeakPlace|null{
 const moved=state.beak?.[thing.id];
 if(moved===null)return null;
 if(moved)return {...moved};
 if(!thing.on)return {floor:thing.floor,x:thing.x,y:thing.y,h:thing.h};
 const map=state.floors[thing.floor];
 if(!map||!wallShown(map.cellaHidden,thing.on))return null;
 const [x,h,z]=cellaPoint(map.cellaLayout??SHIPPED_CELLA_LAYOUT,thing.on,[thing.x*TILE_METERS,thing.h,thing.y*TILE_METERS]);
 return {floor:thing.floor,x:x/TILE_METERS,y:z/TILE_METERS,h};
}
export function beakThingsOn(state:GameState,floor:number):BeakLying[]{
 return BEAK_THINGS.flatMap(thing=>{const place=beakPlace(state,thing);return place&&place.floor===floor?[{thing,place}]:[];});
}
/** What the bird with its head at this point (squares, squares, metres above the floor) can close its beak on. */
export function beakInReachOfBird(state:GameState,floor:number,x:number,y:number,h:number):BeakLying|null{
 let best:BeakLying|null=null,near=BEAK_REACH;
 for(const lying of beakThingsOn(state,floor)){
  const d=Math.hypot((lying.place.x-x)*TILE_METERS,(lying.place.y-y)*TILE_METERS,lying.place.h-h);
  if(d<=near){near=d;best=lying;}
 }
 return best;
}
/** What the player can pick up by hand: on the square he stands on or faces, and not up on something. */
export function beakInReachOfHand(state:GameState,front:{x:number;y:number}):BeakLying|null{
 const squares=[{x:state.x,y:state.y},front];
 return beakThingsOn(state,state.floor).find(({place})=>place.h<=HAND_REACH&&squares.some(at=>Math.floor(place.x)===at.x&&Math.floor(place.y)===at.y))??null;
}
/** A thing may only be let go over a plain floor square, so that a man can always come for it. */
export function canLetGo(state:GameState,floor:number,x:number,y:number):boolean{
 const tile=state.floors[floor]?.tiles[Math.floor(y)]?.[Math.floor(x)];
 return !!tile&&tile.kind==='floor';
}
/** The bird has let the thing go here, and it has come down on what lies under it, `under` metres above the floor: the
 * flags, a table, the top of a cupboard. Anything it may not do leaves the state as it was. */
export function letGo(state:GameState,id:string,x:number,y:number,under=0):GameState{
 const thing=BEAK_THINGS.find(t=>t.id===id);
 if(!thing||state.mode!=='playing'||state.activeEnemyId||!beakPlace(state,thing)||!canLetGo(state,state.floor,x,y))return state;
 const h=Number.isFinite(under)?Math.max(0,under)+RESTS:RESTS;
 return {...state,beak:{...state.beak,[id]:{floor:state.floor,x,y,h}}};
}
/** What a save says about things moved by beak; whatever is unknown or nonsense is let be. */
export function readBeak(value:unknown):NonNullable<GameState['beak']>{
 if(value===null||typeof value!=='object'||Array.isArray(value))return {};
 return Object.fromEntries(Object.entries(value as Record<string,unknown>).flatMap(([id,at]):[string,BeakPlace|null][]=>{
  if(!BEAK_THINGS.some(t=>t.id===id))return [];
  if(at===null)return [[id,null]];
  const {floor,x,y,h}=(at??{}) as Partial<BeakPlace>;
  return [floor,x,y,h].every(n=>typeof n==='number'&&Number.isFinite(n))?[[id,{floor,x,y,h} as BeakPlace]]:[];
 }));
}
