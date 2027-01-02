import {isSilvaWest,isSilvaCave} from './silvaOccidentalisData';
import {isPalus,isPalusTunnel} from './palusData';
/** Connectors (spojky): one physical place with two map representations.
 * Every shared place is registered here. Side-room masks share state but never
 * introduce a floor transition. The existing straight passages remain unchanged. */
import type {Direction,DungeonTile,FloorMap,GameState} from './types';
import {INFILL_BLOCKS,infillAt} from './staticInfill';

type Floors=GameState['floors'];
type Size=readonly [width:number,height:number];
type Cell=readonly [x:number,y:number];
type Column={floor:number;x:number;y0:number;y1:number};
type Mask={floor:number;cells:readonly Cell[]};
export interface Connector{
 id:string;
 owner:Column|Mask;
 twin:{floor:number;dx:number;dy:number};
 size:{owner:Size;twin:Size};
 /** A shared footprint, not a second route or floor transition. */
 mirrorOnly?:true;
 /** Single shared threshold, never mirrors unrelated neighbouring cells. */
 exactOnly?:true;
 /** A border one walks over (seams.ts). `out` leads off the owner map; off the twin it is the opposite way.
  * `land`: open country on both sides, so each map also draws a strip of the other, and `dressedBy` says
  * whose ground and growth lie on the shared squares in both pictures. */
 seam?:{out:Direction;land?:{dressedBy:'owner'|'twin'}};
}
const sizeOf=(floor:number):Size=>floor===2?[11,29]:[23,24];
export const CONNECTORS:readonly Connector[]=[
 {id:'well_passage',owner:{floor:2,x:5,y0:16,y1:27},twin:{floor:4,dx:12,dy:-16},size:{owner:[11,29],twin:[23,24]}},
 {id:'church_door',owner:{floor:4,x:8,y0:20,y1:21},twin:{floor:5,dx:-7,dy:-20},size:{owner:[23,24],twin:[21,19]}},
 ...INFILL_BLOCKS.flatMap(b=>b.mirror?[{
  id:b.mirror.id,owner:{floor:b.floor,cells:b.cells.map(([x,y])=>[x,y] as const)},
  twin:{floor:b.mirror.floor,dx:b.mirror.dx,dy:b.mirror.dy},
  size:{owner:sizeOf(b.floor),twin:sizeOf(b.mirror.floor)},mirrorOnly:true as const,
 }]:[]),
 {id:'palus_bank',owner:{floor:-2,x:46,y0:3,y1:3},twin:{floor:7,dx:-26,dy:38},size:{owner:[91,91],twin:[40,42]},exactOnly:true},
 {id:'silva_bank',owner:{floor:-2,x:10,y0:3,y1:3},twin:{floor:9,dx:24,dy:46},size:{owner:[91,91],twin:[51,50]},exactOnly:true},
 // the whole bank where the marsh meets the western forest
 {id:'silva_marsh',owner:{floor:7,x:0,y0:1,y1:40},twin:{floor:9,dx:50,dy:8},size:{owner:[40,42],twin:[51,50]},exactOnly:true,seam:{out:3,land:{dressedBy:'twin'}}},
 {id:'silva_cave',owner:{floor:8,x:0,y0:3,y1:3},twin:{floor:10,dx:18,dy:13},size:{owner:[12,65],twin:[19,18]},exactOnly:true,seam:{out:3}},
 {id:'palus_tunnel',owner:{floor:4,x:0,y0:13,y1:13},twin:{floor:8,dx:8,dy:50},size:{owner:[23,24],twin:[12,65]},exactOnly:true,seam:{out:3}},
];
export function connectorCells(c:Connector):readonly Cell[]{
 const o=c.owner;
 return 'cells' in o?o.cells:Array.from({length:o.y1-o.y0+1},(_,i)=>[o.x,o.y0+i] as const);
}
const isShape=(f:FloorMap|undefined,size:Size):f is FloorMap=>!!f&&f.width===size[0]&&f.height===size[1];
const at=(f:FloorMap,x:number,y:number)=>f.tiles[y]?.[x];
const grate=(t:DungeonTile)=>t.kind==='door_locked'||t.kind==='door_open';
/** Both representations must contain the same authored shared footprint. An unrelated
 * editor map (even when its dimensions match) is not linked. Open/closed is mutable state. */
