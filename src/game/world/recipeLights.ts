/** Where daylight falls in and where old lanterns still burn. Scenery only: no tile, save or rule changes. */
import type {DungeonTile} from '../types';
import {CHUNK,TILE_METERS as S,VECTORS,caveChunk,hash32,tileIndex} from './coords';
import {recipeOf} from './recipe';

export interface RecipeLights{skylight?:{tx:number;ty:number};lanterns:{tx:number;ty:number;dx:number;dy:number;phase:number}[]}
const NONE:RecipeLights=Object.freeze({lanterns:[]});
/** Lanterns per chunk at most, and how far apart they hang. */
const LANTERNS=4,APART=4;

export function recipeLights(seed:number,version:number,cx:number,cy:number,tiles:readonly DungeonTile[],roof:(x:number,z:number)=>number):RecipeLights{
 const {light}=recipeOf(seed,version);
 if(caveChunk(cx,cy)||light!=='skylights'&&light!=='lanterns')return NONE;
 const kind=(x:number,y:number)=>tiles[tileIndex(x,y)]?.kind;
 const ox=cx*CHUNK,oy=cy*CHUNK,order=(x:number,y:number,salt:number)=>hash32(seed,ox+x,oy+y,salt);
 if(light==='skylights'){
  // Two chunks in three; under the opening the ground is clear, so the light has somewhere to land
  if(hash32(seed,cx,cy,0x736b79)%3===0)return NONE;
  const spots:{x:number;y:number;h:number}[]=[];
  for(let y=2;y<CHUNK-3;y++)for(let x=2;x<CHUNK-2;x++){
   if(![-1,0,1].every(dx=>[-1,0,1].every(dy=>['floor','water'].includes(kind(x+dx,y+dy)??''))))continue;
   if(roof((ox+x+.5)*S,(oy+y+.5)*S)>3.7)spots.push({x,y,h:order(x,y,0x736b79)});
  }
  if(!spots.length)return NONE;
  const s=spots.reduce((a,b)=>b.h<a.h?b:a);
  return {skylight:{tx:ox+s.x,ty:oy+s.y},lanterns:[]};
 }
 const spots:{x:number;y:number;dx:number;dy:number;h:number}[]=[];
 for(let y=1;y<CHUNK-1;y++)for(let x=1;x<CHUNK-1;x++){
  if(kind(x,y)!=='floor')continue;
  const walls=VECTORS.filter(([dx,dy])=>kind(x+dx,y+dy)==='wall');if(!walls.length)continue;
  const h=order(x,y,0x6c616d70),[dx,dy]=walls[h%walls.length];spots.push({x,y,dx,dy,h});
 }
 spots.sort((a,b)=>a.h-b.h);
 const hung:typeof spots=[];
 for(const s of spots)if(hung.length<LANTERNS&&hung.every(t=>Math.abs(t.x-s.x)+Math.abs(t.y-s.y)>=APART))hung.push(s);
 return {lanterns:hung.map(s=>({tx:ox+s.x,ty:oy+s.y,dx:s.dx,dy:s.dy,phase:s.h%628/100}))};
}
