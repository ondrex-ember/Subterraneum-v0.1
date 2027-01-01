import {inSilvaWest} from './silvaOccidentalisData';
import {inPalus} from './palusData';
import {inLacus} from './lacusData';
import {THIRST_STAGES} from './survival';
import {onLevel} from './world/caveLevels';
import {SPRING_NAMES,springFacing,type SpringKind} from './world/caveSprings';
import {appendLog,cloneState} from './engine';
import {onMap} from './precinctData';
import type {Direction,GameState,Waterskin} from './types';
import {getTile} from './world/worldStore';

/** The waterskin: three sips. It is filled at the two wells above, at the one stone basin of every built floor below and,
 * in the cave, from any standing water and from the springs in its walls. Untreated water costs Calm; boiled or blessed water does not. */
export const SKIN_SIPS=3;
export const SIP_THIRST=50;
export const RAW_CALM=5;
export type WaterKind=keyof Waterskin;
export const WATER_NAMES:Readonly<Record<WaterKind,string>>={raw:'Syrová',boiled:'Převařená',holy:'Svěcená'};

export const skinOf=(s:Pick<GameState,'water'>):Waterskin=>s.water??{raw:0,boiled:0,holy:0};
export const sips=(s:Pick<GameState,'water'>):number=>{const w=skinOf(s);return w.raw+w.boiled+w.holy;};

/** Where one stands to fill at the basin, and which wall the tap is on. One to a floor. */
export const BASINS:readonly {floor:number;x:number;y:number;dir:Direction}[]=[
 {floor:1,x:3,y:1,dir:1},
 {floor:2,x:3,y:3,dir:2},
 {floor:4,x:20,y:14,dir:0},
];
export const basinAt=(floor:number,x:number,y:number)=>BASINS.find(b=>b.floor===floor&&b.x===x&&b.y===y);

const VEC=[[0,-1],[1,0],[0,1],[-1,0]] as const;
export type WaterSource='basin'|'pool'|'spring';
/** Within reach of a tap: on its square whichever way one looks, or a step away and facing it. */
function atBasin(s:GameState):boolean{
 if(basinAt(s.floor,s.x,s.y))return true;
 const [dx,dy]=VEC[s.dir];return basinAt(s.floor,s.x+dx,s.y+dy)?.dir===s.dir;
}
/** A source that is used on the spot. The wells have their own plaque instead. */
export function waterSource(s:GameState):WaterSource|null{
 if(atBasin(s))return 'basin';
 if(s.floor===3||inLacus(s)||inPalus(s)||inSilvaWest(s)){
  if(s.floor===3&&springFacing(s))return 'spring';
  const [dx,dy]=VEC[s.dir];
  if(['water','cave_pool'].includes(getTile(s,s.x+dx,s.y+dy)?.kind??'')&&!onLevel(s)||(getTile(s,s.x,s.y)?.kind==='water'||(inLacus(s)||inPalus(s)||inSilvaWest(s))&&getTile(s,s.x,s.y)?.kind==='cave_pool'))return 'pool';
 }
 return null;
}
export const fillBlocker=(s:GameState):string|null=>s.mode!=='playing'||s.activeEnemyId?'Teď nelze':sips(s)>=SKIN_SIPS?'Měch je plný':null;
const SPRING_FILLED:Readonly<Record<SpringKind,string>>={
 drip:'Podržel jsi měch pod kapkami, až se naplnil pramenitou vodou.',
 trough:'Nabral jsi do měchu pramenitou vodu ze žlábku.',
 stream:'Ponořil jsi měch do zurčícího pramínku. Voda studí do prstů.',
};
const FILLED:Readonly<Record<Exclude<WaterSource,'spring'>|'well',string>>={
 well:'Spustil jsi vědro a naplnil měch ze studny.',
 basin:'Kapku po kapce jsi naplnil měch z kamenného umyvadélka.',
 pool:'Nabral jsi do měchu vodu z jeskynní tůně. Chutná po kamení.',
};
/** Tops the skin up with untreated water; what was boiled or blessed stays. */
export function fillSkin(s:GameState,from:WaterSource|'well'):GameState{
 if(fillBlocker(s))return s;
 const next=cloneState(s),w=skinOf(next);
 next.water={...w,raw:SKIN_SIPS-w.boiled-w.holy};
 appendLog(next,'narrative',`${from==='spring'?SPRING_FILLED[springFacing(next)?.kind??'drip']:from==='pool'&&inSilvaWest(next)?'Nabral jsi do měchu vodu v západním lese.':FILLED[from]} (${SKIN_SIPS}/${SKIN_SIPS})`);
 return next;
}
export const thirstOf=(s:GameState):number=>s.survival?.thirst??0;
/** At a source everybody drinks their fill first, then the skin is topped up. */
export const sourceBlocker=(s:GameState):string|null=>s.mode!=='playing'||s.activeEnemyId||thirstOf(s)<=0?fillBlocker(s):null;
/** What the party has in front of it, for when there is nothing more to take from it. */
const sourceName=(s:GameState):string=>{const spring=springFacing(s);return spring?SPRING_NAMES[spring.kind]:'Kohoutek';};
export const sourceLabel=(s:GameState):string=>sourceBlocker(s)?`${sourceName(s)} · měch je plný`:
 thirstOf(s)<=0?`Naplnit měch (${sips(s)}/${SKIN_SIPS})`:sips(s)>=SKIN_SIPS?'Napít se':'Napít se a naplnit měch';
export function useSource(s:GameState,from:WaterSource|'well'):GameState{
 if(sourceBlocker(s))return s;
 if(thirstOf(s)<=0)return fillSkin(s,from);
 const next=cloneState(s),a=next.survival!;
 a.thirst=0;delete a.parched;
 // Still water in the rock is not to everybody's liking; the well, the pipes and the springs run clean
 if(from==='pool')next.calm=Math.max(0,next.calm-RAW_CALM);
 appendLog(next,'narrative',`Napili jste se dosyta, žízeň je pryč${from==='pool'?` (−${RAW_CALM} Klid)`:''}.`);
 return fillSkin(next,from);
}
export function drinkBlocker(s:GameState,kind:WaterKind):string|null{
 if(s.mode!=='playing'||s.activeEnemyId)return 'V boji se nepije';
 if(!skinOf(s)[kind])return 'Tahle v měchu není';
 if(thirstOf(s)<=0)return 'Družina nemá žízeň';
 return null;
}
export function drink(s:GameState,kind:WaterKind):GameState{
 if(drinkBlocker(s,kind))return s;
 const next=cloneState(s),w=skinOf(next),before=thirstOf(next);
 next.water={...w,[kind]:w[kind]-1};
 const a=next.survival!;
 a.thirst=Math.max(0,before-SIP_THIRST);if(a.thirst<THIRST_STAGES.parched)delete a.parched;
 if(kind==='raw')next.calm=Math.max(0,next.calm-RAW_CALM);
 appendLog(next,'narrative',`Napili jste se (${WATER_NAMES[kind].toLowerCase()} voda, žízeň −${Math.round(before-a.thirst)} %${kind==='raw'?`, −${RAW_CALM} Klid`:''}).`);
 return next;
}

/** Where the party comes out when it climbs up the garden well: on the grass north of the curb, the only open side. */
export const WELL_EXIT={...onMap(0,11),dir:0 as Direction};
