/** CARSUS: independent, deterministic scenery layer. Never changes generated tiles,
 * saves, enemy positions or RPG RNG. All positions are in world metres. */
import type {DungeonTile} from '../types';
import {CHUNK,TILE_METERS as S,VECTORS,caveChunk,hash32,rng32} from './coords';
import {worldLayout,isRoom} from './worldLayout';
import {visualStyle} from './caveAppearance';
import {CAVE_PIT} from './caveRelief';
import {forageAnchors} from './caveForage';
export type KarstKind='boulder'|'slab'|'column'|'curtain'|'stalactite'|'root'|'garden'|'rimstone'|'talus'|'basin';
export interface KarstForm{kind:KarstKind;x:number;y:number;z:number;rx:number;rz:number;h:number;angle:number;seed:number;tx:number;ty:number;wet:boolean;fixed:boolean}
export type KarstTileAt=(x:number,y:number)=>DungeonTile|undefined;
const TAU=Math.PI*2;
const plain=(t:DungeonTile|undefined)=>t?.kind==='floor'&&!t.loot&&!t.note;
const wall=(t:DungeonTile|undefined)=>t?.kind==='wall';
const form=(kind:KarstKind,x:number,y:number,z:number,rx:number,rz:number,h:number,angle:number,seed:number,wet=false,fixed=false):KarstForm=>({kind,x,y,z,rx,rz,h,angle,seed,wet,fixed,tx:Math.floor(x/S),ty:Math.floor(z/S)});
/** Fixed locations carefully outside the rope, gallery crossing, camp, climbing steps and door recess.
 * The stones have no collision: whatever stands taller than a step (.3 m) is set against a wall. */
export function authoredKarst(cx:number,cy:number,tileAt:KarstTileAt,roof:(x:number,z:number)=>number):KarstForm[]{
 if(cx!==0||(cy!==0&&cy!==1))return [];
 const result:KarstForm[]=[];
 const add=(kind:KarstKind,x:number,z:number,rx:number,rz:number,h:number,a=0,y=0,wet=false,allowRelief=false)=>{
  const tx=Math.floor(x/S),ty=Math.floor(z/S),t=tileAt(tx,ty);
  if(!plain(t)&&!(allowRelief&&t?.kind==='cave_pit'))return;
  result.push(form(kind,x,y,z,rx,rz,h,a,hash32(1465,Math.round(x*100),Math.round(z*100),result.length),wet,true));
 };
 if(cy===1){
  // The actual sunlight cone lands at (24.95, 64.05); greenery follows it,
  // with a stone fringe kept west of the excavation and away from the rope.
  for(const [x,z,r,h] of [[24.25,62.15,.85,.67],[24.25,64.45,.90,.72],[25.85,62.15,.70,.50],[25.6,64.85,.64,.48],[23.25,63.15,.55,.44],[24.8,60.9,.55,.42]])add('garden',x,z,r,r*.75,h,.7,0,true);
  add('slab',25.9,63.6,.68,.94,.26,-.25,0,true);
  add('boulder',23.55,61.25,.78,.62,.27,.45,0,true);
  add('talus',26.05,65.35,.62,.78,.27,0,0,true);
  // Roots begin in solid roof outside the irregular mouth, not in the daylight opening.
  for(const [x,z,len,angle] of [[24.13,61.12,3.8,.7],[26.74,60.64,4.0,2.1],[24.24,62.48,2.85,1.3],[25.55,60.23,3.2,3.3]]){
   const top=roof(x,z)+.12;add('root',x,z,.21,.24,Math.min(len,top-3.1),angle,top,true);
  }
  // The first hall's limestone shoulders; anchor them in actual exterior walls.
  add('column',9.15,60.3,.77,1.18,Math.min(5.4,roof(9.15,60.3)-.12),0);
  add('slab',6.35,63.55,.88,1.22,.92,.16);
  add('slab',31.8,54.35,1.28,.68,1.02,-.35);
  add('curtain',31.9,58.25,1.18,.54,Math.min(3.2,roof(31.9,58.25)-2.5),-.18,roof(31.9,58.25)+.12);
  // Genuine below-grade stone at the bell shaft margin, outside the 1.75 m walkable disc.
  add('talus',CAVE_PIT.cx-2.18,CAVE_PIT.cz+.18,.26,.44,.49,.8,-CAVE_PIT.depth+.12,false,true);
  add('boulder',CAVE_PIT.cx+.23,CAVE_PIT.cz-2.23,.46,.25,.54,0,-CAVE_PIT.depth+.12,false,true);
 }else{
  // The second hall: a small stepped rimstone fan outside the deep pool cap,
  // north-west on the bank, independent of the existing spring and camp.
  for(const [x,z,rx,rz,h,a] of [[28.65,19.65,.90,.68,.19,.28],[27.10,19.85,.82,.62,.155,.15],[26.10,20.72,.69,.49,.125,-.24]])add('rimstone',x,z,rx,rz,h,a,0,true);
  add('slab',27.85,20.35,.62,.46,.22,.25,0,true);
  add('talus',25.45,20.0,.62,.63,.24,-.1,0,true);
  // Water-worn rock ribs and ceiling draperies beyond the navigable overhang.
  add('column',6.15,15.95,.80,1.22,Math.min(5.6,roof(6.15,15.95)-.12),0,0,true);
  add('slab',6.02,18.1,.96,1.12,.73,.11,0,true);
  add('column',38.75,13.2,.72,1.23,Math.min(5.4,roof(38.75,13.2)-.12),.23,0,true);
  for(const [x,z,rx,h,a] of [[28.5,16.9,.9,2.7,.1],[31.15,18.0,1.0,3.4,.15],[34.1,18.55,.83,2.65,-.35],[24.25,19.25,.58,2.1,.5]]){
   const top=roof(x,z)+.14;add('curtain',x,z,rx,.36,Math.min(h,top-2.75),a,top,true);
  }
  for(const [x,z,r,h] of [[29.2,20.3,.36,1.25],[27.7,17.4,.33,1.50],[31.6,18.8,.34,1.35],[32.6,15.8,.40,1.70]]){
   const top=roof(x,z)+.13;add('stalactite',x,z,r,r*.8,Math.min(h,top-2.8),0,top,true);
  }
  // Damp mineral margins, not sunlight plants in a dark hall.
  add('talus',24.5,25.25,.62,.65,.25,.4,0,true);
  add('slab',26.05,25.9,.46,.7,.21,-.5,0,true);
 }
 return result;
}
/** V2 side chambers get a few large geological compositions, never random objects
 * on a portal, loot or central route. Different seeds choose the margin and proportions. */
