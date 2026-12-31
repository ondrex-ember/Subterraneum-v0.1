/** LAPIDES: single stones lying about, to be picked up and thrown. A layer of its own over the map, like the
 * springs: it changes no tile, enemy or roll, so every world and every save gets them. Natural ones are decided by
 * the place alone; a saved game keeps only which of them were picked up and where thrown ones came to rest.
 * Pure queries, and two small writes into a copy of the state the caller owns. */
import {isCellaFriend} from './cellaSpider';
import type {DungeonTile,GameState} from './types';
import {PLAN,PRECINCT,enclosed,woodland} from './precinctData';
import {CHUNK,TILE_METERS,caveChunk,chunkOf,hash32} from './world/coords';
import {getChunk,tileAt} from './world/worldStore';
import {worldLayout} from './world/worldLayout';
import {forageAnchors} from './world/caveForage';
import {chunkSprings} from './world/caveSprings';
import {reliefAt} from './world/caveRelief';
import {onLevel} from './world/caveLevels';

/** Party steps until a stone lies again where one was picked up. */
export const STONE_RETURNS=50;
/** Thrown stones the world remembers; the oldest sink into the ground. */
export const THROWN_LIMIT=40;

/** `x,y` in squares with a fraction (the middle of square 3,4 is 3.5,4.5); `seed` marks the world of a cave stone. */
export interface ThrownStone{floor:number;x:number;y:number;seed?:number}
/** A stone to be seen and picked up; `key` names a natural one. */
export interface LyingStone{floor:number;x:number;y:number;key?:string}

const SALT=0x4c415049;
/** One square of this many holds a stone. */
const IN_THE_WOODS=6,ON_A_PATH=13,IN_A_STRETCH=3;
/** Where one is always found: by the way out to the arboretum and at the way into the forest (plan squares). */
export const SURE_STONES:readonly (readonly [number,number])[]=[[4,8],[12,12]];

/** Where in its square a stone lies, no nearer to the edge than a quarter of a square. */
function spot(floor:number,tx:number,ty:number,h:number,key:string):LyingStone{
 return {floor,x:tx+.26+((h>>>7)%49)/100,y:ty+.26+((h>>>17)%49)/100,key};
}
const bare=(t:DungeonTile|undefined):t is DungeonTile=>!!t&&t.kind==='floor'&&!t.loot&&!t.note&&!t.site&&!t.gate&&!t.portal;

/** Forest, arboretum, the scrub behind the north wall, paths of the abbey and trails outside it. */
function onTheGrounds(state:GameState,tx:number,ty:number):LyingStone|undefined{
 const t=state.floors[PRECINCT]?.tiles[ty]?.[tx];
 if(!bare(t))return;
 const x=tx+PLAN.x0,y=ty+PLAN.y0,h=hash32(SALT,tx,ty);
 const sure=SURE_STONES.some(([a,b])=>a===x&&b===y);
 const woods=woodland(x,y)!==null||t.yard==='scrub';
 const way=t.yard==='path'&&enclosed(x,y)||t.yard==='trail';
 if(!sure&&!(woods&&h%IN_THE_WOODS===0)&&!(way&&h%ON_A_PATH===0))return;
 return spot(PRECINCT,tx,ty,h,`k:${tx},${ty}`);
}

const memo=new Map<string,readonly number[]>();
/** The squares of one stretch of cave that hold a stone, decided by its untouched rock. */
function stretch(state:GameState,cx:number,cy:number):readonly number[]{
 const {seed,generatorVersion:version}=state.world,id=`${seed}:${version}:${cx},${cy}`;
 let found=memo.get(id);
 if(found)return found;
 const tiles=getChunk(state.world,cx,cy).tiles;
 // The guardians' camp is a swept place with its own seats
 const swept=version>=2&&!caveChunk(cx,cy)&&worldLayout(seed,cx,cy,version)==='camp';
 const taken=new Set(forageAnchors(seed,version,cx,cy,tiles).map(a=>a.index));
 for(const s of chunkSprings(state,cx,cy))taken.add((s.y-cy*CHUNK)*CHUNK+s.x-cx*CHUNK);
 found=swept?[]:tiles
  .flatMap((t,index)=>{
   const x=cx*CHUNK+index%CHUNK,y=cy*CHUNK+Math.floor(index/CHUNK);
   return bare(t)&&!taken.has(index)&&reliefAt(x,y)===undefined?[{index,rank:hash32(seed,SALT,x,y)}]:[];
  })
  .sort((a,b)=>a.rank-b.rank||a.index-b.index).slice(0,IN_A_STRETCH).map(c=>c.index);
 memo.set(id,found);if(memo.size>256)memo.delete(memo.keys().next().value!);
 return found;
}
function inTheCave(state:GameState,tx:number,ty:number):LyingStone|undefined{
 const cx=chunkOf(tx),cy=chunkOf(ty),index=(ty-cy*CHUNK)*CHUNK+tx-cx*CHUNK;
 if(!stretch(state,cx,cy).includes(index)||tileAt(state,3,tx,ty)?.kind!=='floor')return;
 return spot(3,tx,ty,hash32(state.world.seed,SALT,tx,ty,1),`j:${state.world.seed}:${tx},${ty}`);
}

