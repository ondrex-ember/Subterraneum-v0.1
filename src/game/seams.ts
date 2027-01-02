/** Seams: borders one walks over. Which squares two maps hold in common is written once, in connectors.ts
 * (`seam`); here is what walking over them means. A new border takes an entry there, its two maps below and
 * the same open squares in both maps. The grid, the free view, its collision and, for open country, the picture
 * across the border all follow from that.
 *
 * One rule holds everywhere: on a shared square the party stays on the map it came by, also when it walks
 * along the border. It goes over only by walking on, away from that map. */
import {CONNECTORS,connectorCells,type Connector} from './connectors';
import {PALUS,PALUS_BP,PALUS_TUNNEL,PALUS_TUNNEL_BP,isOfficialGallery,isPalus,isPalusTunnel} from './palusData';
import {SILVA_BP,SILVA_CAVE,SILVA_CAVE_BP,SILVA_WEST,isSilvaCave,isSilvaWest} from './silvaOccidentalisData';
import {buildFloorFromBlueprint,type StaticFloorBlueprint} from './mapBlueprints';
import type {Direction,DungeonTile,FloorMap,GameState} from './types';
import {TILE_METERS as S} from './world/coords';

type Floors=GameState['floors'];
export interface Spot{floor:number;x:number;y:number}
const STEP:readonly (readonly [number,number])[]=[[0,-1],[1,0],[0,1],[-1,0]];
const opposite=(d:Direction)=>((d+2)%4) as Direction;

/** Only the authored map is crossed into or out of: never an editor's own under the same number. */
const OFFICIAL:Readonly<Record<number,(map?:FloorMap)=>boolean>>={
 4:isOfficialGallery,[PALUS]:isPalus,[PALUS_TUNNEL]:isPalusTunnel,[SILVA_WEST]:isSilvaWest,[SILVA_CAVE]:isSilvaCave,
};
/** Maps that are built on the first visit, together with the rest of their pack. */
const PACKS:readonly (readonly number[])[]=[[PALUS,PALUS_TUNNEL],[SILVA_WEST,SILVA_CAVE]];
const PLANS:Readonly<Record<number,StaticFloorBlueprint>>={[PALUS]:PALUS_BP,[PALUS_TUNNEL]:PALUS_TUNNEL_BP,[SILVA_WEST]:SILVA_BP,[SILVA_CAVE]:SILVA_CAVE_BP};
const built=new Map<number,FloorMap>();
/** A map as it stands, or as it will be built when somebody first gets there. */
export function mapOrPlan(floors:Floors,floor:number):FloorMap|undefined{
 if(floors[floor])return floors[floor];
 const plan=PLANS[floor];
 if(plan&&!built.has(floor))built.set(floor,buildFloorFromBlueprint(plan));
 return built.get(floor);
}
const canBuild=(floors:Floors,floor:number)=>(PACKS.find(p=>p.includes(floor))??[floor]).every(id=>!floors[id]||OFFICIAL[id](floors[id]));
const walkable=(t:DungeonTile|undefined)=>t?.kind==='floor'||t?.kind==='water'||t?.kind==='cave_pool';

export interface SeamSquare{
 /** The way off this map. */
 out:Direction;
 /** The same square on the other map. */
 to:Spot;
}
/** The shared square at (x,y), if one can really go over there. */
export function seamAt(floors:Floors,floor:number,x:number,y:number):SeamSquare|null{
 for(const c of CONNECTORS){
  if(!c.seam)continue;
  const onOwner=floor===c.owner.floor;
  if(!onOwner&&floor!==c.twin.floor)continue;
  const ox=onOwner?x:x-c.twin.dx,oy=onOwner?y:y-c.twin.dy;
  if(!connectorCells(c).some(([cx,cy])=>cx===ox&&cy===oy))continue;
  const to=onOwner?{floor:c.twin.floor,x:ox+c.twin.dx,y:oy+c.twin.dy}:{floor:c.owner.floor,x:ox,y:oy};
  const here=floors[floor];
  if(!here||!OFFICIAL[floor](here)||!walkable(here.tiles[y]?.[x]))continue;
  const there=floors[to.floor];
  if(there?!OFFICIAL[to.floor](there)||!walkable(there.tiles[to.y]?.[to.x]):!canBuild(floors,to.floor))continue;
  return {out:onOwner?c.seam.out:opposite(c.seam.out),to};
 }
 return null;
}
/** A step off a shared square over the border: where the party has to stand to take it. */
export function seamStep(floors:Floors,floor:number,x:number,y:number,dir:Direction):Spot|null{
 const s=seamAt(floors,floor,x,y);return s&&s.out===dir?s.to:null;
}
/** How far into a shared square, towards the other map, the body goes before that map takes over. Well past the
 * middle, so that one who walks along the border is not tossed from map to map. */