export function karstForms(seed:number,version:number,cx:number,cy:number,tileAt:KarstTileAt,roof:(x:number,z:number)=>number):KarstForm[]{
 if(caveChunk(cx,cy))return authoredKarst(cx,cy,tileAt,roof);
 if(version<2)return [];
 const layout=worldLayout(seed,cx,cy,version),style=visualStyle(seed,cx,cy,version);
 if(isRoom(layout))return []; // handmade chapel, camps, cistern, etc. stay authored
 // Never on a square with something to gather: a stone would bury the moss, root or mushroom.
 const cells=Array.from({length:CHUNK*CHUNK},(_,i)=>tileAt(cx*CHUNK+i%CHUNK,cy*CHUNK+Math.floor(i/CHUNK))!);
 const gather=new Set(forageAnchors(seed,version,cx,cy,cells).map(a=>a.index));
 const candidates:{tx:number;ty:number;dx:number;dz:number;rank:number}[]=[];
 for(let ly=2;ly<CHUNK-2;ly++)for(let lx=2;lx<CHUNK-2;lx++){
  const tx=cx*CHUNK+lx,ty=cy*CHUNK+ly;if(!plain(tileAt(tx,ty))||gather.has(ly*CHUNK+lx))continue;
  const sides=VECTORS.filter(([dx,dz])=>wall(tileAt(tx+dx,ty+dz)));
  const open=VECTORS.filter(([dx,dz])=>plain(tileAt(tx+dx,ty+dz))).length;
  if(!sides.length||open<2)continue;
  const h=hash32(seed,version,tx,ty,0x43415253),[dx,dz]=sides[h%sides.length];candidates.push({tx,ty,dx,dz,rank:h});
 }
 candidates.sort((a,b)=>a.rank-b.rank);
 const result:KarstForm[]=[],used:{tx:number;ty:number}[]=[],wet=style==='wet';
 const quota=layout==='dome'?7:layout==='fissure'?6:layout==='mine'?3:5;
 for(const c of candidates){
  if(used.length>=quota)break;if(used.some(p=>Math.hypot(p.tx-c.tx,p.ty-c.ty)<2.1))continue;
  const {tx,ty,dx,dz,rank}=c,r=rng32(rank),angle=Math.atan2(dz,dx),mx=(tx+.5)*S,mz=(ty+.5)*S;
  const wx=mx+dx*1.35,wz=mz+dz*1.35,top=roof(wx,wz),n=used.length;
  const add=(kind:KarstKind,x:number,y:number,z:number,rx:number,rz:number,h:number,a=angle)=>result.push(form(kind,x,y,z,rx,rz,h,a,hash32(rank,result.length,81),wet));
  if(wet&&n%3===0){
   // One small real floor cutout, below grade at the outer half-tile. No hazard or new water source.
   const qx=dx!==0?(dx>0?1:0):rank&1,qz=dz!==0?(dz>0?1:0):(rank>>>1)&1;
   add('basin',tx*S+(qx+.5)*S/2,0,ty*S+(qz+.5)*S/2,S/4,S/4,.17+r()*.12,0);
  }else if(layout==='dome'&&n%3===0&&top>4.1){
   add('column',wx,0,wz,.50+r()*.13,.91+r()*.39,Math.min(top+.07,5.1+r()*1.5));
  }else if(layout!=='mine'&&n%3===1&&top>3.9){
   add('curtain',mx+dx*.92,top+.10,mz+dz*.92,.66+r()*.28,.24+r()*.15,Math.min(1.7+r()*1.6,top-2.6));
   add('stalactite',mx+dx*.40,roof(mx+dx*.40,mz+dz*.40)+.10,mz+dz*.40,.25,.21,Math.min(1.1+r()*.4,roof(mx+dx*.40,mz+dz*.40)-2.7));
  }else{
   const shape=layout==='mine'?'talus':n%2?'slab':'boulder';
   if(wet&&n%2===0)add('rimstone',mx+dx*.95,0,mz+dz*.95,.48,.54,.15+r()*.10);
   else add(shape,wx,0,wz,.66+r()*.18,.90+r()*.22,layout==='mine'?.36+r()*.31:.58+r()*.65);
  }
  used.push(c);
 }
 return result;
}
/** The basin exactly replaces one 1.5 m sub-square in the renderer's floor. */
export function basinAt(forms:readonly KarstForm[],x0:number,z0:number){
 return forms.find(a=>a.kind==='basin'&&Math.abs(a.x-(x0+S/4))<.001&&Math.abs(a.z-(z0+S/4))<.001);
}
