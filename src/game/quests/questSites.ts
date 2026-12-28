/** Reads the cave as it is and says where a quest may put something. Never changes the
 * world, never writes into the chunk cache and never touches the game's dice. */
import {CHUNK,VECTORS,chunkKey,tileIndex} from '../world/coords';
import {generateChunk} from '../world/generateChunk';
import {chunkRelief,withCaveRelief} from '../world/caveRelief';
import {chunkEnemies} from '../world/populate';
import {forageAnchors} from '../world/caveForage';
import {worldLayout,type WorldLayout} from '../world/worldLayout';
import {fireKey} from '../caveFire';
import {isPassable} from '../engine';
import type {DungeonEnemy,DungeonTile,GameState} from '../types';

const N=CHUNK,TOTAL=N*N;
/** At most this many chunks are generated for one scan. */
export const SCAN_LIMIT=12;
/** The ring never grows past this distance from the hand-made cave. */
export const FARTHEST_RING=12;

/** Chunks between (cx,cy) and the hand-made 2×2 cave; 0 is inside it. */
export const ringOf=(cx:number,cy:number)=>Math.max(0,-cx,cx-1,-cy,cy-1);
export const ringForLevel=(level:number):[number,number]=>level>=3?[3,5]:level===2?[2,3]:[1,2];

export interface CleanTile{x:number;y:number;fromPortal:number;}
export interface ChunkAffordance{
  cx:number;cy:number;ring:number;layout:WorldLayout;
  hasWater:boolean;
  /** Floor squares reachable from the edge of the chunk with nothing on them. */
  clean:CleanTile[];
  /** Living enemies of the chunk, as they spawn. */
  foes:DungeonEnemy[];
}

/** One pass over a 16×16 chunk. Water can be waded, so it connects, but nothing is put
 * into it; a pocket no edge of the chunk can reach is left out. */
export function analyzeTiles(tiles:readonly DungeonTile[],taken:(index:number)=>boolean):{hasWater:boolean;clean:{index:number;fromPortal:number}[]}{
  const open=tiles.map(t=>isPassable(t));
  const distance=new Int16Array(TOTAL).fill(-1),queue:number[]=[];
  for(let i=0;i<TOTAL;i++){
    const x=i%N,y=i/N|0;
    if(open[i]&&(x===0||y===0||x===N-1||y===N-1)){distance[i]=0;queue.push(i);}
  }
  for(let i=0;i<queue.length;i++){
    const j=queue[i],x=j%N,y=j/N|0;
    for(const [dx,dy] of VECTORS){
      const u=x+dx,v=y+dy;if(u<0||v<0||u>=N||v>=N)continue;
      const k=tileIndex(u,v);
      if(open[k]&&distance[k]<0){distance[k]=distance[j]+1;queue.push(k);}
    }
  }
  const clean:{index:number;fromPortal:number}[]=[];
  for(let i=0;i<TOTAL;i++){
    const t=tiles[i];
    if(distance[i]<0||t.kind!=='floor'||t.loot||t.note||t.chalkMark||taken(i))continue;
    clean.push({index:i,fromPortal:distance[i]});
  }
  return {hasWater:tiles.some(t=>t.kind==='water'),clean};
}

const fullyExplored=(bits:string|undefined)=>bits!==undefined&&bits===('f'.repeat(64));
const exploredAt=(bits:string|undefined,index:number)=>!!bits&&!!(parseInt(bits[index>>2],16)&(1<<(index&3)));

/** One chunk as a quest sees it: the generated tiles with the player's changes over them. */
export function analyzeChunk(state:GameState,cx:number,cy:number,reserved:ReadonlySet<string>=new Set()):ChunkAffordance{
  const {seed,generatorVersion}=state.world,key=chunkKey(cx,cy);
  const base=generateChunk(seed,generatorVersion,cx,cy).tiles,changes=state.world.changes[key];
  const tiles=changes||chunkRelief(cx,cy).length?base.map((t,i)=>withCaveRelief(changes?.[i]?{...t,...changes[i]}:t,cx*N+i%N,cy*N+(i/N|0))):base;
  const busy=new Set<string>();
  const dead=new Set(state.world.defeated);
  const foes=chunkEnemies(seed,generatorVersion,cx,cy,tiles).filter(e=>!dead.has(e.id));
  for(const e of foes)busy.add(`${e.x},${e.y}`);
  for(const [id,p] of Object.entries(state.world.roaming??{}))if(!dead.has(id))busy.add(`${p.x},${p.y}`);
  for(const f of forageAnchors(seed,generatorVersion,cx,cy,base))busy.add(`${f.tx},${f.ty}`);
  const explored=state.world.explored[key],fires=state.world.fires??{};
  const read=analyzeTiles(tiles,i=>{
    const x=cx*N+i%N,y=cy*N+(i/N|0);
    return exploredAt(explored,i)||busy.has(`${x},${y}`)||reserved.has(`${x},${y}`)||fires[fireKey(x,y)]!==undefined;
  });
  return {cx,cy,ring:ringOf(cx,cy),layout:worldLayout(seed,cx,cy,generatorVersion),hasWater:read.hasWater,foes,
    clean:read.clean.map(c=>({x:cx*N+c.index%N,y:cy*N+(c.index/N|0),fromPortal:c.fromPortal}))};
}

