import {planSpiderNest} from '../spiderNest';
import type {DungeonTile} from '../types';
import {CHUNK,DIRS,VECTORS,Dir,edgeTile,hash32,rng32,tileIndex,caveChunk} from './coords';
import {worldLayout,isRoom,roomMask,roomAnchor,roomSpiderNest,ROOM_NOTES} from './worldLayout';
import {caveTile} from './caveData';
import {populateChunk} from './populate';
import type {GeneratedChunk} from './generateChunk';
import {OPEN,carveShape,hubOf,shapeAt,wetAt} from './recipeGround';

const N=CHUNK,TOTAL=N*N,inside=(x:number,y:number)=>x>=1&&y>=1&&x<N-1&&y<N-1;
/** Versions 2 and 3 share the way a chunk is put together. Every branch of version 3 hangs on `made`,
 * so a version-2 world stays the same to the last square. */
export function generateV2(seed:number,cx:number,cy:number,portals:Partial<Record<Dir,number>>,freezeTile:(t:DungeonTile)=>DungeonTile,version:2|3=2):GeneratedChunk{
 if(caveChunk(cx,cy))return Object.freeze({cx,cy,tiles:Object.freeze(Array.from({length:TOTAL},(_,i)=>freezeTile(caveTile(cx*N+i%N,cy*N+(i/N|0))))),portals:Object.freeze(portals)});
 const made=version===3,layout=worldLayout(seed,cx,cy,version),shape=made?shapeAt(seed,cx,cy):null;
 const hub:readonly [number,number]=made&&!isRoom(layout)?hubOf(seed,cx,cy):[7,7],[hx,hy]=hub,CENTER=tileIndex(hx,hy);
 const random=rng32(hash32(seed,2,cx,cy,0x67656f));
 const a=isRoom(layout)?roomMask(layout):new Uint8Array(TOTAL),protect=new Uint8Array(TOTAL);
 const dig=(x:number,y:number,keep=false)=>{if(inside(x,y)){const i=tileIndex(x,y);a[i]=1;if(keep)protect[i]=1;}};
 const rect=(x0:number,y0:number,x1:number,y1:number)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)dig(x,y);};
 const brush=(x:number,y:number,width:number,keep=false)=>{dig(x,y,keep);if(width>=2){dig(x+1,y,keep);dig(x,y+1,keep);}if(width>=3)dig(x+1,y+1,keep);};
 const path=(sx:number,sy:number,tx:number,ty:number,width:number,keep=false,bent=true)=>{
  let x=sx,y=sy;const horizontal=random()<.5;brush(x,y,width,keep);
  while(x!==tx||y!==ty){
   if(x!==tx&&(y===ty||(bent?random()<.52:horizontal)))x+=Math.sign(tx-x);else y+=Math.sign(ty-y);
   brush(x,y,width,keep);
  }
 };
 if(shape)carveShape(shape,seed,hub,{random,rect,path,dig:(x,y)=>dig(x,y),fill:(x,y)=>{if(inside(x,y))a[tileIndex(x,y)]=0;}});
 else if(layout==='dome'){
  const rx=5.75+random()*.68,ry=5.25+random()*.85,px=7.1+random()*.8,py=7.1+random()*.8;
  for(let y=1;y<15;y++)for(let x=1;x<15;x++){
   if(((x-px)/rx)**2+((y-py)/ry)**2<1+(random()-.5)*.24)dig(x,y);
  }
 }else if(layout==='fissure'){
  const alongX=random()<.5,flip=random()<.5;
  const transform=(x:number,y:number):[number,number]=>alongX?[x,flip?15-y:y]:[flip?15-y:y,x];
  const seg=(x:number,y:number,z:number,w:number,width=2)=>{const a=transform(x,y),b=transform(z,w);path(...a,...b,width,false,true);};
  // Two sinuous ribbons, connected by short switchbacks. Small rock pockets deliberately remain between them.
  seg(2,3,5,5);seg(5,5,8,3);seg(8,3,13,5);
  seg(2,11,5,9);seg(5,9,9,12);seg(9,12,13,10);
  seg(5,5,5,9,1);seg(10,4,10,11,1);
  for(const [x,y] of [[3,5],[11,8],[7,10]]){const [u,v]=transform(x,y);rect(u-1,v-1,u+1,v+1);}
 }else if(layout==='mine'){
  // Hand-hewn square rooms and straight galleries; clearly not another cellular cave.
  rect(3,3,6,6);rect(9,3,12,6);rect(3,9,6,12);rect(9,9,12,12);
  rect(7,2,8,13);rect(2,7,13,8);rect(6,5,9,6);rect(6,10,9,11);
 }else if(layout==='labyrinth'){
  for(const [x,y] of [[3,3],[11,3],[3,11],[11,11],[7,7]]){
   const rx=1.6+random()*1.5,ry=1.7+random()*1.4;
   for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if((dx/rx)**2+(dy/ry)**2<1+(random()-.5)*.25)dig(x+dx,y+dy);
   path(x,y,7,7,1,false,true);
  }
 }
 brush(hx,hy,shape==='tight'?1:3,true);
 for(const d of DIRS){
  const p=portals[d];if(p===undefined)continue;
  for(let i=p-1;i<=p+1;i++){
   const [x,y]=edgeTile(d,i);a[tileIndex(x,y)]=protect[tileIndex(x,y)]=1;
   const [u,v]=edgeTile(d,i,1);dig(u,v,true);
  }
  const [x,y]=edgeTile(d,p,2);
  // A second bend reduces the familiar central cross, and allows side rooms to feel distinct.
  const width=shape?(shape==='tight'||shape==='rifts'?1:2):layout==='fissure'||layout==='labyrinth'?1:2;
  const midpointX=d===0||d===2?Math.max(3,Math.min(12,p+(random()<.5?-2:2))):d===1?11:4;
  const midpointY=d===1||d===3?Math.max(3,Math.min(12,p+(random()<.5?-2:2))):d===0?4:11;
  path(x,y,midpointX,midpointY,width,true,layout!=='mine');
  path(midpointX,midpointY,hx,hy,width,true,layout!=='mine');
 }
 const flood=(start:number)=>{
  const seen=new Uint8Array(TOTAL),q=[start];seen[start]=1;
  for(let i=0;i<q.length;i++){const j=q[i],x=j%N,y=j/N|0;
   for(const [dx,dy] of VECTORS){const u=x+dx,v=y+dy;if(u<0||v<0||u>=N||v>=N)continue;const k=tileIndex(u,v);if(a[k]&&!seen[k]){seen[k]=1;q.push(k);}}
  }return {seen,q};
 };
 // Connect every authored chamber/pocket instead of deleting the distinctive spaces.
 let seen=flood(CENTER).seen;
 for(let i=0;i<TOTAL;i++)if(a[i]&&!seen[i]){path(i%N,i/N|0,hx,hy,1,false,layout!=='mine');seen=flood(CENTER).seen;}
 if(isRoom(layout)){const [x,y]=roomAnchor(layout);dig(x,y,true);for(const [dx,dy] of VECTORS)dig(x+dx,y+dy,true);}
 if(isRoom(layout)){
  const draft=roomSpiderNest(layout);
  if(draft){
   const [ax,ay]=roomAnchor(layout),dry:DungeonTile[]=Array.from(a,(open,i)=>({kind:!open?'wall':i===tileIndex(ax,ay)?'inscription':layout==='cistern'&&i%N>=6&&i%N<=9&&(i/N|0)>=5&&(i/N|0)<=10?'water':'floor'}));
   const plan=planSpiderNest(hash32(seed,2,cx,cy,0x6172616e),dry,[{x:ax,y:ay}],draft);
   if(plan)for(const p of [plan.mother,...plan.young])dig(p.x,p.y,true);
  }
 }
 const order=Array.from({length:TOTAL},(_,i)=>i).map(i=>({i,h:hash32(seed,2,cx,cy,i,0x62616c)})).sort((a,b)=>a.h-b.h||a.i-b.i).map(o=>o.i);
 let count=a.reduce((s,v)=>s+v,0);
 const adjacent=(i:number)=>VECTORS.reduce((s,[dx,dy])=>s+a[tileIndex(i%N+dx,(i/N|0)+dy)],0);
 const most=shape?OPEN[shape][1]:153,minimum=shape?OPEN[shape][0]:layout==='fissure'?104:layout==='labyrinth'?108:layout==='dome'?124:layout==='mine'?118:115;
 // Grow compact pockets in the wide rooms; favor continuity, not isolated single cells.
 while(count<minimum){
  let changed=false;
  for(const i of order)if(!a[i]&&inside(i%N,i/N|0)&&adjacent(i)>0){a[i]=1;count++;changed=true;if(count>=minimum)break;}
  if(!changed)break;
 }
 // Protect all portal paths and anchors. Trim only cells whose removal preserves connectivity.
 while(count>most){
  let changed=false;
  for(const i of order){if(!a[i]||protect[i]||!inside(i%N,i/N|0)||adjacent(i)===4)continue;
   a[i]=0;if(flood(CENTER).q.length===count-1){count--;changed=true;if(count<=most)break;}else a[i]=1;
  }if(!changed)break;
 }
 const tiles:DungeonTile[]=Array.from(a,v=>({kind:v?'floor':'wall',procedural:true}));
 if(isRoom(layout)){
  const [x,y]=roomAnchor(layout);tiles[tileIndex(x,y)]={kind:'inscription',procedural:true,note:{...ROOM_NOTES[layout]}};
  if(layout==='cistern')for(let yy=5;yy<=10;yy++)for(let xx=6;xx<=9;xx++){
   const i=tileIndex(xx,yy);if(tiles[i].kind==='floor')tiles[i]={kind:'water',procedural:true};
  }
 }
 if(made)for(let i=0;i<TOTAL;i++)if(tiles[i].kind==='floor'&&layout!=='forge'&&layout!=='camp'&&wetAt(seed,cx*N+i%N,cy*N+(i/N|0)))tiles[i]={kind:'water',procedural:true};
 populateChunk(seed,2,cx,cy,tiles,protect);
 return Object.freeze({cx,cy,tiles:Object.freeze(tiles.map(freezeTile)),portals:Object.freeze(portals)});
}
