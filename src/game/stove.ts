/** Rules of a wood-burning stove that is filled with logs and lit with flint and tinder (golden, docs/TOPENI.md).
 * A stove knows nothing of the room it stands in: whoever has one keeps a StoveState and passes it here.
 * The time is the house clock (advanceMonastery), so a stove burns only while time passes at home. */
import {floorOpen} from './edition';
import {bagCount,changeBag} from './inventory';
import type {GameState} from './types';

/** House seconds one log burns: as long as "Dřevo" in the Foculus hearth. */
export const LOG_SECONDS=7200;
/** A full stove burns for a day. */
export const STOVE_LOGS=12;
export const BASKET_LOGS=9;

export interface StoveState {
  lit:boolean;
  /** House seconds left in the firebox. Unlit: the logs laid in, LOG_SECONDS each. */
  heat:number;
  /** Logs waiting in the basket beside it. */
  basket:number;
}
/** 'store' bag → basket, 'add' one log into the stove, 'fill' all that goes in, 'light' flint and tinder. */
export type StoveOp='store'|'add'|'fill'|'light';

export const coldStove=():StoveState=>({lit:false,heat:0,basket:0});
export const stoveLogs=(s?:StoveState)=>s?Math.ceil(s.heat/LOG_SECONDS):0;
export const stoveLit=(s?:StoveState)=>!!s?.lit&&s.heat>0;
export const logsWord=(n:number)=>n===1?'poleno':n>=2&&n<=4?'polena':'polen';

/** Time passes: a burning stove eats its wood and goes out with the last of it. */
export function burnStove(s:StoveState,seconds:number):void{
  if(!s.lit)return;
  s.heat=Math.max(0,s.heat-Math.max(0,Math.floor(seconds)));
  if(s.heat===0)s.lit=false;
}

/** The public game has the stove before it has the way to the forest. */
const NO_WOOD=floorOpen(-2)?'Nemáš dřevo. Natěžíš ho v lese sekerou.':'Nemáš dřevo. Cesta do lesa je zatím zavřená.';
/** Why this cannot be done now; null when it can. */
export function stoveBlocker(state:Pick<GameState,'bag'>,stove:StoveState,op:StoveOp):string|null{
  const carried=bagCount(state,'firewood');
  if(op==='store')return stove.basket>=BASKET_LOGS?'Koš je plný.':carried<1?'V batohu nemáš dřevo.':null;
  if(op==='add'||op==='fill')return stoveLogs(stove)>=STOVE_LOGS?'Kamna jsou plná.':stove.basket+carried<1?NO_WOOD:null;
  if(stove.lit)return 'Kamna už hoří.';
  if(stove.heat<=0)return 'Nejdřív nalož dřevo.';
  if(bagCount(state,'flint_steel')<1)return 'Chybí křesadlo.';
  if(bagCount(state,'tinder')<1)return 'Chybí troud. Najdeš ho v lese u hub.';
  return null;
}

/** Does it on this copy of the state and its stove; returns what happened, or null when it cannot be done.
 * Wood goes into the stove from the basket first and only then from the bag. */
export function useStove(state:Pick<GameState,'bag'>,stove:StoveState,op:StoveOp):string|null{
  if(stoveBlocker(state,stove,op))return null;
  if(op==='store'){
    const n=Math.min(bagCount(state,'firewood'),BASKET_LOGS-stove.basket);
    changeBag(state,'firewood',-n);stove.basket+=n;
    return `Do koše jsi uložil ${n} ${logsWord(n)}.`;
  }
  if(op==='light'){
    changeBag(state,'tinder',-1);stove.lit=true;
    return 'Křesadlem jsi vykřesal jiskru do troudu. Kamna se rozhořela.';
  }
  const room=STOVE_LOGS-stoveLogs(stove);
  const n=Math.min(op==='add'?1:room,room,stove.basket+bagCount(state,'firewood'));
  const fromBasket=Math.min(n,stove.basket);
  stove.basket-=fromBasket;changeBag(state,'firewood',-(n-fromBasket));
  stove.heat=Math.min(STOVE_LOGS*LOG_SECONDS,stove.heat+n*LOG_SECONDS);
  return stove.lit?`Přiložil jsi ${n} ${logsWord(n)}.`:`Do kamen jsi naložil ${n} ${logsWord(n)}.`;
}

/** A saved stove, mended: nonsense becomes a cold empty stove, numbers out of range are clipped. */
export function readStove(v:unknown):StoveState{
  if(!v||typeof v!=='object'||Array.isArray(v))return coldStove();
  const s=v as Partial<StoveState>;
  const clip=(n:unknown,max:number)=>typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(0,Math.floor(n))):0;
  const heat=clip(s.heat,STOVE_LOGS*LOG_SECONDS);
  return {lit:s.lit===true&&heat>0,heat,basket:clip(s.basket,BASKET_LOGS)};
}
