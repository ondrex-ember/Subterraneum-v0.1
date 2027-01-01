import {GALLERY_SEAM} from './palusData';
/** Fixed v0.3 cellar/crypt expansion. The live blueprints are editable; this immutable
 * data records the shipped footprint for the connector registry and old-save migration.
 * Never overwrite a rebuilt map, existing objects or an already installed room. */
import raw from '../maps/static-infill-v03.json';
import type {DungeonTile,FloorMap,GameState,TileKind} from './types';
import type {StaticFloorBlueprint} from './mapBlueprints';

type Cell=readonly [x:number,y:number,char:'.'|'L'];
type Block={id:string;floor:number;cells:readonly Cell[];mirror?:{floor:number;dx:number;dy:number;id:string}};
type Historical={floor:number;name:string;size:readonly [number,number];legend:Record<string,TileKind>;rows:readonly string[]};
const data=raw as unknown as {version:number;blocks:readonly Block[];historical:readonly Historical[]};
export const INFILL_BLOCKS=data.blocks;
/** Nothing is behind the new grates yet, so opening one teaches nothing. */
export const INFILL_GRATE_XP=0;

type Placement={floor:number;x:number;y:number;kind:'floor'|'door_locked';owner:boolean};
export const INFILL_PLACEMENTS:readonly Placement[]=INFILL_BLOCKS.flatMap(b=>b.cells.flatMap(([x,y,ch])=>{
 const kind=ch==='L'?'door_locked' as const:'floor' as const;
 return [{floor:b.floor,x,y,kind,owner:true},...(b.mirror?[{floor:b.mirror.floor,x:x+b.mirror.dx,y:y+b.mirror.dy,kind,owner:false}]:[])];
}));
const placementsByFloor=new Map<number,Map<string,Placement>>();
for(const p of INFILL_PLACEMENTS){
 let m=placementsByFloor.get(p.floor);if(!m){m=new Map();placementsByFloor.set(p.floor,m);}
 m.set(p.x+','+p.y,p);
}
export const infillAt=(floor:number,x:number,y:number):Placement|undefined=>placementsByFloor.get(floor)?.get(x+','+y);
export const infillTile=(p:Placement):DungeonTile=>p.kind==='door_locked'?{kind:p.kind,lockDc:13}:{kind:p.kind};
/** Legacy installers use the pre-expansion shape. Do not mix the two migrations. */
export function withoutInfill(f:FloorMap):FloorMap{
 const m=placementsByFloor.get(f.id);if(!m)return f;
 return {...f,tiles:f.tiles.map((row,y)=>row.map((t,x)=>m.has(x+','+y)?{kind:'wall'}:t))};
}
const shape=(k:TileKind):TileKind=>k==='door_open'?'door_locked':k==='secret_open'?'secret_wall':k;
function historicalKindMatches(floor:number,x:number,y:number,actual:TileKind,want:TileKind):boolean{
 if(shape(actual)===want)return true;
 // A later official passage may already be open when the v0.3 chambers are migrated.
 if(floor===GALLERY_SEAM.floor&&x===GALLERY_SEAM.x&&y===GALLERY_SEAM.y&&actual==='floor'&&want==='wall')return true;
 if(floor!==2)return false;
 // The seeded wing, pickaxe and portal are installed independently, and may already have changed.
 if(x>=7&&x<=9&&y>=1&&y<=5)return ['wall','floor','water','gas','alcove'].includes(actual);
 if(x===3&&y===1&&actual==='alcove')return true;
 if(x===6&&y===11&&actual==='floor')return true;
 if(x===8&&y===14&&actual==='breach')return true;
 return false;
}
type SavedWorld=Pick<GameState,'floors'|'enemies'|'containers'|'crates'|'floor'|'x'|'y'>;
/** The first dug version of the S3 passage ran through (2,17), right under the shaft of the garden well. Saves that
 * have it get the square moved one west, with whoever and whatever stands there. Safe to run again. */
function moveFromUnderWell(s:SavedWorld):boolean{
 const h=data.historical.find(h=>h.floor===1)!,f=s.floors[1];
 if(!f||f.name!==h.name||f.width!==h.size[0])return false;
 const kind=(x:number,y:number)=>f.tiles[y]?.[x]?.kind;
 const west=f.tiles[17]?.[1];
 if(kind(2,17)!=='floor'||!west||west.kind!=='wall'||Object.keys(west).some(k=>k!=='kind'&&k!=='chalkMark'))return false;
 // only the shipped passage: open north and south of both squares
 if(![[1,16],[2,16],[1,18],[2,18]].every(([x,y])=>kind(x,y)==='floor')||kind(3,17)!=='wall')return false;
 const tiles=f.tiles.map(row=>[...row]),explored=f.explored.map(row=>[...row]);
 tiles[17][1]=tiles[17][2];tiles[17][2]={kind:'wall'};
 explored[17][1]=explored[17][1]||explored[17][2];
 s.floors={...s.floors,[1]:{...f,tiles,explored}};
 for(const o of [s,...s.enemies,...s.containers,...(s.crates??[])])if(o.floor===1&&o.x===2&&o.y===17)o.x=1;
 return true;
}
/** Applies only to a complete known pre-v0.3 floor, all target cells still plain rock.
 * New maps, partially edited rooms, unrelated shapes and occupied targets stay untouched.
 * Missing lazy floors are not made here. Existing explored flags and objects are preserved. */
