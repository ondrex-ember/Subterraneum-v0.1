/** GOLDEN: where the friendly bats and jackdaws live and which way each of them goes (docs/VESPERTILIO-MONEDULA.md).
 * Data only. A new resident is one more entry here: the installer, the patrol (wingedPet.ts) and the guard test
 * (wingedRoutes.test.ts) take it up by themselves. Places are in squares, fractions included (the middle of square
 * 31 is 31.5); heights are metres above the ground under that place. The flight from stop to stop runs straight in
 * the plan, so every leg has to stay in open air: no wall and no door in the way. */
import {MONASTERY_FLOOR} from './monasteryData';
import {PRECINCT} from './precinctData';
import {LACUS,LACUS_WATER_Y} from './lacusData';
import type {WingedSpell} from './winged';
import {TILE_METERS} from './world/coords';

export interface WingedStop{
 x:number;y:number;
 /** m above the ground at which it comes flying to this stop */
 h:number;
 /** settles here: a bat hangs from whatever roofs the place, a jackdaw stands on whatever lies under it */
 perch?:true;
 /** s it stays before it goes on */
 rest?:number;
}
export interface WingedRoute{
 id:string;spell:WingedSpell;floor:number;
 /** the square it is installed on */
 x:number;y:number;
 where:string;
 /** the one in the Cella: it comes and goes with the Cella's features */
 cella?:true;
 stops:readonly WingedStop[];
 /** where the ground lies under water, heights are counted from this level instead */
 waterline?:number;
}

/** Patro I, the cellars under the church */
const CELLARS=1;

export const WINGED_ROUTES:readonly WingedRoute[]=[
 {id:'cella_friendly_bat',spell:'vespertilio',floor:MONASTERY_FLOOR,x:31,y:2,where:'Cella',cella:true,stops:[
  {x:31.4,y:2.4,h:2.4,perch:true,rest:11},
  {x:33.6,y:1.7,h:2.2},
  {x:34.2,y:4.3,h:2.4,perch:true,rest:7},
  {x:31.3,y:4.6,h:2.1},
 ]},
 {id:'crypt_friendly_bat',spell:'vespertilio',floor:CELLARS,x:7,y:16,where:'Bertoldova chodba pod kostelem',stops:[
  {x:7.5,y:16.5,h:2.2,perch:true,rest:9},
  {x:7.2,y:13.5,h:1.9},
  {x:7.8,y:9.6,h:2.2,perch:true,rest:6},
  {x:7.6,y:12.5,h:2.1},
 ]},
 {id:'lacus_friendly_bat',spell:'vespertilio',floor:LACUS,x:19,y:7,where:'Lacus Quercus',waterline:LACUS_WATER_Y,stops:[
  {x:19.5,y:7.5,h:2.6,perch:true,rest:8},
  {x:15.5,y:7.5,h:2.2},
  {x:11.5,y:7.8,h:2.4},
  {x:8.9,y:7.2,h:3.0,perch:true,rest:6},
  {x:10.5,y:11.0,h:1.6},
  {x:14.5,y:12.0,h:1.9},
  {x:18.6,y:9.6,h:2.2},
 ]},
 {id:'cella_friendly_jackdaw',spell:'monedula',floor:MONASTERY_FLOOR,x:33,y:4,where:'Cella',cella:true,stops:[
  {x:33.5,y:4.5,h:1.5,perch:true,rest:10},
  {x:31.6,y:4.3,h:1.6,perch:true,rest:5},
  {x:31.8,y:2.3,h:2.1},
  {x:34.1,y:2.5,h:1.6,perch:true,rest:6},
 ]},
 {id:'foculus_friendly_jackdaw',spell:'monedula',floor:MONASTERY_FLOOR,x:4,y:3,where:'Foculus',stops:[
  {x:4.5,y:3.5,h:1.5,perch:true,rest:9},
  {x:2.6,y:5.4,h:1.7,perch:true,rest:5},
  {x:2.6,y:2.8,h:2.1},
  {x:4.6,y:5.3,h:1.6,perch:true,rest:6},
 ]},
 {id:'garden_friendly_jackdaw',spell:'monedula',floor:PRECINCT,x:85,y:33,where:'Zahrada u infirmaria',stops:[
  {x:85.5,y:33.5,h:1.4,perch:true,rest:9},
  {x:88.0,y:31.0,h:2.4},
  {x:89.5,y:28.5,h:1.8,perch:true,rest:6},
  {x:84.0,y:30.0,h:2.8},
  {x:79.5,y:33.5,h:1.8,perch:true,rest:7},
  {x:82.5,y:36.0,h:2.2},
 ]},
];

/** m from the nearest stop within which a resident goes about; from further off nobody sees it. */
export const WINGED_SIGHT=16;
export const nearRoute=(r:WingedRoute,x:number,z:number):boolean=>r.stops.some(s=>Math.hypot(s.x*TILE_METERS-x,s.y*TILE_METERS-z)<=WINGED_SIGHT);
export const wingedRoute=(id:string):WingedRoute|undefined=>WINGED_ROUTES.find(r=>r.id===id);
