import type {GameState,DungeonTile} from '../types';
import type {ItemId} from '../itemCatalog';
import {CHUNK,TILE_METERS,caveChunk,hash32,address,tileIndex,VECTORS} from './coords';
import {worldLayout} from './worldLayout';
import {getChunk,tileAt} from './worldStore';
import type {GeneratedChunk} from './generateChunk';

export type ForageKind='harvest_root'|'dry_moss'|'resin_root'|'harvest_stones'|'harvest_mushrooms';
export const FORAGE_RENEWAL:Readonly<Record<Exclude<ForageKind,'harvest_stones'>,number>>={harvest_root:120,dry_moss:180,resin_root:200,harvest_mushrooms:96};
export type ForageAnchor={growth?:number;kind:ForageKind;item:ItemId;amount:number;label:string;index:number;tx:number;ty:number;x:number;y:number;z:number;angle:number;phase:number};
const defs={
 harvest_root:{item:'cave_root',amount:1,label:'Sebrat suchý kořen'},
 dry_moss:{item:'dry_moss',amount:1,label:'Sebrat suchý mech'},
 resin_root:{item:'pine_resin',amount:1,label:'Seškrábnout pryskyřici'},
 harvest_stones:{item:'cave_stone',amount:4,label:'Sebrat kameny (4)'},
 harvest_mushrooms:{item:'cave_mushroom',amount:2,label:'Sebrat jedlé jeskynní houby (2)'},
} as const;
const firstEntry=(cx:number,cy:number)=>cx===0&&cy===-1?tileIndex(8,15):cx===2&&cy===0?tileIndex(0,8):cx===1&&cy===2?tileIndex(8,0):null;
const solid=(t:DungeonTile|undefined)=>!t||t.kind==='wall'||t.kind==='fixture';
/** A separate content stream: immutable original tiles, not simulation RNG,
 * roof sampling, chalk, health, loot changes, or visit order. */
