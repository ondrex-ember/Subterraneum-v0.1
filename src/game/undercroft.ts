/** Under the abbey church (Carbunculi v0.6): the level itself, the two ways into it and what it changes elsewhere.
 * The stair from the church is not walked: one stands by it and takes it. The passage from the well galleries is, and the
 * floors change under way through the open door NONDUM TEMPUS, which is drawn alike from both sides. */
import {UNDERCROFT_EDGES,UNDERCROFT_LEAVES,UNDERCROFT_ROWS,UNDERCROFT_WALLS} from './undercroftData';
import {GALLERY,PASSAGE_NOTE,CABINET_LOOT} from './galleryData';
import {buildFloorFromBlueprint,type StaticFloorBlueprint} from './mapBlueprints';
import {PLAN,PRECINCT,siteById} from './precinctData';
import {TILE_METERS as S} from './world/coords';
import type {Direction,FloorRoomZone,GameState} from './types';
import type {Solid} from './ground';

export const UNDERCROFT=5;

type Spot={floor:number;x:number;y:number};

const zone=(name:string,subtitle:string,color:string,...areas:[number,number,number,number][]):FloorRoomZone[]=>
 areas.map(([x0,y0,x1,y1],i)=>({id:'u_'+name.replace(/\s/g,'_')+i,name,subtitle,color,x0,y0,x1,y1}));
const ROOMS:FloorRoomZone[]=[
 ...zone('Krypta opatů','Crypta abbatum','#8a6d3b',[16,14,19,15]),
 ...zone('Uzavřený archiv','Archivum clausum','#6f5a8c',[5,11,5,12]),
 ...zone('Severní smyčka','Ambitus Inferior','#4f6d7a',[6,11,9,11],[6,12,6,13],[9,12,9,13]),
 ...zone('Stará skladová komora','Cella vetus','#7a6a4f',[11,11,12,11],[11,12,11,12]),
 ...zone('Tichá komora','Camera muta','#55607a',[14,12,15,13]),
 ...zone('Kostnice','Ossarium','#9a938a',[7,13,8,13]),
 ...zone('Předsíň komor','Vestibulum','#6d6d5a',[11,13,12,13]),
 ...zone('Hlavní pohřební chodba','Via Sepulcrorum','#7c4f3f',[5,14,15,14]),
 ...zone('Jižní lomená chodba','Transitus','#4f7a5a',[6,15,7,15],[6,16,6,16],[6,17,8,17]),
 ...zone('Přípravná pohřební komora','Camera mortuorum','#8c5a5a',[8,16,9,16],[9,17,9,17]),
 ...zone('Jižní galerie','Galeria inferior','#5a7a8c',[9,15,12,15],[11,16,12,16]),
 ...zone('Temný úsek labyrintu','Iter obscurum','#3f3f55',[11,17,13,17]),
 ...zone('Východní chodba','Recessus','#7a7a4f',[13,15,14,15],[14,16,14,17]),
 ...zone('Chodba ke kostelu','Nondum tempus','#6b5b45',[0,0,6,10]),
];

export const UNDERCROFT_BLUEPRINT:StaticFloorBlueprint={
 id:UNDERCROFT,name:'Pod kostelem',subtitle:'Krypta opatů a starý labyrint',era:'Starší než chrám nad ním · herní smyšlenka',
 isOutdoors:false,visualTheme:'crypt',wallKind:'wall',rows:[...UNDERCROFT_ROWS],rooms:ROOMS,
};

/** The level is made the first time somebody comes down or through, so a save that never did stays as it was. */
export function installUndercroft(s:{floors:GameState['floors']}):void{
 if(!s.floors[UNDERCROFT])s.floors={...s.floors,[UNDERCROFT]:buildFloorFromBlueprint(UNDERCROFT_BLUEPRINT)};
}

// ---- the thin walls -------------------------------------------------------------------------------------------------

const EDGES=new Set(UNDERCROFT_EDGES.flatMap(([a,b,c,d])=>[`${a},${b},${c},${d}`,`${c},${d},${a},${b}`]));
export const wallBetween=(floor:number,ax:number,ay:number,bx:number,by:number):boolean=>floor===UNDERCROFT&&EDGES.has(`${ax},${ay},${bx},${by}`);

// ---- the open door from the galleries -------------------------------------------------------------------------------

/** The open door NONDUM TEMPUS stands on the north side of this gallery square. */
// The floor is GALLERY written out: galleryData stands in a ring of imports with this file, and may not be loaded yet.
export const DOOR={floor:4,x:8,y:21} as const;
/** Gallery square = square under the church + this; both floors name the same stone. */
export const TWIN={dx:7,dy:20} as const;
/** The open cupboard beside the door, in the east wall of the square before it. */
export const CABINET={x:9,y:20} as const;