/** The natural stone of a square, unless it has been picked up of late. */
export function naturalStone(state:GameState,tx:number,ty:number):LyingStone|undefined{
 const s=state.floor===PRECINCT?onTheGrounds(state,tx,ty):state.floor===3?inTheCave(state,tx,ty):undefined;
 return s&&!((state.stonesTaken?.[s.key!]??0)>state.steps)?s:undefined;
}
const here=(state:GameState,s:ThrownStone)=>s.floor===state.floor&&(s.floor!==3||s.seed===state.world.seed);
const lying=(s:ThrownStone):LyingStone=>({floor:s.floor,x:s.x,y:s.y});

/** What lies on one square of the party's floor: thrown ones first, the latest on top. */
export function stonesOn(state:GameState,tx:number,ty:number):LyingStone[]{
 const thrown=(state.stones??[]).filter(s=>here(state,s)&&Math.floor(s.x)===tx&&Math.floor(s.y)===ty).reverse().map(lying);
 const own=naturalStone(state,tx,ty);
 return own?[...thrown,own]:thrown;
}
/** Every stone no farther than `reach` squares along either axis. */
export function stonesNear(state:GameState,reach:number):LyingStone[]{
 const out=(state.stones??[]).filter(s=>here(state,s)&&Math.abs(Math.floor(s.x)-state.x)<=reach&&Math.abs(Math.floor(s.y)-state.y)<=reach).map(lying);
 if(state.floor!==PRECINCT&&state.floor!==3)return out;
 for(let ty=state.y-reach;ty<=state.y+reach;ty++)for(let tx=state.x-reach;tx<=state.x+reach;tx++){
  const s=naturalStone(state,tx,ty);if(s)out.push(s);
 }
 return out;
}
/** Directly ahead first so the button matches what the player faces, then underfoot. */
export function stoneInReach(state:GameState,front:{x:number;y:number}):LyingStone|undefined{
 if(onLevel(state))return;
 const occupied=state.enemies.some(e=>!isCellaFriend(e)&&e.floor===state.floor&&!e.defeated&&e.x===front.x&&e.y===front.y);
 return (occupied?undefined:stonesOn(state,front.x,front.y)[0])??stonesOn(state,state.x,state.y)[0];
}

/** Takes a stone from the ground of this copy of the state. */
export function takeStone(state:GameState,stone:LyingStone):void{
 if(stone.key){
  const taken=Object.fromEntries(Object.entries(state.stonesTaken??{}).filter(([,until])=>until>state.steps));
  state.stonesTaken={...taken,[stone.key]:state.steps+STONE_RETURNS};
  return;
 }
 const i=(state.stones??[]).findIndex(s=>here(state,s)&&s.x===stone.x&&s.y===stone.y);
 if(i>=0)state.stones=state.stones!.filter((_,j)=>j!==i);
}
const squares=(metres:number)=>Math.round(metres/TILE_METERS*1000)/1000;
/** Remembers where a thrown stone came to rest; metres of the floor the party is on. */
export function restStone(state:GameState,x:number,z:number):void{
 const stone:ThrownStone={floor:state.floor,x:squares(x),y:squares(z),...(state.floor===3&&{seed:state.world.seed})};
 state.stones=[...(state.stones??[]),stone].slice(-THROWN_LIMIT);
}
/** Forgets the stone remembered at this place (metres). */
export function unrestStone(state:GameState,x:number,z:number):void{
 takeStone(state,{floor:state.floor,x:squares(x),y:squares(z)});
}

/** What a saved game may carry; anything else is dropped, never a reason to refuse the game. */
export function readStones(v:unknown):ThrownStone[]{
 if(!Array.isArray(v))return [];
 return v.filter((s):s is ThrownStone=>!!s&&typeof s==='object'&&Number.isInteger(s.floor)&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&(s.seed===undefined||Number.isInteger(s.seed))).slice(-THROWN_LIMIT);
}
export function readStonesTaken(v:unknown):Record<string,number>{
 if(!v||typeof v!=='object'||Array.isArray(v))return {};
 return Object.fromEntries(Object.entries(v).filter(([k,n])=>k.length<64&&Number.isSafeInteger(n)).slice(-400)) as Record<string,number>;
}
