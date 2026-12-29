/** Swimming and diving in the fish ponds. Water deeper than a man can wade is no wall to the party: they swim it, may
 * dive under it, and in a frost walk over it. Enemies, crates and the cat keep to the old rules, so the squares of the
 * map stay as they are (precinctData). Plain arithmetic, no drawing and no changes of the state. */
import {PONDS,pondAt,wadeable,type PondState} from './ponds';
import {PLAN,PRECINCT} from './precinctData';
import {reliefAt} from './world/caveRelief';
import {onLevel} from './world/caveLevels';
import type {GameState,LootEntry} from './types';

export type Waters=Pick<GameState,'floor'|'ponds'|'ice'|'frost'>;
type Party=Waters&Pick<GameState,'x'|'y'|'relief'>;

/** The ponds freeze only in winter and only while it freezes in Olomouc; in a thaw the water is open.
 * With no temperature to go by, a winter pond stays as it was (`was`), and frozen if nothing is known. */
export const pondsFreeze=(winter:boolean,temperatureC:number|null,was=true):boolean=>winter&&(temperatureC===null?was:temperatureC<=0);
/** A pond this close to full carries the ice; the sheet is drawn by the same rule. */
export const ICE_HOLDS=.1;
export const frozenPond=(s:PondState|undefined,index:number):boolean=>(s?.level[index]??PONDS[index].full)>=PONDS[index].full-ICE_HOLDS;

/** Is there ice to stand on: a frost on a full pond, or Glacies. */
export function onIce(s:Waters,x:number,y:number):boolean{
 if(s.floor!==PRECINCT)return false;
 if(s.ice?.floor===PRECINCT&&s.ice.cells.includes(x+','+y))return true;
 if(!s.frost)return false;
 const at=pondAt(x+PLAN.x0+.5,y+PLAN.y0+.5);
 return !!at&&frozenPond(s.ponds,at.index);
}
/** A square with more water than one can wade: the deep of a pond, or the pool under the overhang past the Průlom. */
export const deepAt=(s:Pick<GameState,'floor'|'ponds'>,x:number,y:number):boolean=>
 s.floor===PRECINCT?!wadeable(s.ponds,x+PLAN.x0,y+PLAN.y0):s.floor===3&&reliefAt(x,y)==='cave_pool';
export const swimming=(s:Party):boolean=>deepAt(s,s.x,s.y)&&!onIce(s,s.x,s.y)&&!onLevel(s);
export const diving=(s:Party&Pick<GameState,'dive'>):boolean=>!!s.dive&&swimming(s);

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
