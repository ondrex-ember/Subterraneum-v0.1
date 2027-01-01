/** The west tower of the church: its five flights of spiral stairs and the five floors they join — the organ loft,
 * the triforium, the roof space under the ridge with its ledges, the bell floor and the lookout. The flights and floors are data for the golden rules (stairFlight.ts, spiral.ts).
 * On a flight one goes by the metres of its path, up or down, and looks where one likes. A floor is a level of the
 * grounds over the squares of the nave, like the overhang in the cave: the same squares, higher up.
 * Numbers in metres of the church's plot unless said otherwise. No drawing, no changes of the state. */
import {buildSpiral,turnBetween,type Point,type Spiral} from './spiral';
import {bendAt,clampToRects,inRect,leadFrom,leadStep,nearestStation,nodAt,stationDir,stationsAt,type Lead,type Rect} from './stairFlight';
import type {Box} from './modelPassage';
import {CHURCH_AT} from './churchSolids';
import {PRECINCT} from './precinctData';
import {DIR_TO_RAD} from './raycasterMath';
import {TILE_METERS as S} from './world/coords';
import type {Direction} from './types';

// ---- squares --------------------------------------------------------------------------------------------------------

/** The corner square of the plot on the grounds. */
const ORIGIN={x:Math.round(CHURCH_AT.x/S),y:Math.round(CHURCH_AT.z/S)};
const square=(col:number,row:number)=>({x:ORIGIN.x+col,y:ORIGIN.y+row});
/** The square before the door of the tower, the square of the tower itself and the landing over the door. */
export const TOWER_DOOR=square(2,2),TOWER_NEWEL=square(1,2),TOWER_LANDING=TOWER_DOOR;
/** Before the stair to the lookout, and the square that stair stands in. */
const SCALA_DOOR=square(2,3),SCALA_NEWEL=square(1,3);
/** Where that stair lets out on the lookout: a square further south, past the rails round its head. */
const SCALA_HEAD=square(2,4);

// ---- the paths ------------------------------------------------------------------------------------------------------

const arc=([x,z]:Point,r:number)=>(deg:number):Point=>[x+r*Math.cos(deg*Math.PI/180),z+r*Math.sin(deg*Math.PI/180)];
const NEWEL:Point=[4.5,7.05],RADIUS=.95,FROM=25,TO=690,CLIMB=6;
const onArc=arc(NEWEL,RADIUS);
/** Where the path comes out at the foot: north of the middle of the square, or the pier beside it is in the way. */
const FOOT_Z=7.1;
/** The landing at the head of a flight of the tower, the same on every floor. */
const HEAD_OUT=(deg:number):readonly Point[]=>[onArc(deg),[5.9,6.85],[6.55,7.1],[6.75,7.45],[6.75,7.9]];
/** The treads are those of the model: two turns to the loft. */
export const TOWER=buildSpiral({
 newel:NEWEL,radius:RADIUS,treads:[[3,0],[10,.18],[31,.35],[712,CLIMB]],from:FROM,to:TO,
 head:[[7.5,FOOT_Z],[6.6,FOOT_Z],[5.8,FOOT_Z],onArc(FROM)],
 tail:HEAD_OUT(TO),
});
export const LOFT_HEIGHT=CLIMB;
export const TRIFORIUM_HEIGHT=14,KROV_HEIGHT=28.5,CAMPANILE_HEIGHT=31.5,SPECULA_HEIGHT=39;
/** The same stone stair on, from floor to floor: a flight leaves each landing on the south of the newel. The angles are
 * those of the model, which has one stair from the loft to the bells and landings on it at 14 and 28.5 m. */
const onward=(base:number,from:number,to:number,treads:ReadonlyArray<readonly [number,number]>)=>buildSpiral({
 newel:NEWEL,radius:RADIUS,base,treads,from,to,
 head:[[6.75,7.9],[6.55,7.6],[6.1,7.42],[5.65,7.42],onArc(from)],
 tail:HEAD_OUT(to),
});
const UPPER=onward(LOFT_HEIGHT,750,1770,[[710,LOFT_HEIGHT],[732,6.176],[1786,TRIFORIUM_HEIGHT]]);
const HIGHER=onward(TRIFORIUM_HEIGHT,1830,3570,[[1786,TRIFORIUM_HEIGHT],[3589,KROV_HEIGHT]]);
const BELLWARD=onward(KROV_HEIGHT,3630,3930,[[3589,KROV_HEIGHT],[3950,CAMPANILE_HEIGHT]]);
/** The oak stair from the bells to the lookout: three turns round its own newel. */
const SCALA_AT:Point=[4,11.7],SCALA_R=1,SCALA_FROM=10,SCALA_TO=1050;
const onScala=arc(SCALA_AT,SCALA_R);
const SCALA=buildSpiral({
 newel:SCALA_AT,radius:SCALA_R,base:CAMPANILE_HEIGHT,
 treads:[[-13,CAMPANILE_HEIGHT],[12,31.679],[1040,38.824],[1066,SPECULA_HEIGHT]],from:SCALA_FROM,to:SCALA_TO,
 head:[[6.7,11.55],[6,11.55],[5.3,11.5],onScala(SCALA_FROM)],
 // out between the rails at the head of the stair, into the walk along the east parapet
 tail:[onScala(SCALA_TO),[5.3,11.4],[5.9,11.55],[6.7,11.55],[7.5,11.65],[7.82,12.05],[7.85,12.5]],
});

