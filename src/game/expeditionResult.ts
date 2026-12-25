import type { GameState } from './types';
import {ITEM_IDS,type ItemId} from './itemCatalog';
import {carriedItems} from './inventory';
export const ANTIMONY_LIMIT=4; // preserve the existing 7092834 export ceiling, not a reward authorization
export const RESULT_SCHEMA='subterra-expedition-result/1' as const;
/** A local receipt, NEVER an authorization to add inventory or money in Scriptorium. */
export interface ExpeditionResult{
 schema:typeof RESULT_SCHEMA;
 v:1;
 items:Partial<Record<ItemId,number>>|null; // delta; null when a pre-world save lacks start snapshot
 grose:number|null;
 injuryDays:number;
 expeditionId:string;
 seed:number; generatorVersion:number;
 outcome:'returned'|'victory'|'defeat'|'retreat';
 steps:number; breached:boolean; resolvedGuardians:number;
 launch:GameState['launch']|null;
 carried:{grose:number; bag:Partial<Record<ItemId,number>>; gear:GameState['party']['player']['gear'][]};
 condition:{playerHp:number; companionHp:number; injuryDays:number};
 trust:'unverified-local';
}
export function newExpeditionId():string{
 // Not part of either simulation RNG. One identity per actual expedition, not per map seed.
 return globalThis.crypto.randomUUID?.()??Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function buildExpeditionResult(state:GameState):ExpeditionResult|null{
 if(state.mode!=='gameover'||!state.outcome||!state.expeditionId)return null;
 const bag:Partial<Record<ItemId,number>>={};
 for(const id of ITEM_IDS){const n=state.bag[id];if(n&&Number.isSafeInteger(n)&&n>0)bag[id]=n;}
 const items:Partial<Record<ItemId,number>>|null=state.startedWith?{}:null;
 if(items&&state.startedWith){const now=carriedItems(state);for(const id of ITEM_IDS){let n=(now[id]??0)-(state.startedWith.items[id]??0);if(id==='antimony')n=Math.min(n,ANTIMONY_LIMIT);if(n)items[id]=n;}}
 return {schema:RESULT_SCHEMA,v:1,items,grose:state.startedWith?state.grose-state.startedWith.grose:null,injuryDays:state.injuryDays,expeditionId:state.expeditionId,seed:state.seed,generatorVersion:state.world.generatorVersion,
  outcome:state.outcome,steps:state.steps,breached:state.world.breached,
  resolvedGuardians:state.enemies.filter(e=>(e.guardsObjective==='carbunculus'||e.guardian===true)&&e.defeated).length,
  launch:state.launch??null,carried:{grose:state.grose,bag,gear:[{...state.party.player.gear},{...state.party.havel.gear}]},
  condition:{playerHp:state.party.player.hp,companionHp:state.party.havel.hp,injuryDays:state.injuryDays},trust:'unverified-local'};
}
export interface LinkedLaunch{
 ticketId:string; companionId:string; metallurgiaRara:boolean;
 tools:Partial<Record<'iron_pickaxe'|'stone_pickaxe'|'worn_iron_pickaxe',number>>;
}
/** Connector hook only. A future host must authenticate ticket and reserve supplies first.
 * No URL query or result document calls this; do not treat a client ticket as signed. */
export function applyLinkedLaunch(state:GameState,launch:LinkedLaunch):GameState{
 if(!launch.ticketId||!launch.companionId||state.steps!==0||state.mode==='gameover'||state.launch)throw new Error('Invalid expedition launch');
 const next=structuredClone(state);next.expeditionId=launch.ticketId;
 next.launch={ticketId:launch.ticketId,companionId:launch.companionId,metallurgiaRara:launch.metallurgiaRara===true};
 for(const id of ['iron_pickaxe','stone_pickaxe','worn_iron_pickaxe'] as const)if((launch.tools[id]??0)>0)next.bag[id]=1;
 next.startedWith={items:carriedItems(next),grose:next.grose};
 return next;
}
export function downloadResult(result:{expeditionId:string}):void{
 const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='subterra-expedition-'+result.expeditionId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