export function linked(floors:Floors,c:Connector):boolean{
 const a=floors[c.owner.floor],b=floors[c.twin.floor];
 if(!isShape(a,c.size.owner)||!isShape(b,c.size.twin))return false;
 if(c.id==='silva_bank'){
  const p=at(a,10,3)?.portal,q=at(b,34,49)?.portal;
  if(!isSilvaWest(b)||at(a,10,3)?.yard!=='bank'||p?.targetFloor!==9||p.targetX!==34||p.targetY!==49||q?.targetFloor!==-2||q.targetX!==10||q.targetY!==3)return false;
 }
 if(c.id==='silva_marsh'&&(!isPalus(a)||!isSilvaWest(b)||at(a,0,18)?.kind!=='floor'||at(b,50,26)?.kind!=='floor'))return false;
 if(c.id==='silva_cave'&&(!isPalusTunnel(a)||!isSilvaCave(b)||at(a,0,3)?.kind!=='floor'||at(b,18,16)?.kind!=='floor'))return false;
 if(c.id==='palus_bank'&&(!isPalus(b)||at(a,46,3)?.portal?.targetFloor!==7||at(b,20,41)?.portal?.targetFloor!==-2))return false;
 if(c.id==='palus_tunnel'&&(!isPalusTunnel(b)||at(a,8,1)?.kind!=='hatch_up'))return false;
 return connectorCells(c).every(([x,y])=>{
  const one=at(a,x,y),two=at(b,x+c.twin.dx,y+c.twin.dy);
  if(!one||!two||one.kind==='wall'||two.kind==='wall')return false;
  if(!c.mirrorOnly)return true;
  const expected=infillAt(c.owner.floor,x,y)?.kind;
  return expected==='door_locked'?grate(one)&&grate(two):expected==='floor'&&one.kind==='floor'&&two.kind==='floor';
 });
}
type Spot={floor:number;x:number;y:number};
type Pair={connector:Connector;owner:Spot;twin:Spot;onOwner:boolean};
const contains=(c:Connector,x:number,y:number)=>connectorCells(c).some(([cx,cy])=>x===cx&&y===cy);
/** Explicit matched connector, never a global test of the two floor IDs. K4 has
 * opposite ownership from K2/K3 and the main passage. */
function pairs(floors:Floors,floor:number,x:number,y:number,beside=false):Pair[]{
 const found:Pair[]=[];
 for(const c of CONNECTORS){
  const onOwner=floor===c.owner.floor;
  if(!onOwner&&floor!==c.twin.floor)continue;
  const ox=onOwner?x:x-c.twin.dx,oy=onOwner?y:y-c.twin.dy;
  const exact=contains(c,ox,oy);
  if(!exact){
   if(!beside||c.exactOnly)continue;
   if(c.mirrorOnly){
    if(!connectorCells(c).some(([cx,cy])=>Math.abs(cx-ox)+Math.abs(cy-oy)===1))continue;
    const a=floors[c.owner.floor],b=floors[c.twin.floor];
    if(a?.tiles[oy]?.[ox]?.kind!=='wall'||b?.tiles[oy+c.twin.dy]?.[ox+c.twin.dx]?.kind!=='wall')continue;
   }else{
    const o=c.owner as Column;
    if(Math.abs(ox-o.x)>1||oy<o.y0||oy>o.y1)continue;
   }
  }
  if(!linked(floors,c))continue;
  found.push({connector:c,owner:{floor:c.owner.floor,x:ox,y:oy},twin:{floor:c.twin.floor,x:ox+c.twin.dx,y:oy+c.twin.dy},onOwner});
 }
 return found;
}
export function twinSquare(floors:Floors,floor:number,x:number,y:number):Spot|null{
 const p=pairs(floors,floor,x,y)[0];return p?(p.onOwner?p.twin:p.owner):null;
}
export function ownerSquare(floors:Floors,floor:number,x:number,y:number):Spot{
 return pairs(floors,floor,x,y)[0]?.owner??{floor,x,y};
}
/** Canonical decorative coordinates for side rooms, even before the other lazy floor
 * exists. Only the exact registered footprint of a shipped-size local map qualifies. */