const wedges=(count:number,from:number,by:number,base:number,rise:number)=>
 Array.from({length:count},(_,i)=>({deg:from+i*by,y:base+(i+1)*rise}));
/** The 34 wedges of the model up to the loft, each 23 degrees wide, their middles 21.2 degrees apart. */
export const TOWER_NOSINGS={newel:NEWEL,inner:.32,outer:1.66,
 treads:Array.from({length:34},(_,i)=>({deg:31+(i-1)*(709-31)/32-11.5,y:(i+1)*CLIMB/34}))};
/** The front edges of all the treads of the tower, flight by flight, for spiralView. */
export const STAIR_NOSINGS=[
 TOWER_NOSINGS,
 {newel:NEWEL,inner:.32,outer:1.66,treads:[
  ...wedges(45,719.2,23.96,LOFT_HEIGHT,8/45),...wedges(81,1799.2,22.22,14,14.5/81),...wedges(17,3599.2,21.17,28.5,3/17),
 ]},
 {newel:SCALA_AT,inner:.28,outer:1.64,treads:wedges(41,-1,25.71,CAMPANILE_HEIGHT,7.5/42)},
];
/** Metres of the path a second: a stair is climbed slower than a floor is walked. */
export const CLIMB_PACE=1.7;

// ---- the ways cut through the model ---------------------------------------------------------------------------------

/** The model lays a balustrade across the whole lookout. Two ways are cut through it, one along each parapet, so that
 * one can walk round the spire (modelPassage.ts). The posts stand at the ends left in the open: x,z. */
export const LOOKOUT_PASSAGES:readonly Box[]=[
 [.72,1.95,SPECULA_HEIGHT+.005,SPECULA_HEIGHT+1.4,13.3,13.85],
 [7.2,8.33,SPECULA_HEIGHT+.005,SPECULA_HEIGHT+1.4,13.3,13.85],
];
export const LOOKOUT_POSTS:readonly Point[]=[[1.95,13.63],[7.2,13.63]];
/** What else of the model stands in the way on the floors: the boxes, and the stuff they are cut from (a part of the
 * name of its material), so that the jambs and walls round them stay whole. */
export const STOREY_CUTS:ReadonlyArray<{stuff:readonly string[];boxes:readonly Box[]}>=[
 // a string course of the tower runs through both doorways of the roof floor at the height of the eye
 {stuff:['profiled dressed limestone'],boxes:[[5.3,7.8,30,30.4,8.955,9.7],[8.15,8.9,30,30.4,15.3,17.7]]},
 // a roof of the model comes up through the floor of the triforium in its doorway
 {stuff:['fired clay roofing','aged oak'],
  boxes:[[5.53,6.45,TRIFORIUM_HEIGHT+.005,15,8.5,9.93],[3.4,6.45,TRIFORIUM_HEIGHT+.005,15,9.92,10.7]]},
];

// ---- the floors -----------------------------------------------------------------------------------------------------

export type FloorId='loft'|'triforium'|'krov'|'campanile'|'specula';
export interface TowerFloor{
 height:number;
 /** Where the eye stands on the grid, by "column,row" of the plot. These squares are the floor. */
 spots:Readonly<Record<string,Point>>;
 /** Where the body of the free view may be: inside the rails, round what stands there. */
 rects:readonly Rect[];
 /** Over which part of the plot the floor underfoot is this one. */
 over:Rect;
 /** What the grid says at its edge. */
 wall:string;
 /** The squares laid with planks, for the sound of the step; the others of a floor are stone. */
 planks?:ReadonlySet<string>;
}
const every=(by:number,from:number,to:number)=>Array.from({length:Math.floor((to-from)/by)+1},(_,i)=>from+i*by);
/** Places to stand along a row of squares, columns `a` to `b`: in the middle of each, on the line `z`. */
const row=(a:number,b:number,r:number,z:number):Record<string,Point>=>
 Object.fromEntries(every(1,a,b).map(col=>[col+','+r,[(col+.5)*S,z] as Point]));
/** The room of the tower over the loft, three squares by five; `north` and `south` are the lines of its end rows. */
const towerRoom=(north:number,south:number):Record<string,Point>=>Object.fromEntries([3,4,5,6,7].flatMap(r=>
 [2.4,4.5,6.9].map((x,col)=>[col+','+r,[x,r===3?north:r===7?south:(r+.5)*S] as Point])));
