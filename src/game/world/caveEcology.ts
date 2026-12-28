/** Visual-only ecology. Version 2 generated chunks ONLY; no persistence,
 * collision, loot, rules RNG or modification of the fixed 2×2 entrance. */
import type {DungeonTile} from '../types';
import {CHUNK,TILE_METERS,caveChunk,hash32,VECTORS} from './coords';
import {visualStyle} from './caveAppearance';
import {worldLayout} from './worldLayout';
import {recipeOf} from './recipe';
export type EcologyKind='mushroom'|'glow_mushroom'|'root'|'flower'|'moss'|'lichen'|'firefly'|'frog'|'snake'|'spider'|'beetle'|'centipede';
export interface EcologyAnchor{kind:EcologyKind;x:number;y:number;z:number;phase:number;angle:number;tx:number;ty:number}
const S=TILE_METERS;
type Candidate=EcologyAnchor&{rank:number};
const kinds:EcologyKind[]=['root','mushroom','glow_mushroom','flower','moss','lichen','firefly','frog','snake','spider','beetle','centipede'];
export function ecologyAnchors(seed:number,version:number,cx:number,cy:number,tileAt:(x:number,y:number)=>DungeonTile|undefined,roof:(x:number,z:number)=>number):EcologyAnchor[]{
 if(version<2||caveChunk(cx,cy))return [];
 const style=visualStyle(seed,cx,cy,version),layout=worldLayout(seed,cx,cy,version),wet=style==='wet',natural=layout==='fissure'||layout==='dome'||layout==='labyrinth',depth=Math.max(0,-cx,cx-1,-cy,cy-1);
 const quiet=layout==='chapel'||layout==='forge'||layout==='camp';
 if(quiet)return [];
 const ox=cx*CHUNK*S,oz=cy*CHUNK*S,lists=new Map<EcologyKind,Candidate[]>();
 const quota:Record<EcologyKind,number>={
  root:natural?3:1,mushroom:wet?5:natural?4:2,glow_mushroom:wet&&depth>=3&&hash32(seed,cx,cy,14)%4===0?1:0,
  flower:natural&&hash32(seed,cx,cy,17)%3===0?1:0,moss:wet?5:1,lichen:wet?3:4,
  firefly:wet?2:natural&&hash32(seed,cx,cy,23)%4===0?1:0,frog:wet?2:0,
  snake:natural?1:0,spider:2,beetle:2,centipede:wet?1:0,
 };
 const {life,light}=recipeOf(seed,version);
 if(light==='glow'){quota.glow_mushroom=5;quota.firefly+=2;}
 if(life==='green'){quota.root+=4;quota.flower+=4;quota.moss+=5;quota.mushroom+=3;quota.firefly+=1;}
 if(life==='spiders')quota.spider+=4;
 if(life==='cold'){quota.frog+=2;quota.snake+=2;}
 for(let ly=2;ly<CHUNK-2;ly++)for(let lx=2;lx<CHUNK-2;lx++){
  const tx=cx*CHUNK+lx,ty=cy*CHUNK+ly,t=tileAt(tx,ty);
  if(!t||t.kind!=='floor'||t.loot||t.note||t.chalkMark)continue;
  const mx=(tx+.5)*S,mz=(ty+.5)*S;
  const wall=VECTORS.filter(([dx,dy])=>['wall','fixture'].includes(tileAt(tx+dx,ty+dy)?.kind??'wall'));
  const water=VECTORS.some(([dx,dy])=>tileAt(tx+dx,ty+dy)?.kind==='water');
  const open=VECTORS.filter(([dx,dy])=>tileAt(tx+dx,ty+dy)?.kind==='floor').length;
  if(open<1&&!water)continue;
  const h=hash32(seed,version,tx,ty,0x65636f6c),a=h/4294967296*Math.PI*2;
  const [dx,dz]=wall[h%Math.max(1,wall.length)]??[0,0],angle=wall.length?Math.atan2(dx,dz):a;
  const add=(kind:EcologyKind,x:number,y:number,z:number,priority=0)=>{
   if(!quota[kind])return;
   const rank=hash32(seed,tx,ty,kinds.indexOf(kind),0x72616e6b)/4294967296+priority;
   const c={kind,x:x-ox,y,z:z-oz,phase:a,angle,tx,ty,rank};
   const list=lists.get(kind)??[];list.push(c);lists.set(kind,list);
  };
  if(wall.length){
   // Flora follows the margin, never the walkable center or existing room loot.
   const wx=mx+dx*.84,wz=mz+dz*.84,rx=mx+dx*1.14,rz=mz+dz*1.14;
   add('mushroom',wx,.02,wz);add('flower',wx,.025,wz);
   add('glow_mushroom',wx,.02,wz);
   add('moss',wx,.022,wz,water?1:0);
   add('lichen',rx,.6+(h%120)*.01,rz);
   if(roof(rx,rz)>3.1)add('root',rx,roof(rx,rz)-.03,rz);
   add('spider',wx,.055,wz);
   add('beetle',wx,.04,wz);
   add('centipede',wx,.035,wz);
   if(open>=2)add('snake',mx+dx*.46,.05,mz+dz*.46);
  }
  if(wet&&open>=1){add('frog',mx+dx*.52,.06,mz+dz*.52,water?2:0);add('firefly',mx,Math.min(1.35,roof(mx,mz)-.45),mz,water?1:0);}
  else if(open>=2)add('firefly',mx,1.3,mz);
 }
 const occupied=new Set<string>(),result:EcologyAnchor[]=[];
 for(const k of kinds){
  const ranked=(lists.get(k)??[]).sort((a,b)=>b.rank-a.rank);
  let count=0;
  for(const a of ranked){
   if(count>=quota[k])break;
   const cell=a.tx+','+a.ty;if(occupied.has(cell))continue;
   occupied.add(cell);const {rank,...anchor}=a;result.push(anchor);count++;
  }
 }
 return result;
}