export function infillVisualTwin(map:FloorMap,x:number,y:number):{floor:number;dx:number;dy:number}|null{
 for(const c of CONNECTORS){
  if(!c.mirrorOnly)continue;
  const onOwner=map.id===c.owner.floor;
  if(!onOwner&&map.id!==c.twin.floor)continue;
  if(!isShape(map,onOwner?c.size.owner:c.size.twin))continue;
  const ox=onOwner?x:x-c.twin.dx,oy=onOwner?y:y-c.twin.dy;
  if(!contains(c,ox,oy))continue;
  if(!connectorCells(c).every(([cx,cy])=>{
   const t=at(map,onOwner?cx:cx+c.twin.dx,onOwner?cy:cy+c.twin.dy);
   const expected=infillAt(c.owner.floor,cx,cy)?.kind;
   return !!t&&(expected==='door_locked'?grate(t):t.kind===expected);
  }))continue;
  return onOwner?{floor:map.id,dx:0,dy:0}:{floor:c.owner.floor,dx:-c.twin.dx,dy:-c.twin.dy};
 }
 return null;
}
const STATE=['kind','chalkMark','doorUnlocked','barred','barFrom'] as const;
export function shareChange(floors:Floors,floor:number,x:number,y:number,patch:Partial<DungeonTile>):void{
 const to=twinSquare(floors,floor,x,y);
 if(!to)return;
 const map=floors[to.floor]!,tile=map.tiles[to.y][to.x];
 const change:Partial<DungeonTile>={};
 for(const key of STATE)if(key in patch)Object.assign(change,{[key]:patch[key]});
 if(to.floor===-2){const tiles=map.tiles.slice();tiles[to.y]=tiles[to.y].slice();tiles[to.y][to.x]={...tile,...change};map.tiles=tiles;}
 else Object.assign(tile,change);
}
export function shareSeen(floors:Floors,floor:number,x:number,y:number):void{
 for(const p of pairs(floors,floor,x,y,true)){
  const t=p.onOwner?p.twin:p.owner,row=floors[t.floor]!.explored[t.y];
  if(row&&t.x>=0&&t.x<row.length)row[t.x]=true;
 }
}
function syncSeen(a:FloorMap,b:FloorMap,x:number,y:number,dx:number,dy:number):void{
 const ar=a.explored[y],br=b.explored[y+dy],tx=x+dx;
 if(!ar||!br||x<0||tx<0||x>=ar.length||tx>=br.length||!(ar[x]||br[tx]))return;
 ar[x]=br[tx]=true;
}
/** Legacy connector repair retains its open-wins rule. Newly authored room masks
 * carry the current owner's exact door state, including closed-but-unlocked. */
export function syncConnectors(floors:Floors):void{
 for(const c of CONNECTORS){
  if(!linked(floors,c))continue;
  const a=floors[c.owner.floor]!,b=floors[c.twin.floor]!,{dx,dy}=c.twin;
  for(const [x,y] of connectorCells(c)){
   syncSeen(a,b,x,y,dx,dy);
   for(const [nx,ny] of c.exactOnly?[]:c.mirrorOnly?[[x-1,y],[x+1,y],[x,y-1],[x,y+1]]:[[x-1,y],[x+1,y]]){
    if(!c.mirrorOnly||(at(a,nx,ny)?.kind==='wall'&&at(b,nx+dx,ny+dy)?.kind==='wall'))syncSeen(a,b,nx,ny,dx,dy);
   }
   const one=a.tiles[y][x],two=b.tiles[y+dy][x+dx];
   if(one.chalkMark||two.chalkMark){
    if(!one.chalkMark){
     if(a.id===-2){const tiles=a.tiles.slice();tiles[y]=tiles[y].slice();tiles[y][x]={...one,chalkMark:true};a.tiles=tiles;}
     else one.chalkMark=true;
    }
    two.chalkMark=true;
   }
   if(c.mirrorOnly){
    // State and lock configuration, not the owner's loot, notes, entities or portal.
    for(const key of ['kind','doorUnlocked','barred','barFrom','lockDc','lockKey'] as const){
     if(one[key]===undefined)delete two[key];else Object.assign(two,{[key]:one[key]});
    }
   }else{
    const [open,shut]=one.kind==='door_open'?[one,two]:[two,one];
    if(open.kind==='door_open'&&shut.kind==='door_locked')Object.assign(shut,{kind:'door_open',doorUnlocked:true,barred:undefined,barFrom:undefined});
   }
  }
 }
}