const ROOM=Object.keys(towerRoom(0,0));
/** The landing of the stair, the same on every floor over the loft. */
const LANDING:Record<string,Point>={'2,2':[6.75,7.9]};
const LANDING_RECTS:readonly Rect[]=[[6.3,7.05,6.75,8],[6.45,7.05,7.2,10.4]];
/** The two high storeys reach from the tower to the east end of the church. */
const OVER_CHURCH:Rect=[1.4,81,6.4,23.9];
const OVER_TOWER:Rect=[1.4,8.3,6.4,23.6];
const loftSpots=Object.fromEntries(['2,2','0,3','1,3','2,3','1,4','2,4','1,5','2,5','0,6','1,6','2,6','0,7','1,7','2,7'].map(key=>{
 const [col,row]=key.split(',').map(Number);
 // south of the organ case: from the middle of this square the step east would graze the oak of the case
 if(key==='0,6')return [key,[2.4,20.1] as Point];
 return [key,(row===2?[6.75,7.9]:[col<=0?2.4:col===1?4.5:6.9,(row+.5)*S]) as Point];
}));
export const FLOORS:Readonly<Record<FloorId,TowerFloor>>={
 // the landing with its bridge and the gallery, less the case of the organ
 loft:{height:LOFT_HEIGHT,spots:loftSpots,over:OVER_TOWER,wall:'Zábradlí a varhany. Dál to z kruchty nejde.',
  rects:[[3.9,7.4,10.15,22.75],[1.9,4.2,10.1,11.6],[1.9,4.2,19.75,22.75],[6.45,7,7.2,10.2],[6.3,7,6.75,8]]},
 // the room of the tower and the two galleries that run from it along the nave, behind their balustrades
 triforium:{height:TRIFORIUM_HEIGHT,over:OVER_CHURCH,wall:'Zábradlí a zeď. Dál to po triforiu nejde.',
  spots:{...LANDING,...towerRoom(11.9,21.1),...row(3,26,3,11.9),...row(3,26,7,21.1)},
  rects:[...LANDING_RECTS,[2.1,7.4,10.2,22.7],[6.9,80.4,11.75,11.98],[6.9,80.4,21.02,21.28]],
  planks:new Set(ROOM)},
 // under the ridge: the walk over the vaults, the two walks across it and out by the dormers onto the ledges
 krov:{height:KROV_HEIGHT,over:OVER_CHURCH,wall:'Zábradlí, trámy a střecha. Tudy to nejde.',
  // the walk across in the east lies off the middle of its squares, so the whole of column 19 is set on it
  spots:{...LANDING,...towerRoom(11,22.3),...row(3,26,5,16.5),...row(4,24,3,9.8),...row(4,24,7,23.2),
   ...row(7,7,4,13.5),...row(7,7,6,19.5),
   '19,3':[59.1,9.8],'19,4':[59.1,13.5],'19,5':[59.1,16.5],'19,6':[59.1,19.5],'19,7':[59.1,23.2]},
  rects:[...LANDING_RECTS,[2.1,7.4,10.2,22.7],[6.9,80.5,16.05,16.95],[21.75,22.85,9.6,23.4],[58.6,59.7,9.6,23.4],
   // the ledges: narrow past the cheeks of the two dormers, wider between and beyond them
   [12.5,74.9,9.6,9.95],[12.5,20.8,9.6,10.6],[23.7,57.5,9.6,10.6],[60.6,74.9,9.6,10.6],
   [12.5,74.9,23.05,23.4],[12.5,20.8,22.4,23.4],[23.7,57.5,22.4,23.4],[60.6,74.9,22.4,23.4]],
  planks:new Set([...ROOM,...every(1,3,26).map(col=>col+',5'),'7,4','7,6','19,4','19,6'])},
 // round the bell, the posts of its frame and the stair to the lookout
 campanile:{height:CAMPANILE_HEIGHT,over:OVER_TOWER,wall:'Zvon, trámy a zeď. Tudy to nejde.',
  spots:{'2,2':[6.75,7.9],'2,3':[6.7,11.55],'2,4':[6,14.35],'2,5':[6.9,16.4],'2,6':[6.05,20.4],'2,7':[6.4,21.5],
   '1,4':[4.5,14.35],'1,6':[4.5,19.4],'1,7':[4.5,21.5],'0,4':[2.9,14.35],'0,5':[2.8,16.4],'0,6':[2.8,20.4],'0,7':[2.6,21.5]},
  rects:[[6.3,7.3,6.75,8],[6.45,7.2,7.2,10.2],[6,7.4,10.1,12.9],[5.35,6.25,12.7,14.6],[2.1,7.45,14.15,14.55],
   [2.1,2.9,14.2,18.55],[6.55,7.45,14.2,18.6],[2.1,7.45,18,18.55],[2.9,6.25,18.4,19.9],[2.1,7.45,19.9,22.5]]},
 // The walk over the monastery, all round the tower: the terrace north of the balustrade with the rails of the
 // stairwell, the two ways through it (LOOKOUT_PASSAGES), the narrow walks beside the spire and the terrace south of it.
 specula:{height:SPECULA_HEIGHT,over:[.4,8.9,9,24],wall:'Zábradlí nebo helma věže. Tudy to nejde.',
  spots:{'0,3':[1.4,9.6],'1,3':[4.5,9.6],'2,3':[7.8,9.6],'0,4':[1.4,12.85],'2,4':[7.85,12.5],
   '0,5':[.95,16.5],'2,5':[8.22,16.5],'0,6':[1.3,20.3],'1,6':[4.5,20.5],'2,6':[8,20.3],
   '0,7':[1.5,21.5],'1,7':[4.5,21.5],'2,7':[7.5,21.5]},
  rects:[
   // the north terrace, round the stairwell
   [1.2,7.95,9.42,9.68],[1.2,1.95,9.42,10.2],[.8,1.95,10,13.25],
   [6.25,7.95,9.42,10.75],[7.6,8.1,9.95,13.3],[6.2,7.8,11.25,12.15],[6.25,8.1,12.65,13.25],
   // west: through the balustrade, beside the spire and out behind it
   [.93,1.65,13.2,14.1],[.75,1.65,14,14.5],[.75,1.35,14.4,14.9],[.75,1.15,14.8,18.2],
   [.75,1.35,18.1,18.6],[.75,1.65,18.5,19.2],[.75,2.2,19,20.3],
   // east the same way
   [7.5,8.12,13.2,14.1],[7.7,8.3,14,14.5],[7.85,8.3,14.4,14.9],[8.08,8.3,14.8,18.2],
   [7.9,8.3,18.1,18.6],[7.5,8.3,18.5,19.2],[7.1,8.3,19,20.3],
   // the south terrace
   [.75,8.3,20.2,22.9]]},
};
export const floorOf=(relief:string|undefined):TowerFloor|undefined=>
 relief&&Object.prototype.hasOwnProperty.call(FLOORS,relief)?FLOORS[relief as FloorId]:undefined;
