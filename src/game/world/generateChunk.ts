import type { DungeonTile } from '../types';
import {CHUNK,DIRS,VECTORS,Dir,caveChunk,edgeKey,edgeTile,hash32,rng32,tileIndex} from './coords';
import {CAVE_EDGES,caveTile} from './caveData';
import {populateChunk} from './populate';
import {generateV2} from './generateV2';
export const GENERATOR_VERSION=2;
export const isSupportedGeneratorVersion=(version:unknown):version is 1|2|3=>version===1||version===2||version===3;
export interface GeneratedChunk{readonly cx:number;readonly cy:number;readonly tiles:readonly DungeonTile[];readonly portals:Readonly<Partial<Record<Dir,number>>>;}
const N=CHUNK, TOTAL=N*N;
export function isEdgeOpen(cx:number,cy:number,dir:Dir):boolean{
 const [dx,dy]=VECTORS[dir];return caveChunk(cx,cy)||caveChunk(cx+dx,cy+dy)?Object.hasOwn(CAVE_EDGES,edgeKey(cx,cy,dir)):true;
}
export function getPortal(seed:number,version:number,cx:number,cy:number,dir:Dir):number{
 if(!isSupportedGeneratorVersion(version))throw new Error(`Unsupported generatorVersion ${version}`);
 const key=edgeKey(cx,cy,dir); if(!isEdgeOpen(cx,cy,dir))return -1;
 if(Object.hasOwn(CAVE_EDGES,key))return CAVE_EDGES[key];
 const [a,b]=key.slice(2).split(',').map(Number);
 return 2+hash32(seed,version,key.charCodeAt(0),a,b)%12;
}
const interior=(x:number,y:number)=>x>0&&x<N-1&&y>0&&y<N-1;
function flood(a:Uint8Array,start:number,seen=new Uint8Array(TOTAL)):number[]{
 if(!a[start]||seen[start])return [];
 const q=[start];seen[start]=1;
 for(let i=0;i<q.length;i++){const j=q[i],x=j%N,y=j/N|0;for(const [dx,dy] of VECTORS){
  const nx=x+dx,ny=y+dy;if(nx<0||nx>=N||ny<0||ny>=N)continue;
  const k=tileIndex(nx,ny);if(a[k]&&!seen[k]){seen[k]=1;q.push(k);}
 }}
 return q;
}
function freezeTile(tile:DungeonTile):DungeonTile{if(tile.loot){tile.loot.items.forEach(Object.freeze);Object.freeze(tile.loot.items);Object.freeze(tile.loot);}if(tile.note)Object.freeze(tile.note);return Object.freeze(tile);}
function generateV1(seed:number,cx:number,cy:number):GeneratedChunk{
 const portals:Partial<Record<Dir,number>>={};
 for(const d of DIRS){const p=getPortal(seed,1,cx,cy,d);if(p>=0)portals[d]=p;}
 if(caveChunk(cx,cy)){
  const tiles=Array.from({length:TOTAL},(_,i)=>freezeTile(caveTile(cx*N+i%N,cy*N+(i/N|0))));
  return Object.freeze({cx,cy,tiles:Object.freeze(tiles),portals:Object.freeze(portals)});
 }
 const random=rng32(hash32(seed,1,cx,cy,0x67656f));
 let a=new Uint8Array(TOTAL);
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++)a[tileIndex(x,y)]=random()<.45?0:1;
 for(let pass=0;pass<4;pass++){
  const b=new Uint8Array(TOTAL);
  for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){
   let rocks=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy)rocks+=1-a[tileIndex(x+dx,y+dy)];
   b[tileIndex(x,y)]=rocks>=5?0:rocks<=3?1:a[tileIndex(x,y)];
  }a=b;
 }
 const protect=new Uint8Array(TOTAL);
 const dig=(x:number,y:number,keep=false)=>{if(interior(x,y)){const i=tileIndex(x,y);a[i]=1;if(keep)protect[i]=1;}};
 const brush=(x:number,y:number,keep=false)=>{dig(x,y,keep);dig(x+1,y,keep);dig(x,y+1,keep);};
 const center=tileIndex(7,7);
 const path=(sx:number,sy:number,tx:number,ty:number,keep=false)=>{
  let x=sx,y=sy;brush(x,y,keep);
  while(x!==tx||y!==ty){
   if(x!==tx&&(y===ty||random()<.5))x+=Math.sign(tx-x);else y+=Math.sign(ty-y);
   brush(x,y,keep);
  }
 };
 brush(7,7,true);
 for(const d of DIRS){
  const p=portals[d];if(p===undefined)continue;
  for(let i=p-1;i<=p+1;i++){const [x,y]=edgeTile(d,i);a[tileIndex(x,y)]=protect[tileIndex(x,y)]=1;
   const [ix,iy]=edgeTile(d,i,1);dig(ix,iy,true);}
  const [x,y]=edgeTile(d,p,2);path(x,y,7,7,true);
 }
 // Connect large pockets to the main component, bury smaller pockets.
 let seen=new Uint8Array(TOTAL);flood(a,center,seen);
 for(let i=0;i<TOTAL;i++)if(a[i]&&!seen[i]){
  const pocket=flood(a,i);
  if(pocket.length<12){for(const k of pocket)a[k]=0;}
  else{path(i%N,i/N|0,7,7);seen=new Uint8Array(TOTAL);flood(a,center,seen);}
 }
 // Deterministic density balancing without breaking connectivity or portals.
 const order=Array.from({length:TOTAL},(_,i)=>i).sort((i,j)=>hash32(seed,cx,cy,i)-hash32(seed,cx,cy,j)||i-j);
 let count=a.reduce((s,v)=>s+v,0);
 const adjacent=(i:number)=>VECTORS.some(([dx,dy])=>a[tileIndex(i%N+dx,(i/N|0)+dy)]===1);
 while(count<103){let changed=false;for(const i of order){
  if(!a[i]&&interior(i%N,i/N|0)&&adjacent(i)){a[i]=1;count++;changed=true;if(count>=103)break;}
 }if(!changed)break;}
 while(count>153){let changed=false;
  for(const i of order){
   if(!a[i]||protect[i]||!interior(i%N,i/N|0))continue;
   if(VECTORS.every(([dx,dy])=>a[tileIndex(i%N+dx,(i/N|0)+dy)]))continue;
   a[i]=0;if(flood(a,center).length===count-1){count--;changed=true;if(count<=153)break;}else a[i]=1;
  }if(!changed)break;
 }
 // Content has a completely separate seed stream and cannot change geometry.
 const tiles:DungeonTile[]=Array.from(a,v=>({kind:v?'floor':'wall',procedural:true}));
 populateChunk(seed,1,cx,cy,tiles,protect);
 return Object.freeze({cx,cy,tiles:Object.freeze(tiles.map(freezeTile)),portals:Object.freeze(portals)});
}
export function generateChunk(seed:number,version:number,cx:number,cy:number):GeneratedChunk{
 if(!Number.isSafeInteger(cx)||!Number.isSafeInteger(cy))throw new RangeError('Invalid chunk coordinates');
 switch(version){case 1:return generateV1(seed,cx,cy);case 2:case 3:{const portals:Partial<Record<Dir,number>>={};for(const d of DIRS){const p=getPortal(seed,version,cx,cy,d);if(p>=0)portals[d]=p;}return generateV2(seed,cx,cy,portals,freezeTile,version);}default:throw new Error(`Unsupported generatorVersion ${version}`);}
}