export const SEAM_PAST=.65;
/** The body of the free view at (x,z) in metres has gone over: the other floor and the shift of its numbers. */
export function seamPassage(floors:Floors,floor:number,x:number,z:number):{floor:number;dx:number;dz:number}|null{
 const px=x/S,py=z/S,cx=Math.floor(px),cy=Math.floor(py);
 // the square the body is in, or a shared one it has just left over the border
 for(const [sx,sy] of [[cx,cy],[cx-1,cy],[cx+1,cy],[cx,cy-1],[cx,cy+1]]){
  const s=seamAt(floors,floor,sx,sy);if(!s)continue;
  const [ox,oy]=STEP[s.out];
  const along=(px-sx-.5)*ox+(py-sy-.5)*oy,aside=Math.abs((px-sx-.5)*oy)+Math.abs((py-sy-.5)*ox);
  if(along>SEAM_PAST-.5&&along<1.5&&aside<=.5)return {floor:s.to.floor,dx:(s.to.x-sx)*S,dz:(s.to.y-sy)*S};
 }
 return null;
}
/** How the numbers of the squares change on going from one map to the other, for an eye that glides over. */
export function seamShift(from:number,to:number):{x:number;y:number}|null{
 const c=CONNECTORS.find(c=>c.seam&&(c.owner.floor===from&&c.twin.floor===to||c.owner.floor===to&&c.twin.floor===from));
 if(!c)return null;
 const k=c.owner.floor===from?1:-1;
 return {x:k*c.twin.dx,y:k*c.twin.dy};
}
/** A square over the border of a shared one. The body may walk into it if the other map lets it: the other map
 * has the say, so that after going over nobody finds himself inside a tree. */
export function seamBeyond(floors:Floors,floor:number,x:number,y:number):boolean{
 return STEP.some(([ox,oy],out)=>{
  const s=seamAt(floors,floor,x-ox,y-oy);
  if(s?.out!==out)return false;
  const there=mapOrPlan(floors,s.to.floor);
  // the well galleries have no plan here: their passage runs straight on
  return !there||walkable(there.tiles[s.to.y+oy]?.[s.to.x+ox]);
 });
}

/** Squares from (x0,y0) up to but not including (x1,y1). */
export interface Rect{x0:number;y0:number;x1:number;y1:number}
export const inRect=(r:Rect,x:number,y:number)=>x>=r.x0&&x<r.x1&&y>=r.y0&&y<r.y1;
/** How much of the country beyond a border is drawn: the fog of the open air swallows the rest. */
export const LAND_DEPTH=12;
export interface LandBeyond{
 neighbour:number;
 /** Where square (0,0) of the neighbour lies, in the squares of this map. */
 shift:{x:number;y:number};
 /** The ground the neighbour draws, in the squares of this map; this map leaves it free. */
 here:Rect;
 /** The same ground, and what stands on it and on the shared squares, in the squares of the neighbour. */
 ground:Rect;
 dress:Rect;
}
const sizeOf=(c:Connector,floor:number)=>floor===c.owner.floor?c.size.owner:c.size.twin;
/** The open country beyond the borders of a map. `margin`: how many squares of ground each map draws around itself. */
export function landBeyond(floor:number,margin:(floor:number)=>number):LandBeyond[]{
 return CONNECTORS.flatMap(c=>{
  const land=c.seam?.land;
  if(!land||floor!==c.owner.floor&&floor!==c.twin.floor)return [];
  const onOwner=floor===c.owner.floor,out=onOwner?c.seam!.out:opposite(c.seam!.out),[ox,oy]=STEP[out];
  const neighbour=onOwner?c.twin.floor:c.owner.floor;
  const shift=onOwner?{x:-c.twin.dx,y:-c.twin.dy}:{x:c.twin.dx,y:c.twin.dy};
  const theirs=land.dressedBy===(onOwner?'twin':'owner');
  const cells=connectorCells(c).map(([x,y])=>onOwner?[x,y]:[x+c.twin.dx,y+c.twin.dy]);
  const line=cells[0][ox?0:1];
  // the first row of squares that is the neighbour's to draw
  const edge=ox+oy>0?(theirs?line:line+1):(theirs?line+1:line);
  const deep:[number,number]=ox+oy>0?[edge,edge+LAND_DEPTH]:[edge-LAND_DEPTH,edge];
  const [w,h]=sizeOf(c,neighbour),m=margin(neighbour);
  const here:Rect=ox
   ?{x0:deep[0],x1:deep[1],y0:shift.y-m,y1:shift.y+h+m}
   :{x0:shift.x-m,x1:shift.x+w+m,y0:deep[0],y1:deep[1]};
  const ground={x0:here.x0-shift.x,x1:here.x1-shift.x,y0:here.y0-shift.y,y1:here.y1-shift.y};
  const shared=line-(ox?shift.x:shift.y);
  const dress=ox
   ?{...ground,x0:Math.min(ground.x0,shared),x1:Math.max(ground.x1,shared+1)}
   :{...ground,y0:Math.min(ground.y0,shared),y1:Math.max(ground.y1,shared+1)};
  return [{neighbour,shift,here,ground,dress}];
 });
}
/** Two maps between which one walks in the open. */
export const openBorder=(a:number|null,b:number)=>CONNECTORS.some(c=>c.seam?.land&&(c.owner.floor===a&&c.twin.floor===b||c.owner.floor===b&&c.twin.floor===a));