const key=(x:number,y:number)=>(x-ORIGIN.x)+','+(y-ORIGIN.y);
export const floorCell=(floor:FloorId,x:number,y:number):boolean=>key(x,y) in FLOORS[floor].spots;
/** Is the floor underfoot in this square laid with planks? */
export const onPlanks=(relief:string|undefined,x:number,y:number):boolean=>!!floorOf(relief)?.planks?.has(key(x,y));
export const loftCell=(x:number,y:number):boolean=>floorCell('loft',x,y);

/** A point of the free view, in squares of the grounds, held on a floor of the tower. */
export function clampToFloor(floor:FloorId,x:number,y:number):{x:number;y:number}{
 const px=x*S-CHURCH_AT.x,pz=y*S-CHURCH_AT.z,to=clampToRects(FLOORS[floor].rects,px,pz);
 return to.x===px&&to.z===pz?{x,y}:{x:(CHURCH_AT.x+to.x)/S,y:(CHURCH_AT.z+to.z)/S};
}
export const clampToLoft=(x:number,y:number):{x:number;y:number}=>clampToFloor('loft',x,y);
/** Over which points of the grounds the floor underfoot is the loft's. */
export const overLoft=(x:number,z:number):boolean=>inRect(OVER_TOWER,x-CHURCH_AT.x,z-CHURCH_AT.z);
/** Where the eye stands in a square of a floor on the grid, in metres of the grounds. */
export function floorSpot(floor:FloorId,x:number,y:number):{x:number;z:number}{
 const to=FLOORS[floor].spots[key(x,y)]??[(x-ORIGIN.x+.5)*S,(y-ORIGIN.y+.5)*S];
 return {x:CHURCH_AT.x+to[0],z:CHURCH_AT.z+to[1]};
}
export const loftSpot=(x:number,y:number):{x:number;z:number}=>floorSpot('loft',x,y);

// ---- the flights ----------------------------------------------------------------------------------------------------