/** Only galleries of the shipped shape carry the passage; an own map from the editor keeps to itself. */
const galleries=(floors:GameState['floors'])=>{const g=floors[GALLERY];return g&&g.width===23&&g.height===24?g:undefined;};
export const doorOpen=(floors:GameState['floors'])=>galleries(floors)?.tiles[DOOR.y][DOOR.x].kind==='floor';

/** Opens the bricked passage in an expedition that had the galleries before. Nothing else moves. Safe to run again. */
export function installUndercroftPassage(s:{floors:GameState['floors']}):void{
 const g=galleries(s.floors);
 if(!g||g.tiles[DOOR.y][DOOR.x].kind!=='inscription'||g.tiles[CABINET.y][CABINET.x].kind!=='wall')return;
 const tiles=g.tiles.map(row=>[...row]);
 tiles[DOOR.y][DOOR.x]={kind:'floor',note:{...PASSAGE_NOTE}};
 tiles[CABINET.y][CABINET.x]={...tiles[CABINET.y][CABINET.x],loot:{...CABINET_LOOT,items:CABINET_LOOT.items.map(i=>({...i})),collected:false}};
 s.floors={...s.floors,[GALLERY]:{...g,tiles}};
}

/** Where the party belongs after a step through the door, or null when it stays on its floor. */
export function undercroftCrossing(s:Spot&{floors:GameState['floors']}):Spot|null{
 if(s.floor===DOOR.floor&&s.x===DOOR.x&&s.y===DOOR.y&&doorOpen(s.floors))return {floor:UNDERCROFT,x:s.x-TWIN.dx,y:s.y-TWIN.dy};
 if(s.floor===UNDERCROFT&&s.x+TWIN.dx===DOOR.x&&s.y+TWIN.dy<DOOR.y)return {floor:GALLERY,x:s.x+TWIN.dx,y:s.y+TWIN.dy};
 return null;
}

/** How far the eye has to move along when a step (dx, dy) went through the door; null for every other change of floor. */
export function undercroftShift(before:Spot,after:Spot,dx:number,dy:number):{x:number;y:number}|null{
 const pair=before.floor===GALLERY&&after.floor===UNDERCROFT?-1:before.floor===UNDERCROFT&&after.floor===GALLERY?1:0;
 if(!pair)return null;
 const x=after.x-(before.x+dx),y=after.y-(before.y+dy);
 return x===pair*TWIN.dx&&y===pair*TWIN.dy?{x,y}:null;
}

// ---- the stair from the church --------------------------------------------------------------------------------------

const church=siteById('kostel')!;
/** Square col,row of the church as a square of the grounds. */
export const churchAt=(col:number,row:number)=>({x:church.x-PLAN.x0+col,y:church.y-PLAN.y0+row});
/** One goes down facing south into the stair hole from the squares north of it, and comes up facing away from it. */
export const STAIR_TOPS=[24,25,26].map(col=>churchAt(col,2));
export const STAIR_TOP={...churchAt(25,2),dir:0 as Direction};
/** Where the stair lands in the crypt; the way up is to the north. */
export const STAIR_FOOT={x:18,y:14,dir:2 as Direction};

export function undercroftStair(s:Spot&{dir:Direction}):'down'|'up'|null{
 if(s.floor===PRECINCT&&s.dir===2&&STAIR_TOPS.some(t=>t.x===s.x&&t.y===s.y))return 'down';
 return s.floor===UNDERCROFT&&s.dir===0&&s.x===STAIR_FOOT.x&&s.y===STAIR_FOOT.y?'up':null;
}

// ---- for the free view ----------------------------------------------------------------------------------------------

const WALLS:readonly Solid[]=[...UNDERCROFT_WALLS,...UNDERCROFT_LEAVES].map(([x0,x1,z0,z1])=>({x0,x1,z0,z1,top:6}));
/** The jambs stand on the door's own line, at z 3. */
const JAMBS:readonly Solid[]=WALLS.filter(o=>o.z1<=3.2).map(o=>({...o,x0:o.x0+TWIN.dx*S,x1:o.x1+TWIN.dx*S,z0:o.z0+TWIN.dy*S,z1:o.z1+TWIN.dy*S}));
const NONE:readonly Solid[]=[];
export const undercroftSolids=(state:{floor:number;floors?:GameState['floors']}):readonly Solid[]=>
 state.floor===UNDERCROFT?WALLS:state.floor===GALLERY&&state.floors&&doorOpen(state.floors)?JAMBS:NONE;

/** The passage lies 3.2 m below the level at the door and climbs to it by a flight 15 to 8.88 m short of the church. */
export function undercroftRise(x:number,z:number):number{
 const at=z-27;
 if(x>=22||at>=-8.88)return 0;
 return at<=-15?-3.2:-3.2*(-8.88-at)/6.12;
}
export const undercroftGround=(state:{floor:number},x:number,z:number):number=>state.floor===UNDERCROFT?undercroftRise(x,z):0;