/** Chunk coordinates of a band of rings, in a fixed order. */
export function ringChunks(from:number,to:number):{cx:number;cy:number}[]{
  const result:{cx:number;cy:number}[]=[];
  for(let cy=-to;cy<=1+to;cy++)for(let cx=-to;cx<=1+to;cx++){
    const ring=ringOf(cx,cy);
    if(ring>=from&&ring<=to)result.push({cx,cy});
  }
  return result;
}

export interface Scan{chunks:ChunkAffordance[];generated:number;}

/** Looks around the hand-made cave: the chunks of the level's ring in an order drawn from
 * `random`, one at a time until `wanted` of them can hold something. When the near ring is
 * used up it looks further out, never past FARTHEST_RING or SCAN_LIMIT chunks. */
export function scanAffordances(state:GameState,random:()=>number,wanted=3,reserved:ReadonlySet<string>=new Set()):Scan{
  let [from,to]=ringForLevel(state.party.player.level);
  const chunks:ChunkAffordance[]=[];
  let generated=0;
  while(from<=FARTHEST_RING&&chunks.length<wanted&&generated<SCAN_LIMIT){
    const pool=ringChunks(from,Math.min(to,FARTHEST_RING)).filter(c=>!fullyExplored(state.world.explored[chunkKey(c.cx,c.cy)]));
    while(pool.length&&chunks.length<wanted&&generated<SCAN_LIMIT){
      const {cx,cy}=pool.splice(Math.floor(random()*pool.length),1)[0];
      generated++;
      const found=analyzeChunk(state,cx,cy,reserved);
      if(found.clean.length)chunks.push(found);
    }
    from=to+1;to+=2;
  }
  return {chunks,generated};
}

/** One scan shared by everything a board offers: every chunk is read once, SCAN_LIMIT at most. */
export interface Surveyor{chunk(cx:number,cy:number):ChunkAffordance|null;known():ChunkAffordance[];}
export function createSurveyor(state:GameState):Surveyor{
  const read=new Map<string,ChunkAffordance>();
  return {
    chunk(cx,cy){
      const key=chunkKey(cx,cy),found=read.get(key);
      if(found)return found;
      if(read.size>=SCAN_LIMIT)return null;
      const made=analyzeChunk(state,cx,cy);read.set(key,made);return made;
    },
    known:()=>[...read.values()],
  };
}

export interface Wanted{
  rings:[number,number];
  /** Told apart without reading the chunk. */
  layouts?:readonly WorldLayout[];
  where?:(cx:number,cy:number,layout:WorldLayout)=>boolean;
  /** The last ring worth walking to. */
  farthest?:number;
  /** Decided on the chunk as read. */
  fits?:(chunk:ChunkAffordance)=>boolean;
  /** Higher is tried first; squares of equal worth in random order. */
  prefer?:(cx:number,cy:number)=>number;
}

/** The first chunk that will do. Looks further out when the near rings have nothing, and
 * falls back to what has already been read when the reading budget is spent. */