export function forageAnchors(seed:number,version:number,cx:number,cy:number,tiles:readonly DungeonTile[]):ForageAnchor[]{
 if(version!==2||caveChunk(cx,cy))return [];
 const layout=worldLayout(seed,cx,cy),entry=firstEntry(cx,cy);
 if(['chapel','forge','camp','ossuary'].includes(layout))return [];
 const wet=layout==='cistern'||layout==='fissure';
 const dist=new Int16Array(CHUNK*CHUNK).fill(-1);
 if(entry!==null){
  const q=[entry];dist[entry]=0;
  for(let i=0;i<q.length;i++){
   const j=q[i],x=j%CHUNK,y=Math.floor(j/CHUNK);
   for(const [dx,dy] of VECTORS){
    const nx=x+dx,ny=y+dy;if(nx<0||nx>=CHUNK||ny<0||ny>=CHUNK)continue;
    const k=tileIndex(nx,ny);
    if(dist[k]<0&&!solid(tiles[k])){dist[k]=dist[j]+1;q.push(k);}
   }
  }
 }
 const candidates=tiles.flatMap((t,index)=>{
  const lx=index%CHUNK,ly=Math.floor(index/CHUNK);
  if(lx<1||ly<1||lx>14||ly>14||t.kind!=='floor'||t.loot||t.note||entry!==null&&dist[index]<0)return [];
  const wall=VECTORS.filter(([dx,dy])=>solid(tiles[tileIndex(lx+dx,ly+dy)]));
  const nextWater=VECTORS.some(([dx,dy])=>tiles[tileIndex(lx+dx,ly+dy)]?.kind==='water');
  if(!wall.length)return [];
  return [{index,lx,ly,wall,nextWater}];
 });
 const result:ForageAnchor[]=[],used=new Set<number>();
 const add=(kind:ForageKind,salt:number)=>{
  const ranked=candidates.filter(c=>!used.has(c.index)&&(kind!=='dry_moss'||!c.nextWater))
   .map(c=>({...c,rank:(entry!==null?dist[c.index]*10:0)+hash32(seed,cx,cy,c.index,salt)/4294967296+(c.nextWater?1.5:0)}))
   .sort((a,b)=>a.rank-b.rank||a.index-b.index);
  const c=ranked[0];if(!c)return;
  used.add(c.index);const h=hash32(seed,cx,cy,c.index,salt),[dx,dz]=c.wall[h%c.wall.length];
  const tx=cx*CHUNK+c.lx,ty=cy*CHUNK+c.ly;
  result.push({kind,...defs[kind],index:c.index,tx,ty,
   x:(c.lx+.5)*TILE_METERS+dx*.79,y:kind==='resin_root'?.42:.025,z:(c.ly+.5)*TILE_METERS+dz*.79,
   angle:Math.atan2(dx,dz),phase:(h/4294967296)*Math.PI*2});
 };
 // A complete set at each first exit. Deeper, some places require hunting,
 // or bringing resin from drier pockets. No dry moss on wet shores.
 add('harvest_root',0x726f6f74);add('dry_moss',0x6472796d);
 if(entry!==null||hash32(seed,cx,cy,0x72657369)%100<(wet?32:72))add('resin_root',0x736d6f6c);
 add('harvest_stones',0x73746f6e);
 // Add only after all older anchors so their identity and depletion never shift.
 add('harvest_mushrooms',0x68756279);
 return result;
}
const anchorsCache=new WeakMap<GeneratedChunk,ForageAnchor[]>();
export function chunkForage(state:GameState,cx:number,cy:number):ForageAnchor[]{
 if(state.floor!==3||state.world.generatorVersion!==2||caveChunk(cx,cy))return [];
 const chunk=getChunk(state.world,cx,cy);
 let anchors=anchorsCache.get(chunk);
 if(!anchors){anchors=forageAnchors(state.world.seed,state.world.generatorVersion,cx,cy,chunk.tiles);anchorsCache.set(chunk,anchors);}
 return anchors.filter(a=>a.kind!=='harvest_mushrooms'||!state.world.fires?.[a.tx+','+a.ty]);
}
/** Three stable visual stages, evaluated from movement clock, not frame time.
 * Old Victus depletion records gradually renew after Lumen is installed. */
/** Piles replenish deterministically in 10–15 successful cave movements.
 * Other ingredients retain the exact Lumen renewal intervals. */
export function forageDuration(state:GameState,node:ForageAnchor):number{
 return node.kind==='harvest_stones'?10+hash32(state.world.seed,node.tx,node.ty,0x73746f6e)%6:FORAGE_RENEWAL[node.kind];
}
export function forageGrowth(state:GameState,kind:ForageKind,tile:DungeonTile|Partial<DungeonTile>|undefined):0|0.45|1{
 if(!tile?.forageTaken)return 1;
 if(kind==='harvest_stones')return (state.world.forageClock??0)>=(tile.forageReadyAt??15)?1:0;
 const duration=FORAGE_RENEWAL[kind],ready=tile.forageReadyAt??duration;
 const remaining=ready-(state.world.forageClock??0);
 return remaining<=0?1:remaining<=duration/2?.45:0;
}
export function forageAt(state:GameState,x:number,y:number):ForageAnchor|undefined{
 if(state.floor!==3||state.world.generatorVersion!==2)return;
 const {cx,cy,index}=address(x,y);
 const node=chunkForage(state,cx,cy).find(a=>a.index===index);
 if(!node)return;
 const tile=tileAt(state,3,x,y);
 return tile?.kind==='floor'&&forageGrowth(state,node.kind,tile)===1?node:undefined;
}
/** Directly ahead first so the button matches what the player faces. */
export function forageInReach(state:GameState,front:{x:number;y:number}):ForageAnchor|undefined{
 if(state.floor!==3||state.world.generatorVersion!==2)return;
 const occupied=state.enemies.some(e=>e.floor===3&&!e.defeated&&e.x===front.x&&e.y===front.y);
 return (occupied?undefined:forageAt(state,front.x,front.y))??forageAt(state,state.x,state.y);
}