export type StairId='turris'|'turris_alta'|'turris_tri'|'turris_krov'|'scala';
export type TowerRelief=StairId|FloorId;
interface StairEnd{
 /** The floor it lets out on; none is the floor of the church. */
 floor?:FloorId;
 /** The square of the party there, and the way it faces coming out. */
 square:{x:number;y:number};leave:Direction;
 /** The steps of the grid that lead from that square onto the stair. */
 gridIn:readonly Direction[];
 /** Offered by the key F there: what it says. */
 key?:string;
 /** What F says on the stair when this end lies ahead, and what is told when one takes it. */
 ahead:string;told:string;
 /** Walking into the stair here in the free view (metres of the plot; walking west, or north). */
 mouth:(x:number,z:number,west:boolean,north:boolean)=>boolean;
}
export interface TowerFlight{
 id:StairId;path:Spiral;newel:Point;
 /** Metres of the path where the grid stops, both floors among them. */
 stations:readonly number[];
 /** The square of the party while it is on the stair. */
 stand:{x:number;y:number};
 /** Wooden treads, for the sound of the step on them; none is stone. */
 wood?:'oak';
 over:Rect;
 lower:StairEnd;upper:StairEnd;
}
const NORTH:Direction=0,EAST:Direction=1,SOUTH:Direction=2,WEST:Direction=3;
/** The mouths on a landing over the loft: down is on its north side, up on its south. */
const downMouth=(x:number,z:number,west:boolean,north:boolean)=>x>6.2&&z>6.7&&(west&&x<7&&z<=7.45||north&&x<7.35&&z<7.2);
const upMouth=(x:number,z:number,west:boolean)=>west&&x>6.2&&x<7&&z>7.45&&z<8.2;
const scalaDoor=(east:number,west:number)=>(x:number,z:number,goingWest:boolean)=>goingWest&&x<east&&x>west&&z>10.9&&z<12.2;
export const FLIGHTS:Readonly<Record<StairId,TowerFlight>>={
 turris:{id:'turris',path:TOWER,newel:NEWEL,stations:stationsAt(TOWER,every(90,90,630)),stand:TOWER_NEWEL,over:OVER_TOWER,
  lower:{square:TOWER_DOOR,leave:EAST,gridIn:[WEST],ahead:'Sejít až do lodi',told:'Sešel jsi po točitých schodech do lodi.',
   mouth:(x,z,west)=>west&&x<7.15&&x>6.3&&z>6.3&&z<7.9},
  // on the loft the way down is west of the landing, and north of it too: who turns round walks the way he came
  upper:{floor:'loft',square:TOWER_LANDING,leave:SOUTH,gridIn:[WEST,NORTH],ahead:'Vyjít až na kruchtu',
   told:'Po točitých schodech jsi vystoupal na kruchtu.',mouth:downMouth}},
 turris_alta:{id:'turris_alta',path:UPPER,newel:NEWEL,stations:stationsAt(UPPER,every(180,900,1620)),stand:TOWER_NEWEL,over:OVER_TOWER,
  // from a floor the grid takes the stair up by the key only: west and north there lead down
  lower:{floor:'loft',square:TOWER_LANDING,leave:SOUTH,gridIn:[],key:'Po schodech nahoru na triforium',
   ahead:'Sejít až na kruchtu',told:'Sešel jsi věží zpátky na kruchtu.',mouth:upMouth},
  upper:{floor:'triforium',square:TOWER_LANDING,leave:SOUTH,gridIn:[WEST,NORTH],ahead:'Vyjít až na triforium',
   told:'Stoupal jsi věží, dokud se schody neotevřely na triforium.',mouth:downMouth}},
 turris_tri:{id:'turris_tri',path:HIGHER,newel:NEWEL,stations:stationsAt(HIGHER,every(180,1980,3420)),stand:TOWER_NEWEL,over:OVER_TOWER,
  lower:{floor:'triforium',square:TOWER_LANDING,leave:SOUTH,gridIn:[],key:'Po schodech nahoru do krovu',
   ahead:'Sejít až na triforium',told:'Sešel jsi věží zpátky na triforium.',mouth:upMouth},
  upper:{floor:'krov',square:TOWER_LANDING,leave:SOUTH,gridIn:[WEST,NORTH],ahead:'Vyjít až do krovu',
   told:'Po točitých schodech jsi vystoupal do krovu, nad klenby lodi.',mouth:downMouth}},
 turris_krov:{id:'turris_krov',path:BELLWARD,newel:NEWEL,stations:stationsAt(BELLWARD,[3780]),stand:TOWER_NEWEL,over:OVER_TOWER,
  lower:{floor:'krov',square:TOWER_LANDING,leave:SOUTH,gridIn:[],key:'Po schodech nahoru ke zvonům',
   ahead:'Sejít až do krovu',told:'Sešel jsi věží zpátky do krovu.',mouth:upMouth},
  upper:{floor:'campanile',square:TOWER_LANDING,leave:SOUTH,gridIn:[WEST,NORTH],key:'Po schodech dolů do krovu',
   ahead:'Vyjít až ke zvonům',told:'Stoupal jsi věží, dokud se schody neotevřely ke zvonům.',
   // nothing leads up from the bell floor here, so the whole landing is the way down
   mouth:(x,z,west,north)=>x>6.2&&z>6.7&&(west&&x<7&&z<8||north&&x<7.35&&z<7.6)}},
 scala:{id:'scala',wood:'oak',path:SCALA,newel:SCALA_AT,stations:stationsAt(SCALA,every(180,180,900)),stand:SCALA_NEWEL,over:[1.4,8.4,9,13.6],
  lower:{floor:'campanile',square:SCALA_DOOR,leave:EAST,gridIn:[WEST],key:'Po schodech nahoru na vyhlídku',
   ahead:'Sejít až ke zvonům',told:'Sešel jsi po dubových schodech zpátky ke zvonům.',mouth:scalaDoor(6.3,5.3)},
  upper:{floor:'specula',square:SCALA_HEAD,leave:EAST,gridIn:[WEST],key:'Po schodech dolů ke zvonům',
   ahead:'Vyjít až na vyhlídku',told:'Po dubových schodech jsi vylezl na vyhlídku. Klášter leží pod tebou.',mouth:scalaDoor(6.9,5.8)}},
};
const ALL:readonly TowerFlight[]=Object.values(FLIGHTS);
export const stairOf=(relief:string|undefined):TowerFlight|undefined=>
 relief&&Object.prototype.hasOwnProperty.call(FLIGHTS,relief)?FLIGHTS[relief as StairId]:undefined;