export function findChunk(state:GameState,surveyor:Surveyor,random:()=>number,wanted:Wanted):ChunkAffordance|null{
  const {seed}=state.world,[near]=wanted.rings,farthest=Math.min(wanted.farthest??FARTHEST_RING,FARTHEST_RING);
  let [from,to]=wanted.rings;
  const suits=(c:ChunkAffordance)=>c.clean.length>0&&(wanted.fits?.(c)??true);
  const may=(cx:number,cy:number,layout:WorldLayout)=>(!wanted.layouts||wanted.layouts.includes(layout))&&(wanted.where?.(cx,cy,layout)??true);
  while(from<=farthest){
    const ranked=ringChunks(from,Math.min(to,farthest))
      .filter(c=>!fullyExplored(state.world.explored[chunkKey(c.cx,c.cy)])&&may(c.cx,c.cy,worldLayout(seed,c.cx,c.cy,state.world.generatorVersion)))
      .map(c=>({...c,worth:(wanted.prefer?.(c.cx,c.cy)??0)+random()})).sort((a,b)=>b.worth-a.worth);
    for(const {cx,cy} of ranked){
      const found=surveyor.chunk(cx,cy);
      if(!found)return surveyor.known().find(c=>c.ring>=near&&c.ring<=farthest&&may(c.cx,c.cy,c.layout)&&suits(c))??null;
      if(suits(found))return found;
    }
    from=to+1;to+=2;
  }
  return null;
}

/** Steps between a goal and the nearest enemy that a peaceful task tries to keep. */
export const KEEP_AWAY=4;

export const freeTiles=(chunk:ChunkAffordance,reserved?:ReadonlySet<string>)=>
  reserved?.size?chunk.clean.filter(c=>!reserved.has(`${c.x},${c.y}`)):chunk.clean;

/** A square a few steps from an animal that is to stand between the party and its goal. */
export function pickBy(chunk:ChunkAffordance,at:{x:number;y:number},random:()=>number,reserved?:ReadonlySet<string>):CleanTile|null{
  const pool=freeTiles(chunk,reserved).filter(c=>{const d=Math.abs(c.x-at.x)+Math.abs(c.y-at.y);return d>=2&&d<=5;});
  return pool.length?pool[Math.floor(random()*pool.length)]:null;
}

/** Steps from a square to within `radius` of another over the cave as it is, or null. Reads
 * the generator directly, so the game's chunk cache is left alone. */
export function pathSteps(state:GameState,from:{x:number;y:number},to:{x:number;y:number},radius=2,margin=2):number|null{
  const {seed,generatorVersion,changes}=state.world,read=new Map<string,boolean[]>();
  const low=(a:number,b:number)=>(Math.floor(Math.min(a,b)/N)-margin)*N,high=(a:number,b:number)=>(Math.floor(Math.max(a,b)/N)+margin+1)*N-1;
  const x0=low(from.x,to.x),x1=high(from.x,to.x),y0=low(from.y,to.y),y1=high(from.y,to.y);
  const open=(x:number,y:number)=>{
    const cx=Math.floor(x/N),cy=Math.floor(y/N),key=chunkKey(cx,cy);
    let tiles=read.get(key);
    if(!tiles){
      const changed=changes[key];
      tiles=generateChunk(seed,generatorVersion,cx,cy).tiles.map((t,i)=>isPassable(withCaveRelief(changed?.[i]?{...t,...changed[i]}:t,cx*N+i%N,cy*N+(i/N|0))));
      read.set(key,tiles);
    }
    return tiles[tileIndex(x-cx*N,y-cy*N)];
  };
  const seen=new Set([`${from.x},${from.y}`]);
  let front=[[from.x,from.y]];
  for(let steps=0;front.length;steps++){
    const next:number[][]=[];
    for(const [x,y] of front){
      if(Math.max(Math.abs(x-to.x),Math.abs(y-to.y))<=radius)return steps;
      for(const [dx,dy] of VECTORS){
        const u=x+dx,v=y+dy,key=`${u},${v}`;
        if(u<x0||v<y0||u>x1||v>y1||seen.has(key)||!open(u,v))continue;
        seen.add(key);next.push([u,v]);
      }
    }
    front=next;
  }
  return null;
}

/** A square for a quest object: off the chunk's doorsteps and away from enemies where
 * possible. A preference only, so a crowded chunk still has a square to offer. */
export function pickSite(chunk:ChunkAffordance,random:()=>number,reserved?:ReadonlySet<string>):CleanTile{
  const free=freeTiles(chunk,reserved);
  const calm=free.filter(c=>chunk.foes.every(e=>Math.abs(e.x-c.x)+Math.abs(e.y-c.y)>KEEP_AWAY));
  const near=calm.length?calm:free,inner=near.filter(c=>c.fromPortal>=2),pool=inner.length?inner:near;
  return pool[Math.floor(random()*pool.length)];
}
