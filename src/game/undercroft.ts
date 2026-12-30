/** Under the abbey church (Carbunculi v0.6): the level itself, the two ways into it and what it changes elsewhere.
 * Both are walked, and the floors change under way where both look the same: in the turn at the foot of the stair from
 * the church, and in the open door NONDUM TEMPUS from the well galleries. */
import {UNDERCROFT_EDGES,UNDERCROFT_LEAVES,UNDERCROFT_ROWS,UNDERCROFT_WALLS} from './undercroftData';
import {GALLERY,PASSAGE_NOTE,CABINET_LOOT} from './galleryData';
import {buildFloorFromBlueprint,type StaticFloorBlueprint} from './mapBlueprints';
import {HOLE,LANDING,LANDING_EYE,LANE,LANE_EYE,goesUnder,goesUp,inHole,railBetween,stairGuide,stairLamp,stairGuideBelow} from './churchStair';
import {flightDepth} from './flight';
import {syncConnectors} from './connectors';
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

/** The landing at the foot of the stair and its turn: walls in the author's labyrinth, walked since the stair is. */
export const STAIR_LANDING=[{x:18,y:12},{x:18,y:13}] as const;
const ROWS=UNDERCROFT_ROWS.map((row,y)=>[...row].map((c,x)=>STAIR_LANDING.some(l=>l.x===x&&l.y===y)?'.':c).join(''));

export const UNDERCROFT_BLUEPRINT:StaticFloorBlueprint={
 id:UNDERCROFT,name:'Pod kostelem',subtitle:'Krypta opatů a starý labyrint',era:'Starší než chrám nad ním · herní smyšlenka',
 isOutdoors:false,visualTheme:'crypt',wallKind:'wall',rows:ROWS,rooms:ROOMS,
};

/** The level is made the first time somebody comes down or through, so a save that never did stays as it was. */
export function installUndercroft(s:{floors:GameState['floors']}):void{
 if(!s.floors[UNDERCROFT])s.floors={...s.floors,[UNDERCROFT]:buildFloorFromBlueprint(UNDERCROFT_BLUEPRINT)};
 else installStairLanding(s);
 syncConnectors(s.floors);
}
/** Opens the landing in an expedition that was under the church before the stair was walked. Safe to run again. */
export function installStairLanding(s:{floors:GameState['floors']}):void{
 const f=s.floors[UNDERCROFT];
 if(!f||f.width!==ROWS[0].length||f.height!==ROWS.length||STAIR_LANDING.every(l=>f.tiles[l.y][l.x].kind!=='wall'))return;
 const tiles=f.tiles.map(row=>[...row]);
 for(const l of STAIR_LANDING)if(tiles[l.y][l.x].kind==='wall')tiles[l.y][l.x]={kind:'floor'};
 s.floors={...s.floors,[UNDERCROFT]:{...f,tiles}};
}

// ---- the thin walls -------------------------------------------------------------------------------------------------

const EDGES=new Set(UNDERCROFT_EDGES.flatMap(([a,b,c,d])=>[`${a},${b},${c},${d}`,`${c},${d},${a},${b}`]));
export const wallBetween=(floor:number,ax:number,ay:number,bx:number,by:number):boolean=>{
 if(floor===UNDERCROFT)return EDGES.has(`${ax},${ay},${bx},${by}`);
 if(floor!==PRECINCT)return false;
 const o=churchAt(0,0);
 return railBetween(ax-o.x,ay-o.y,bx-o.x,by-o.y);
};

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
/** The stair is walked. For one in a hurry: at its head, facing down it, F takes the whole of it at once. */
export const STAIR_TOPS=[churchAt(LANE[0].col,LANE[0].row)];
/** Where the shortcut brings one up: at the head, facing away from the well. */
export const STAIR_TOP={...STAIR_TOPS[0],dir:3 as Direction};
/** Where it lands in the crypt; the way up is to the north. */
export const STAIR_FOOT={x:18,y:14,dir:2 as Direction};

export function undercroftStair(s:Spot&{dir:Direction}):'down'|'up'|null{
 if(s.floor===PRECINCT&&s.dir===1&&STAIR_TOPS.some(t=>t.x===s.x&&t.y===s.y))return 'down';
 return s.floor===UNDERCROFT&&s.dir===0&&s.x===STAIR_FOOT.x&&s.y===STAIR_FOOT.y?'up':null;
}