export const towerCell=(x:number,y:number,stair:StairId='turris'):boolean=>x===FLIGHTS[stair].stand.x&&y===FLIGHTS[stair].stand.y;

/** A save made on the one long stair that led from the loft to the bells, before it got two landings on the way: the
 * same step of the model, on the flight it belongs to. A place that the first flight still has stays as it is. */
export function upperStairPlace(climb:number):{relief:StairId;climb:number}{
 const first=FLIGHTS.turris_alta.path;
 if(climb<=first.length)return {relief:'turris_alta',climb};
 // metres of the old path were the same level way to the arc and then so much for each degree round the newel
 const perDeg=RADIUS*Math.PI/180,deg=750+(climb-first.metres(750))/perDeg;
 const [relief,from,to]=deg<3600?['turris_tri',1830,3570] as const:['turris_krov',3630,3930] as const;
 const path=FLIGHTS[relief].path;
 return {relief,climb:Math.min(path.length,path.metres(Math.max(from,Math.min(to,deg)))+Math.max(0,deg-to)*perDeg)};
}

/** The height underfoot on a stair or a floor of the tower at a point of the grounds; nothing off them. */
export function towerGround(relief:string|undefined,climb:number|undefined,x:number,z:number):number|undefined{
 const px=x-CHURCH_AT.x,pz=z-CHURCH_AT.z,stair=stairOf(relief);
 if(stair)return inRect(stair.over,px,pz)?stair.path.at(climb??0).y:undefined;
 const floor=floorOf(relief);
 return floor&&inRect(floor.over,px,pz)?floor.height:undefined;
}

/** A place on a stair in metres of the grounds. */
export function towerPoint(s:number,stair:StairId='turris'){
 const p=FLIGHTS[stair].path.at(s);
 return {x:CHURCH_AT.x+p.x,z:CHURCH_AT.z+p.z,y:p.y,yaw:p.yaw};
}

/** Where the eye turns of itself inside the shaft (stairFlight.ts). */
export const stairBend=(s:number,along:number,stair:StairId='turris'):number=>bendAt(s,along,FLIGHTS[stair].path.length);
export const stairNod=(s:number,along:number,stair:StairId='turris'):number=>nodAt(s,along,FLIGHTS[stair].path.length);

// ---- the grid -------------------------------------------------------------------------------------------------------

/** Metres of the path at the stations of the first flight: 0 before the door, a quarter turn apart, then the loft. */
export const STATIONS:readonly number[]=FLIGHTS.turris.stations;
export const stationAt=(s:number,stair:StairId='turris'):number=>nearestStation(FLIGHTS[stair].stations,s);
/** The way up, or down, at station k. */
export const stairDir=(k:number,sense:1|-1,stair:StairId='turris'):Direction=>
 stationDir(FLIGHTS[stair].path,FLIGHTS[stair].stations,k,sense);
const opposite=(d:Direction):Direction=>((d+2)%4) as Direction;

export interface TowerState{floor:number;x:number;y:number;dir:Direction;relief?:string;climb?:number}
/** Where the stair puts the party. */
export interface TowerPlace{x:number;y:number;dir:Direction;relief?:TowerRelief;climb?:number}

const stationPlace=(f:TowerFlight,k:number,dir:Direction):TowerPlace=>({...f.stand,relief:f.id,climb:f.stations[k],dir});
const outPlace=(e:StairEnd,dir:Direction):TowerPlace=>({...e.square,relief:e.floor,dir});
const at=(s:TowerState,e:StairEnd)=>e.floor===s.relief&&s.x===e.square.x&&s.y===e.square.y;

