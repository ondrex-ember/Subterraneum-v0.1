/** Connectors ("spojky"): stretches of one physical space that two floors both hold, so that the party can change floor
 * under way and see no difference. One square has one state: chalk, map and doors are shared, sound follows the owner.
 * Every connector is listed here and nowhere else; the rules are in docs/PODZEMI.md, the guard is connectors.test.ts.
 * Only types are imported: the world store uses this file. */
import type {DungeonTile,GameState} from './types';

type Floors=GameState['floors'];
type Size=readonly [width:number,height:number];
export interface Connector{
 id:string;
 /** The floor that owns the stretch: its column x, rows y0..y1. Things lying there stand on this floor only. */
 owner:{floor:number;x:number;y0:number;y1:number};
 /** The same square on the other floor is (x+dx, y+dy). */
 twin:{floor:number;dx:number;dy:number};
 /** The shipped sizes; an own map from the editor keeps to itself. */
 size:{owner:Size;twin:Size};
}

export const CONNECTORS:readonly Connector[]=[
 // The sealed room of the crypt and the Well Galleries (wellPassage.ts)
 {id:'well_passage',owner:{floor:2,x:5,y0:16,y1:27},twin:{floor:4,dx:12,dy:-16},size:{owner:[11,29],twin:[23,24]}},
 // The open door NONDUM TEMPUS between the galleries and the ground under the church (undercroft.ts)
 {id:'church_door',owner:{floor:4,x:8,y0:20,y1:21},twin:{floor:5,dx:-7,dy:-20},size:{owner:[23,24],twin:[21,19]}},
];

/** Both floors are there, of the shipped size, and the stretch is open on both. */
export function linked(floors:Floors,c:Connector):boolean{
 const a=floors[c.owner.floor],b=floors[c.twin.floor];
 if(!a||!b||a.width!==c.size.owner[0]||a.height!==c.size.owner[1]||b.width!==c.size.twin[0]||b.height!==c.size.twin[1])return false;
 for(let y=c.owner.y0;y<=c.owner.y1;y++)
  if(a.tiles[y][c.owner.x].kind==='wall'||b.tiles[y+c.twin.dy][c.owner.x+c.twin.dx].kind==='wall')return false;
 return true;
}

type Spot={floor:number;x:number;y:number};
/** The other names of a square that lies in a connector, `beside` columns to either side of the walked one included. */
function twins(floors:Floors,floor:number,x:number,y:number,beside:number):Spot[]{
 const found:Spot[]=[];
 for(const c of CONNECTORS){
  const owner=floor===c.owner.floor;
  if(!owner&&floor!==c.twin.floor)continue;
  const ox=owner?x:x-c.twin.dx,oy=owner?y:y-c.twin.dy;
  if(Math.abs(ox-c.owner.x)>beside||oy<c.owner.y0||oy>c.owner.y1||!linked(floors,c))continue;
  found.push(owner?{floor:c.twin.floor,x:ox+c.twin.dx,y:oy+c.twin.dy}:{floor:c.owner.floor,x:ox,y:oy});
 }
 return found;
}
/** The same walked square on the other floor, if this one is shared. */
export const twinSquare=(floors:Floors,floor:number,x:number,y:number):Spot|null=>twins(floors,floor,x,y,0)[0]??null;

/** The square as the owner names it; any square outside the connectors names itself. */
export function ownerSquare(floors:Floors,floor:number,x:number,y:number):Spot{
 const twin=twinSquare(floors,floor,x,y);
 return twin&&CONNECTORS.some(c=>c.owner.floor===twin.floor&&c.twin.floor===floor)?twin:{floor,x,y};
}

/** What the square is like; things lying or written on it stay with the owner. */
const STATE=['kind','chalkMark','doorUnlocked','barred','barFrom'] as const;

/** Carries a change just made to a square over to its other name. */
export function shareChange(floors:Floors,floor:number,x:number,y:number,patch:Partial<DungeonTile>):void{
 const to=twinSquare(floors,floor,x,y);
 if(!to)return;
 const tile=floors[to.floor]!.tiles[to.y][to.x];
 for(const key of STATE)if(key in patch)Object.assign(tile,{[key]:patch[key]});
}

/** Marks as seen, on the other floor too, a square just seen (the walls beside the stretch belong to the picture). */
export function shareSeen(floors:Floors,floor:number,x:number,y:number):void{
 for(const t of twins(floors,floor,x,y,1)){
  const row=floors[t.floor]!.explored[t.y];
  if(row&&t.x>=0&&t.x<row.length)row[t.x]=true;
 }
}

/** Makes both halves of every connector agree: for a floor just made and for a game just loaded.
 * What either side knows, both know; a door open on one side is open. Safe to run again. */
export function syncConnectors(floors:Floors):void{
 for(const c of CONNECTORS){
  if(!linked(floors,c))continue;
  const a=floors[c.owner.floor]!,b=floors[c.twin.floor]!;
  for(let y=c.owner.y0;y<=c.owner.y1;y++){
   for(let x=c.owner.x-1;x<=c.owner.x+1;x++){
    const tx=x+c.twin.dx,ty=y+c.twin.dy;
    if(!(a.explored[y]?.[x]||b.explored[ty]?.[tx]))continue;
    if(a.explored[y]&&x<a.width)a.explored[y][x]=true;
    if(b.explored[ty]&&tx<b.width)b.explored[ty][tx]=true;
   }
   const one=a.tiles[y][c.owner.x],two=b.tiles[y+c.twin.dy][c.owner.x+c.twin.dx];
   if(one.chalkMark||two.chalkMark){one.chalkMark=true;two.chalkMark=true;}
   const [open,shut]=one.kind==='door_open'?[one,two]:[two,one];
   if(open.kind==='door_open'&&shut.kind==='door_locked')
    Object.assign(shut,{kind:'door_open',doorUnlocked:true,barred:undefined,barFrom:undefined});
  }
 }
}
