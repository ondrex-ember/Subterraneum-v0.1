/** Wood and tinder from the forest (golden, docs/TOPENI.md): any silva tile with a fallen log gives firewood to
 * an axe, any with fungi gives tinder. The map is not changed; what was taken comes back after some steps. */
import {carriedItems,changeBag,fitsInBag} from './inventory';
import {itemName,type ItemId} from './itemCatalog';
import {silvaAsset} from './silvaData';
import type {DungeonTile,GameState} from './types';

/** Logs from one fallen trunk: two trunks fill a stove for a day. */
export const LOG_YIELD=6;
export const TINDER_YIELD=1;
/** Steps until the same trunk or fungus gives again. */
export const WOOD_REGROWS=200;
/** Tools that fell and split a trunk. */
export const CHOPPING_TOOLS:readonly ItemId[]=['axe'];

export interface WoodSpot {key:string;kind:'log'|'fungi'}

const kindOf=(tile:DungeonTile|null|undefined):WoodSpot['kind']|undefined=>{
  const family=silvaAsset(tile?.silva?.asset)?.family;
  return family==='log'||family==='fungi'?family:undefined;
};
/** The trunk or fungus ahead, or the fungus underfoot. */
export function woodSpot(state:GameState,front:{x:number;y:number}):WoodSpot|undefined{
  const map=state.floors[state.floor];
  if(!map)return;
  for(const {x,y} of [front,{x:state.x,y:state.y}]){
    const kind=kindOf(map.tiles[y]?.[x]);
    if(kind)return {key:`${state.floor}:${x},${y}`,kind};
  }
}
export const woodGrown=(state:GameState,spot:WoodSpot)=>!((state.woodcut?.[spot.key]??0)>state.steps);
const canChop=(state:GameState)=>{const all=carriedItems(state);return CHOPPING_TOOLS.some(id=>(all[id]??0)>0);};
const gives=(spot:WoodSpot):{item:ItemId;amount:number}=>spot.kind==='log'?{item:'firewood',amount:LOG_YIELD}:{item:'tinder',amount:TINDER_YIELD};

export function woodLabel(state:GameState,spot:WoodSpot):string{
  if(!woodGrown(state,spot))return spot.kind==='log'?'Rozsekaný kmen':'Obrané choroše';
  if(spot.kind==='fungi')return 'Seškrábnout troud';
  return canChop(state)?'Nasekat polena':'Padlý kmen (chce sekeru)';
}
/** Why nothing can be taken now; null when it can. */
export function woodBlocker(state:GameState,spot:WoodSpot):string|null{
  if(!woodGrown(state,spot))return spot.kind==='log'?'Z tohohle kmene už dnes nic neukrojíš. Vrať se později.':'Choroše jsou obrané. Chvíli potrvá, než doschnou nové.';
  if(spot.kind==='log'&&!canChop(state))return 'Holýma rukama kmen nerozštípeš. Sekera je v Celle ve skříni na zbraně, nebo stojí u kamen.';
  if(!fitsInBag(state,[gives(spot)]))return spot.kind==='log'?`Na ${LOG_YIELD} polen nemáš v batohu místo.`:'Batoh je plný.';
  return null;
}
/** Takes the wood or tinder on this copy of the state; returns what happened, or null when it cannot be done. */
export function harvestWood(state:GameState,spot:WoodSpot):string|null{
  if(woodBlocker(state,spot))return null;
  const {item,amount}=gives(spot);
  changeBag(state,item,amount);
  const kept=Object.fromEntries(Object.entries(state.woodcut??{}).filter(([,until])=>until>state.steps));
  state.woodcut={...kept,[spot.key]:state.steps+WOOD_REGROWS};
  return `${spot.kind==='log'?'Rozsekal jsi padlý kmen':'Z chorošů máš suchý troud'}: ${itemName(item)} × ${amount}.`;
}
export function readWoodcut(v:unknown):Record<string,number>{
  if(!v||typeof v!=='object'||Array.isArray(v))return {};
  return Object.fromEntries(Object.entries(v).filter(([k,n])=>k.length<64&&Number.isSafeInteger(n)).slice(-400)) as Record<string,number>;
}