/** On the grid a step `moveDir` on a stair of the tower or into one of its mouths: where it leads, why it does not go,
 * or null when it is none of the stair's business. `back`: stepping backwards, the face stays the other way. */
export function towerStep(s:TowerState,moveDir:Direction,back:boolean):TowerPlace|{bump:string}|null{
 if(s.floor!==PRECINCT)return null;
 const face=(d:Direction)=>back?opposite(d):d;
 const on=stairOf(s.relief);
 if(!on){
  for(const f of ALL)for(const [e,k,sense] of [[f.lower,1,1],[f.upper,f.stations.length-2,-1]] as const){
   if(at(s,e)&&e.gridIn.includes(moveDir))return stationPlace(f,k,face(stationDir(f.path,f.stations,k,sense)));
  }
  return null;
 }
 const k=nearestStation(on.stations,s.climb??0),up=stationDir(on.path,on.stations,k,1);
 const sense=moveDir===up?1:moveDir===opposite(up)?-1:0;
 if(!sense)return {bump:'Po točitých schodech se jde jen nahoru, nebo dolů.'};
 const n=k+sense;
 if(n>=on.stations.length-1)return outPlace(on.upper,face(on.upper.leave));
 if(n<=0)return outPlace(on.lower,face(on.lower.leave));
 return stationPlace(on,n,face(stationDir(on.path,on.stations,n,sense)));
}

/** What the key F offers in the tower: on a stair to its end in the way one faces, before a stair onto it. */
export function stairAction(s:TowerState):{label:string;told:string;to:TowerPlace}|undefined{
 if(s.floor!==PRECINCT||!s.relief)return;
 const on=stairOf(s.relief);
 if(on){
  const e=Math.cos(DIR_TO_RAD[s.dir]-on.path.at(s.climb??0).yaw)>-.3?on.upper:on.lower;
  return {label:e.ahead,told:e.told,to:outPlace(e,e.leave)};
 }
 for(const f of ALL)for(const [e,k,sense] of [[f.lower,1,1],[f.upper,f.stations.length-2,-1]] as const){
  if(e.key&&at(s,e))return {label:e.key,told:'',to:stationPlace(f,k,stationDir(f.path,f.stations,k,sense))};
 }
}

// ---- the free view: led along the path ------------------------------------------------------------------------------

/** One on a stair of the tower in the free view; none said is the first flight. */
export interface Climb extends Lead{flight?:StairId}

/** Is one at x,z (metres of the grounds) walking (hx, hz) into a mouth of a stair? Gives where on which path.
 * The mouths are walked into westward; the top of a flight of the tower also northward, at the end of the bridge. */
export function towerDoor(floor:number,relief:string|undefined,x:number,z:number,hx:number,hz:number,look=Math.atan2(hz,hx)):Climb|null{
 const way=Math.hypot(hx,hz),west=hx<=-.5*way,north=hz<=-.5*way;
 if(floor!==PRECINCT||!way||!west&&!north)return null;
 const px=x-CHURCH_AT.x,pz=z-CHURCH_AT.z;
 for(const f of ALL)for(const end of ['lower','upper'] as const){
  const e=f[end];
  if(e.floor===relief&&e.mouth(px,pz,west,north))return {...leadFrom(f.path,end,px,pz,hx,hz,look),flight:f.id};
 }
 return null;
}

/** One frame on a stair: `forward` is W less S, `look` where the eye is turned, `step` the metres the legs make.
 * Gives the new place, how far the path turned on the way and, at either end, which floor one has reached. */
export function climbStep(c:Climb,forward:number,look:number,step:number):
 {x:number;z:number;y:number;turn:number;tilt:number;done:'ground'|FloorId|null}{
 const f=FLIGHTS[c.flight??'turris'],{end,x,z,...rest}=leadStep(f.path,c,forward,look,step);
 return {x:CHURCH_AT.x+x,z:CHURCH_AT.z+z,...rest,done:end?f[end].floor??'ground':null};
}
/** The square of the party and the floor, out of a stair at the end `done` of climbStep. */
export function stairExit(stair:StairId,done:'ground'|FloorId,dir:Direction):TowerPlace{
 const f=FLIGHTS[stair];
 return outPlace((f.lower.floor??'ground')===done?f.lower:f.upper,dir);
}

// ---- the grid: the eye glides along the path ------------------------------------------------------------------------

/** Further than this the eye does not glide but is there at once: the key F has taken it. */
const LEAP=9;

