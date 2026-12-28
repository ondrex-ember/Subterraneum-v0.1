/** A test yard for the body of the free view, on the garth: flights of stairs, ledges and a low beam.
 * It stands while the party is on a visit to it from the desk in the Cella, or with ?fyzika=1 in the address.
 * It is no part of the world: the map and the enemies know nothing about it, and a saved game keeps only that
 * the party is on the visit (`yard`). The blocks here are both what is drawn and what is bumped into.
 * Metres in the frame of the grounds floor. */
import type {Solid} from './ground';
import {PRECINCT} from './precinctData';
import {TILE_METERS as S} from './world/coords';

export type YardSolid=Solid&{wood?:boolean};
export interface YardSign{text:string;x:number;y:number;z:number}

/** The middle of a row of floor squares, so that the arrows of a phone walk straight onto what stands there. */
const row=(ty:number)=>(ty+.5)*S;
const strip=(x0:number,x1:number,ty:number,top:number,half=.9):YardSolid=>({x0,x1,z0:row(ty)-half,z1:row(ty)+half,top});
/** Steps going up to the east, with a landing on the last one. */
const flight=(x0:number,ty:number,rise:number,tread:number,n:number,landing=1.5):YardSolid[]=>
 Array.from({length:n},(_,i)=>strip(x0+i*tread,x0+(i+1)*tread+(i===n-1?landing:0),ty,rise*(i+1)));

export const STAIRS=[{ty:46,rise:.18,tread:.36},{ty:48,rise:.22,tread:.32},{ty:50,rise:.28,tread:.32}] as const;
export const STAIR_X=165,STEPS=6;
export const LEDGES=[{x:165,top:.5},{x:171,top:.73},{x:177,top:.9}] as const;
export const LEDGE_ROW=52,CHAIN_ROW=54,BEAM_ROW=44;
/** Where one arrives from the desk: a square of the grounds floor west of the flights, looking east at them. */
export const YARD_ENTRY={x:53,y:48,dir:1} as const;

export const YARD:readonly YardSolid[]=[
 ...STAIRS.flatMap(s=>flight(STAIR_X,s.ty,s.rise,s.tread,STEPS)),
 ...LEDGES.map(l=>strip(l.x,l.x+2.4,LEDGE_ROW,l.top)),
 // each of these is one hands' pull above the last
 strip(168,171,CHAIN_ROW,.73),strip(171,174,CHAIN_ROW,1.46),strip(174,177,CHAIN_ROW,2.19),
 // a beam on two posts, to walk under and to bump the head on
 {x0:168,x1:168.5,z0:row(BEAM_ROW)-1.05,z1:row(BEAM_ROW)+1.05,top:1.95,bottom:1.75,wood:true},
 {x0:168.15,x1:168.35,z0:row(BEAM_ROW)-1.05,z1:row(BEAM_ROW)-.9,top:1.75,wood:true},
 {x0:168.15,x1:168.35,z0:row(BEAM_ROW)+.9,z1:row(BEAM_ROW)+1.05,top:1.75,wood:true},
];

const cm=(m:number)=>`${Math.round(m*100)} cm`;
export const YARD_SIGNS:readonly YardSign[]=[
 ...STAIRS.map(s=>({text:`schod ${cm(s.rise)}`,x:STAIR_X-.1,y:.7,z:row(s.ty)-1})),
 ...LEDGES.map(l=>({text:`hrana ${cm(l.top)}`,x:l.x,y:l.top+.3,z:row(LEDGE_ROW)-1})),
 {text:'73 → 146 → 219 cm',x:168,y:1.1,z:row(CHAIN_ROW)-1},
 {text:'trám 175 cm',x:168,y:2.2,z:row(BEAM_ROW)},
];

/** Is the yard asked for in the address of the page? */
export const yardAsked=(search:string):boolean=>new URLSearchParams(search).get('fyzika')==='1';
const asked=typeof location!=='undefined'&&yardAsked(location.search);
const NONE:readonly Solid[]=[];
export const yardSolids=(state:{floor:number;yard?:boolean}):readonly Solid[]=>(asked||state.yard)&&state.floor===PRECINCT?YARD:NONE;