// ---- walking the stair ----------------------------------------------------------------------------------------------

/** Metres of the church's plot on the grounds, and the way from them to the metres of the floor under it. */
const PLOT={x:(church.x-PLAN.x0)*S,z:(church.y-PLAN.y0)*S};
export const UNDER_SHIFT={x:-PLOT.x-24,z:28-PLOT.z};
const FOOT_SQUARE=churchAt(LANE[2].col,LANE[2].row),LANDING_SQUARE=churchAt(LANDING.col,LANDING.row);
const BELOW=STAIR_LANDING[1],TURN=STAIR_LANDING[0];
const same=(a:Spot,floor:number,at:{x:number;y:number})=>a.floor===floor&&a.x===at.x&&a.y===at.y;

/** On the grid: where a step from `before` to `after` really leads, or null when it stays on its floor. */
export function stairCrossing(before:Spot,after:Spot):Spot|null{
 if(same(before,PRECINCT,FOOT_SQUARE)&&same(after,PRECINCT,LANDING_SQUARE))return {floor:UNDERCROFT,x:BELOW.x,y:BELOW.y};
 if(same(before,UNDERCROFT,BELOW)&&same(after,UNDERCROFT,TURN))return {floor:PRECINCT,x:FOOT_SQUARE.x,y:FOOT_SQUARE.y};
 return null;
}

/** In the free view: a step in metres from `from` to `to` on `floor` goes over the line where the floors change.
 * Gives the floor it leads to and what has to be added to the metres. */
export function stairPassage(floor:number,from:{x:number;z:number},to:{x:number;z:number}):{floor:number;dx:number;dz:number}|null{
 if(floor===PRECINCT)
  return goesUnder(from.x-PLOT.x,from.z-PLOT.z,to.x-PLOT.x,to.z-PLOT.z)?{floor:UNDERCROFT,dx:UNDER_SHIFT.x,dz:UNDER_SHIFT.z}:null;
 if(floor!==UNDERCROFT)return null;
 const cz=(z:number)=>z-28;
 return goesUp(cz(from.z),to.x+24,cz(to.z))?{floor:PRECINCT,dx:-UNDER_SHIFT.x,dz:-UNDER_SHIFT.z}:null;
}

/** The free view led round the corners of the stair, on the grounds and under them: the point it is moved to. */
export function stairLead(floor:number,x:number,z:number,dx:number,dz:number,far:number):{x:number;z:number}{
 if(floor===PRECINCT){const to=stairGuide(x-PLOT.x,z-PLOT.z,dx,dz,far);return {x:PLOT.x+to.x,z:PLOT.z+to.z};}
 if(floor===UNDERCROFT){const to=stairGuideBelow(x+24,z-28,dx,dz,far);return {x:to.x-24,z:to.z+28};}
 return {x,z};
}

/** The light of the torch brought to this side of the walls of the stair, in metres of `floor`; null where no wall of
 * it is in the way. */
export function stairTorch(floor:number,eye:{x:number;z:number},lamp:{x:number;z:number}):{x:number;z:number}|null{
 if(floor!==PRECINCT&&floor!==UNDERCROFT)return null;
 const below=floor===UNDERCROFT,ox=below?-24:PLOT.x,oz=below?28:PLOT.z;
 const to=stairLamp(eye.x-ox,eye.z-oz,lamp.x-ox,lamp.z-oz,below);
 return to&&{x:to.x+ox,z:to.z+oz};
}

/** Where the eye and the body stand in a square of the stair, in metres of its floor: on the flight and not in the
 * middle of the square. Null for every other square. */
export function stairSpot(floor:number,x:number,y:number):{x:number;z:number}|null{
 if(floor===PRECINCT){
  const i=LANE.findIndex(q=>{const at=churchAt(q.col,q.row);return at.x===x&&at.y===y;});
  return i<0?null:{x:PLOT.x+LANE_EYE[i].x,z:PLOT.z+LANE_EYE[i].z};
 }
 if(floor!==UNDERCROFT)return null;
 const eye=x===BELOW.x&&y===BELOW.y?LANDING_EYE:x===TURN.x&&y===TURN.y?LANE_EYE[2]:null;
 return eye&&{x:eye.x-24,z:eye.z+28};
}