/** On the grid the state jumps from station to station; this takes the eye there along the path. */
export class TowerTravel{
 private s:number|null=null;
 private on:StairId='turris';
 private look=0;
 private was:string|undefined;
 private first=true;
 /** Once a frame. Null when the eye is not on a stair. */
 step(state:{floor:number;relief?:string;climb?:number;dir:Direction},dt:number):{x:number;z:number;y:number;yaw:number;pitch:number}|null{
  const stair=state.floor===PRECINCT?stairOf(state.relief):undefined;
  const came=this.was,first=this.first;
  this.was=state.floor===PRECINCT?state.relief:undefined;this.first=false;
  if(state.floor!==PRECINCT){this.s=null;return null;}
  if(stair&&stair.id!==this.on){this.on=stair.id;this.s=null;}
  if(!stair&&this.s===null)return null;
  const f=FLIGHTS[this.on],length=f.path.length;
  if(!stair&&state.relief!==f.lower.floor&&state.relief!==f.upper.floor){this.s=null;return null;}
  const target=stair?state.climb??0:state.relief===f.upper.floor?length:0;
  const starting=this.s===null;
  if(starting)this.s=first?target:came===f.upper.floor?length:came===f.lower.floor?0:target;
  if(Math.abs(target-this.s!)>LEAP){
   if(!stair){this.s=null;return null;}
   this.s=target;
  }
  const most=Math.max(3.6,Math.abs(target-this.s!)*3)*dt;
  this.s=this.s!+Math.max(-most,Math.min(most,target-this.s!));
  const arrived=Math.abs(target-this.s)<1e-3;
  const p=towerPoint(this.s,this.on);
  // how far the face is turned from the way up, at the station one is going to
  const way=stair?towerPoint(target,this.on).yaw:p.yaw;
  const want=turnBetween(way,DIR_TO_RAD[state.dir]);
  if(starting)this.look=want;
  else this.look+=turnBetween(this.look,want)*Math.min(1,dt*9);
  if(!stair&&arrived&&Math.abs(turnBetween(this.look,want))<.02){this.s=null;return null;}
  const along=Math.cos(this.look);
  // the grid stands in the middle of the square before the door: the last metre leads there
  const middle=this.on==='turris'?Math.max(0,1-this.s)*((TOWER_DOOR.y+.5)*S-(CHURCH_AT.z+FOOT_Z)):0;
  return {...p,z:p.z+middle,yaw:p.yaw+this.look+stairBend(this.s,along,this.on),pitch:stairNod(this.s,along,this.on)};
 }
}

/** The light of the torch kept inside the shaft of a stair, in metres of the grounds; null when the eye is not in it. */
export function towerLamp(floor:number,relief:string|undefined,eye:{x:number;z:number},lamp:{x:number;z:number}):{x:number;z:number}|null{
 const stair=stairOf(relief);
 if(floor!==PRECINCT||!stair)return null;
 const cx=CHURCH_AT.x+stair.newel[0],cz=CHURCH_AT.z+stair.newel[1];
 if(Math.hypot(eye.x-cx,eye.z-cz)>1.7)return null;
 const r=Math.hypot(lamp.x-cx,lamp.z-cz),to=Math.max(.45,Math.min(1.55,r));
 return to===r||!r?null:{x:cx+(lamp.x-cx)*to/r,z:cz+(lamp.z-cz)*to/r};
}

// ---- from the nave: the pier beside the door --------------------------------------------------------------------------

/** A pier stands before the niche on its south side: who walks straight at the door from the nave would stop on it.
 * The way in runs north of it (FOOT_Z). This far east of the door, in metres of the plot, one is eased onto that way. */
const FUNNEL_FROM=7.15,FUNNEL_TO=10.8,FUNNEL_NORTH=6.6;
/** How far the body of one walking (hx, hz) into the niche is shifted across this frame, at most `step`, in metres of
 * the grounds; north is negative. 0 when he is not on his way into it. */
export function towerFunnel(floor:number,relief:string|undefined,x:number,z:number,hx:number,hz:number,step:number):number{
 if(floor!==PRECINCT||relief||hx>=-.5*Math.hypot(hx,hz))return 0;
 const px=x-CHURCH_AT.x,pz=z-CHURCH_AT.z;
 if(px<=FUNNEL_FROM||px>=FUNNEL_TO||pz<S*2||pz>=S*3)return 0;
 // one who aims past the door to the north is held to it as well, inside the square of the door only
 return pz>FOOT_Z?-Math.min(step,pz-FOOT_Z):pz<FUNNEL_NORTH?Math.min(step,FUNNEL_NORTH-pz):0;
}
/** The same for an arrow that walks a square: into the square before the door from the east it leads along that way,
 * not to the middle of the square. In metres of the grounds. */
export function towerArrow(floor:number,relief:string|undefined,from:{x:number;y:number},to:{x:number;y:number}):{x:number;z:number}|null{
 if(floor!==PRECINCT||relief||to.x!==TOWER_DOOR.x||to.y!==TOWER_DOOR.y||from.x!==TOWER_DOOR.x+1||from.y!==TOWER_DOOR.y)return null;
 return {x:(to.x+.5)*S,z:CHURCH_AT.z+FOOT_Z};
}