export function installStaticInfill(s:SavedWorld):boolean{
 let changed=moveFromUnderWell(s);
 for(const h of data.historical){
  const f=s.floors[h.floor],m=placementsByFloor.get(h.floor);
  if(!f||!m||f.name!==h.name||f.width!==h.size[0]||f.height!==h.size[1])continue;
  if(![...m.values()].every(p=>{
   const t=f.tiles[p.y]?.[p.x];
   return t?.kind==='wall'&&Object.keys(t).every(k=>k==='kind');
  }))continue;
  if(!h.rows.every((row,y)=>row.split('').every((ch,x)=>{
   const t=f.tiles[y]?.[x];return !!t&&historicalKindMatches(h.floor,x,y,t.kind,h.legend[ch]);
  })))continue;
  if([s,...s.enemies,...s.containers,...(s.crates??[])].some(o=>o.floor===h.floor&&m.has(o.x+','+o.y)))continue;
  const tiles=f.tiles.map(row=>[...row]);
  for(const p of m.values())tiles[p.y][p.x]=infillTile(p);
  s.floors={...s.floors,[h.floor]:{...f,tiles}};changed=true;
 }
 return changed;
}

/** The gallery has one mask source. Keep its original ASCII outside it intact.
 * A new change to an occupied base square must be reconciled, not overwritten. */
export function addInfillBlueprint(bp:StaticFloorBlueprint):StaticFloorBlueprint{
 const rows=bp.rows.map(row=>row.split('')),tileProps={...bp.tileProps};
 for(const p of INFILL_PLACEMENTS.filter(p=>p.floor===bp.id)){
  if(rows[p.y]?.[p.x]!=='#'||tileProps[p.x+','+p.y])throw new Error('Dostavba: kolize '+bp.id+':'+p.x+','+p.y);
  rows[p.y][p.x]=p.kind==='door_locked'?'L':'.';
  if(p.kind==='door_locked')tileProps[p.x+','+p.y]={lockDc:13};
 }
 return {...bp,rows:rows.map(r=>r.join('')),tileProps};
}
const sharedCrypt=INFILL_PLACEMENTS.filter(p=>p.floor===2&&INFILL_BLOCKS.some(b=>!!b.mirror&&(b.floor===2&&b.cells.some(([x,y])=>x===p.x&&y===p.y)||b.mirror.floor===2&&b.cells.some(([x,y])=>x+b.mirror!.dx===p.x&&y+b.mirror!.dy===p.y))));
const currentSharedCrypt=(bp:StaticFloorBlueprint|undefined|null)=>!!bp&&bp.id===2&&bp.rows.length===29&&bp.rows.every(r=>r.length===11)&&sharedCrypt.every(p=>bp.rows[p.y][p.x]===(p.kind==='door_locked'?'L':'.')&&(!bp.tileProps?.[p.x+','+p.y]?.kind||bp.tileProps[p.x+','+p.y].kind===p.kind));
export function isInfillProjection(bp:StaticFloorBlueprint|undefined|null,x:number,y:number):boolean{
 return currentSharedCrypt(bp)&&sharedCrypt.some(p=>!p.owner&&p.x===x&&p.y===y);
}
/** Editor: shared topology stays fixed, but owners can receive content. Never
 * block a genuinely resized/rebuilt custom map or the non-shared rooms. */
export function protectInfillBlueprint(before:StaticFloorBlueprint,after:StaticFloorBlueprint):StaticFloorBlueprint{
 if(!currentSharedCrypt(before)||after.rows.length!==29||after.rows.some(r=>r.length!==11))return after;
 const rows=after.rows.map(r=>r.split('')),tileProps={...after.tileProps};let changed=false;
 for(const p of sharedCrypt){
  const key=p.x+','+p.y,props=tileProps[key];
  if(p.owner&&rows[p.y][p.x]===before.rows[p.y][p.x]&&(!props?.kind||props.kind===p.kind))continue;
  rows[p.y][p.x]=before.rows[p.y][p.x];
  const previous=before.tileProps?.[key];
  if(previous)tileProps[key]=previous;else delete tileProps[key];
  changed=true;
 }
 return changed?{...after,rows:rows.map(r=>r.join('')),tileProps}:after;
}