/** Where an arrow of the free view leads from one square to the next: the middle of the flight and of its turn.
 * Null where it goes to the middle of the square as everywhere. */
export function stairArrow(floor:number,from:{x:number;y:number},to:{x:number;y:number}):{x:number;z:number}|null{
 if(floor===PRECINCT&&from.x===FOOT_SQUARE.x&&from.y===FOOT_SQUARE.y&&to.x===LANDING_SQUARE.x&&to.y===LANDING_SQUARE.y)
  return {x:PLOT.x+LANDING_EYE.x,z:PLOT.z+LANDING_EYE.z};
 return stairSpot(floor,to.x,to.y);
}

/** On the grid the eye goes down by how far along the flight it is, however it sways across it on the way; null when
 * the party does not stand on the stair. */
export function stairEyeGround(floor:number,x:number,y:number,eyeX:number):number|null{
 if(floor!==PRECINCT||!LANE.some(q=>{const at=churchAt(q.col,q.row);return at.x===x&&at.y===y;}))return null;
 return -flightDepth(eyeX-PLOT.x-HOLE.x0)||0;
}
/** On the grid one looks where the flight goes, or the steps are under the edge of the picture: the tilt of the look,
 * in radians, down it from the head and the middle, up it from the middle and the foot. */
export function stairTilt(floor:number,x:number,y:number,dir:Direction):number{
 if(floor!==PRECINCT)return 0;
 const i=LANE.findIndex(q=>{const at=churchAt(q.col,q.row);return at.x===x&&at.y===y;});
 if(i<0)return 0;
 return dir===1&&i<2?-.5:dir===3&&i>0?.32:0;
}
/** The squares to add to a picture point that was on `from`, when the stair has taken the party to `to`. */
export function stairShift(from:number,to:number):{x:number;y:number}|null{
 const k=from===PRECINCT&&to===UNDERCROFT?1:from===UNDERCROFT&&to===PRECINCT?-1:0;
 return k?{x:k*UNDER_SHIFT.x/S,y:k*UNDER_SHIFT.z/S}:null;
}

/** How deep under the floor of the church the point x,z of the grounds lies, in metres: for the light. */
export const stairUnder=(floor:number,x:number,z:number):number=>floor===PRECINCT&&inHole(x-PLOT.x,z-PLOT.z)?flightDepth(x-PLOT.x-HOLE.x0):0;
/** Metres from x,z of the grounds to the opening. */
export const stairDistance=(x:number,z:number):number=>Math.hypot(x-PLOT.x-(HOLE.x0+HOLE.x1)/2,z-PLOT.z-(HOLE.z0+HOLE.z1)/2);
/** The corner of the plot on the grounds, in metres. */
export const STAIR_PLOT=PLOT;

// ---- for the free view ----------------------------------------------------------------------------------------------

/** The west side of the turn at the foot of the stair; the generated walls know no landing. */
const TURN_WALLS:ReadonlyArray<readonly [number,number,number,number]>=[[54,55.62,38.4,40.6]];
const WALLS:readonly Solid[]=[...UNDERCROFT_WALLS,...UNDERCROFT_LEAVES,...TURN_WALLS].map(([x0,x1,z0,z1])=>({x0,x1,z0,z1,top:6}));
/** The jambs stand on the door's own line, at z 3. */
const JAMBS:readonly Solid[]=WALLS.filter(o=>o.z1<=3.2).map(o=>({...o,x0:o.x0+TWIN.dx*S,x1:o.x1+TWIN.dx*S,z0:o.z0+TWIN.dy*S,z1:o.z1+TWIN.dy*S}));
const NONE:readonly Solid[]=[];
export const undercroftSolids=(state:{floor:number;floors?:GameState['floors']}):readonly Solid[]=>
 state.floor===UNDERCROFT?WALLS:state.floor===GALLERY&&state.floors&&doorOpen(state.floors)?JAMBS:NONE;

/** The passage lies 3.2 m below the level at the door and climbs to it by a flight 15 to 8.88 m short of the church. */
export function undercroftRise(x:number,z:number):number{
 return x>=22?0:-flightDepth(-8.88-(z-27))||0;
}
export const undercroftGround=(state:{floor:number},x:number,z:number):number=>state.floor===UNDERCROFT?undercroftRise(x,z):0;
