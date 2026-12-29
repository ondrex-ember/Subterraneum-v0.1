/** FONS: small springs in the walls of the cave. A layer of its own over the generated rock: it changes no tile,
 * enemy or roll, so every world and every save gets them. Pure; the renderer draws what this places. */
import type {DungeonTile,GameState} from '../types';
import {CHUNK,VECTORS,caveChunk,chunkOf,hash32,type Dir} from './coords';
import {getChunk,tileAt} from './worldStore';
import {worldLayout,isRoom} from './worldLayout';
import {forageAnchors} from './caveForage';
import {reliefAt} from './caveRelief';
import {recipeOf} from './recipe';
import {onLevel} from './caveLevels';

/** Water dripping into a small pool, a stone trough with a spout, a brook that wells out and runs along the wall. */
export type SpringKind='drip'|'trough'|'stream';
export const SPRING_KINDS:readonly SpringKind[]=['drip','trough','stream'];
export const SPRING_NAMES:Readonly<Record<SpringKind,string>>={drip:'Kapající pramen',trough:'Žlábek s pramenitou vodou',stream:'Zurčící pramínek'};
/** `x,y` is the square one stands on, `dir` the wall the water comes out of. */
export interface Spring{x:number;y:number;dir:Dir;kind:SpringKind}

/** The two hand-built halls: one of each kind, the first a few steps from the way in. */
const AUTHORED:readonly Spring[]=[
 {x:2,y:25,dir:3,kind:'drip'},
 {x:29,y:22,dir:1,kind:'trough'},
 {x:2,y:5,dir:3,kind:'stream'},
];
const SALT=0x464f4e53;
type World=GameState['world'];
const memo=new Map<string,Spring|null>();
/** The one spring a generated stretch of cave may hold, decided by its untouched rock. */
function generated(world:World,cx:number,cy:number):Spring|null{
 const {seed,generatorVersion:version}=world,id=`${seed}:${version}:${cx},${cy}`;
 const known=memo.get(id);if(known!==undefined)return known;
 let found:Spring|null=null;
 // The hand-made rooms keep what they have; in a dry world only every other stretch has water
 const room=version>=2&&isRoom(worldLayout(seed,cx,cy,version));
 const dry=recipeOf(seed,version).water==='dry'&&version===3&&!!(hash32(seed,SALT,cx,cy)&1);
 if(!room&&!dry){
  const tiles=getChunk(world,cx,cy).tiles;
  const at=(lx:number,ly:number):DungeonTile|undefined=>tiles[ly*CHUNK+lx];
  const gather=new Set(forageAnchors(seed,version,cx,cy,tiles).map(a=>a.index));
  let best=Infinity;
  for(let ly=2;ly<CHUNK-2;ly++)for(let lx=2;lx<CHUNK-2;lx++){
   const t=at(lx,ly);
   if(t?.kind!=='floor'||t.loot||t.note||gather.has(ly*CHUNK+lx)||reliefAt(cx*CHUNK+lx,cy*CHUNK+ly)!==undefined)continue;
   if(VECTORS.filter(([dx,dy])=>at(lx+dx,ly+dy)?.kind==='floor').length<2)continue;
   for(let d=0;d<4;d++){
    const [dx,dy]=VECTORS[d];
    // rock behind the face and beside it, so the water comes out of a wall and not out of a lone pillar
    if(at(lx+dx,ly+dy)?.kind!=='wall'||at(lx+2*dx,ly+2*dy)?.kind!=='wall')continue;
    const rank=hash32(seed,SALT,cx*CHUNK+lx,cy*CHUNK+ly,d);
    if(rank<best){best=rank;found={x:cx*CHUNK+lx,y:cy*CHUNK+ly,dir:d as Dir,kind:SPRING_KINDS[hash32(seed,SALT,cx,cy,7)%3]};}
   }
  }
 }
 memo.set(id,found);if(memo.size>256)memo.delete(memo.keys().next().value!);
 return found;
}
/** A mined wall or a built-over square takes its spring with it. */
function stillThere(state:GameState,s:Spring):boolean{
 const [dx,dy]=VECTORS[s.dir];
 return tileAt(state,3,s.x,s.y)?.kind==='floor'&&tileAt(state,3,s.x+dx,s.y+dy)?.kind==='wall';
}
export function chunkSprings(state:GameState,cx:number,cy:number):Spring[]{
 const all=caveChunk(cx,cy)?AUTHORED.filter(s=>chunkOf(s.x)===cx&&chunkOf(s.y)===cy):[generated(state.world,cx,cy)];
 return all.filter((s):s is Spring=>!!s&&stillThere(state,s));
}
/** The spring within reach: on its square and facing the water. */
export function springFacing(state:GameState):Spring|undefined{
 if(state.floor!==3||onLevel(state))return;
 return chunkSprings(state,chunkOf(state.x),chunkOf(state.y)).find(s=>s.x===state.x&&s.y===state.y&&s.dir===state.dir);
}
/** Every spring no farther than `reach` squares, nearest first. */
export function springsNear(state:GameState,reach:number):Spring[]{
 if(state.floor!==3)return [];
 const near=(s:Spring)=>Math.hypot(s.x-state.x,s.y-state.y),out:Spring[]=[];
 for(let cy=chunkOf(state.y-reach);cy<=chunkOf(state.y+reach);cy++)for(let cx=chunkOf(state.x-reach);cx<=chunkOf(state.x+reach);cx++)
  out.push(...chunkSprings(state,cx,cy).filter(s=>near(s)<=reach));
 return out.sort((a,b)=>near(a)-near(b));
}
