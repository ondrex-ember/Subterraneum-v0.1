import {SILVA_WEST,silvaDeepAt} from './silvaOccidentalisData';
import {PALUS,palusDeepAt} from './palusData';
/** Swimming and diving in the fish ponds. Water deeper than a man can wade is no wall to the party: they swim it, may
 * dive under it, and in a frost walk over it. A hole cut in the ice lets one fall in; under the sheet one swims by
 * diving and comes up only in a hole. Enemies, crates and the cat keep to the old rules, so the squares of the
 * map stay as they are (precinctData). Plain arithmetic, no drawing and no changes of the state. */
import {LACUS,lacusDeepAt} from './lacusData';
import {PONDS,pondAt,wadeable,type PondState} from './ponds';
import {PLAN,PRECINCT} from './precinctData';
import {reliefAt} from './world/caveRelief';
import {onLevel} from './world/caveLevels';
import type {GameState,LootEntry} from './types';

export type Waters=Pick<GameState,'floor'|'ponds'|'ice'|'frost'>;
type Party=Waters&Pick<GameState,'x'|'y'|'relief'|'dive'>&Partial<Pick<GameState,'floors'>>;

/** The ponds freeze only in winter and only while it freezes in Olomouc; in a thaw the water is open.
 * With no temperature to go by, a winter pond stays as it was (`was`), and frozen if nothing is known. */
export const pondsFreeze=(winter:boolean,temperatureC:number|null,was=true):boolean=>winter&&(temperatureC===null?was:temperatureC<=0);
/** A pond this close to full carries the ice; the sheet is drawn by the same rule. */
export const ICE_HOLDS=.1;
export const frozenPond=(s:PondState|undefined,index:number):boolean=>(s?.level[index]??PONDS[index].full)>=PONDS[index].full-ICE_HOLDS;

/** Holes cut in the ice of the two bigger ponds, as squares of the plan. Only the ice of winter has them;
 * Glacies freezes them over. */
export const ICE_HOLES=[{pond:1,px:-17,py:-8},{pond:2,px:-28,py:-8}] as const;
const holeSquare=(x:number,y:number)=>ICE_HOLES.find(h=>h.px===x+PLAN.x0&&h.py===y+PLAN.y0);
const spellIce=(s:Waters,x:number,y:number)=>s.ice?.floor===PRECINCT&&s.ice.cells.includes(x+','+y);
/** An open hole in the sheet underfoot or overhead. */
export function openHole(s:Waters,x:number,y:number):boolean{
 const hole=s.floor===PRECINCT&&s.frost?holeSquare(x,y):undefined;
 return !!hole&&frozenPond(s.ponds,hole.pond)&&!spellIce(s,x,y);
}
/** Where the swimmer finds air again: the hole of the pond he is in, if it has one. */
export function holeOfPond(x:number,y:number):{x:number;y:number}|undefined{
 const at=pondAt(x+PLAN.x0+.5,y+PLAN.y0+.5);
 const hole=at&&ICE_HOLES.find(h=>h.pond===at.index);
 return hole?{x:hole.px-PLAN.x0,y:hole.py-PLAN.y0}:undefined;
}

/** Is there ice to stand on: a frost on a full pond, or Glacies. */
export function onIce(s:Waters,x:number,y:number):boolean{
 if(s.floor!==PRECINCT)return false;
 if(spellIce(s,x,y))return true;
 if(!s.frost||holeSquare(x,y))return false;
 const at=pondAt(x+PLAN.x0+.5,y+PLAN.y0+.5);
 return !!at&&frozenPond(s.ponds,at.index);
}
/** A square with more water than one can wade: the deep of a pond, or the pool under the overhang past the Průlom. */
export const deepAt=(s:Pick<GameState,'floor'|'ponds'>&Partial<Pick<GameState,'floors'>>,x:number,y:number):boolean=>
 s.floor===PRECINCT?!wadeable(s.ponds,x+PLAN.x0,y+PLAN.y0):s.floor===LACUS?lacusDeepAt(s,x,y):s.floor===PALUS?palusDeepAt(s,x,y):s.floor===SILVA_WEST?silvaDeepAt(s,x,y):s.floor===3&&reliefAt(x,y)==='cave_pool';
/** In the deep, and not standing on the ice: whoever has dived stays in the water even where the sheet lies over it. */
export const swimming=(s:Party):boolean=>deepAt(s,s.x,s.y)&&(!!s.dive||!onIce(s,s.x,s.y))&&!onLevel(s);
export const diving=(s:Party):boolean=>!!s.dive&&swimming(s);
/** Swimming with the sheet overhead. */
export const underIce=(s:Party):boolean=>diving(s)&&onIce(s,s.x,s.y);
/** Under the sheet there is room only where the water is deep; the shallows are frozen over the swimmer's head. */
export const barredByIce=(s:Party,x:number,y:number):boolean=>diving(s)&&!deepAt(s,x,y)&&onIce(s,x,y);

/** Seconds of breath; a tougher chest holds longer. */
export const maxBreath=(s:Pick<GameState,'party'>):number=>18+3*Math.max(0,s.party.player.stats.odo);
/** What it costs to stay under until the breath runs out. It never kills. */
export const DROWN_HURT=3;

/** Swimming is slower than walking, diving slower still, and a spent swimmer crawls. */
export const SWIM_PACE=.55,DIVE_PACE=.45,SPENT_PACE=.6;
/** Real-time view: stamina that the water takes each second. */
export const SWIM_DRAIN=4,DIVE_DRAIN=6;

/** What lies on the bottom, on squares of the plan that are deep when the pond is full. A drained bed gives it up too. */
export interface Sunken {id:string;px:number;py:number;label:string;items:LootEntry[]}
export const SUNKEN:readonly Sunken[]=[
 {id:'mesec',px:-12,py:-8,label:'měšec grošů',items:[{item:'grose',amount:12}]},
 {id:'brasna',px:-19,py:-8,label:'brašnu s paklíči',items:[{item:'lockpick',amount:3}]},
 {id:'prsten',px:-30,py:-9,label:'stříbrný prsten',items:[{item:'silver_ring',amount:1}]},
];
export const sunkenAt=(s:Pick<GameState,'floor'|'sunk'>,x:number,y:number):Sunken|undefined=>
 s.floor===PRECINCT?SUNKEN.find(f=>f.px===x+PLAN.x0&&f.py===y+PLAN.y0&&!s.sunk?.includes(f.id)):undefined;
