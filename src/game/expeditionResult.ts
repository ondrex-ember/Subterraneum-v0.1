import type { GameState } from './types';
import {ITEM_IDS,isGear,itemDef,type GearSlot,type ItemId} from './itemCatalog';
import {canWear,carriedItems,changeBag,refreshMember} from './inventory';
import {CAVE_PICKAXE} from './world/caveData';
import {createLinkedGarden} from './winterGarden';
/** The most antimony one expedition may hold and bring out. Not a reward authorization. */
export const ANTIMONY_LIMIT=2;
export const RESULT_SCHEMA='subterra-expedition-result/1' as const;
/** A local receipt, NEVER an authorization to add inventory or money in Scriptorium. */
export interface ExpeditionResult{
 schema:typeof RESULT_SCHEMA;
 v:1;
 items:Partial<Record<ItemId,number>>|null; // delta (a defeat loses everything found); null when a pre-world save lacks start snapshot
 grose:number|null;
 /** Earned by each of the party, also in a defeat; null unless Scriptorium counts the levels. */
 xp:number|null;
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
 for(const id of ITEM_IDS){if(state.launch&&itemDef(id).localOnly)continue;const n=state.bag[id];if(n&&Number.isSafeInteger(n)&&n>0)bag[id]=n;}
 const kept=(delta:number)=>state.outcome==='defeat'?Math.min(delta,0):delta;
 const items:Partial<Record<ItemId,number>>|null=state.startedWith?{}:null;
 if(items&&state.startedWith){const now=carriedItems(state);for(const id of ITEM_IDS){if(state.launch&&itemDef(id).localOnly)continue;let n=kept((now[id]??0)-(state.startedWith.items[id]??0));if(id==='antimony')n=Math.min(n,ANTIMONY_LIMIT);if(n)items[id]=n;}}
 return {schema:RESULT_SCHEMA,v:1,items,grose:state.startedWith?kept(state.grose-state.startedWith.grose):null,xp:state.launch?.xpAtHome?state.party.player.xp:null,injuryDays:state.injuryDays,expeditionId:state.expeditionId,seed:state.seed,generatorVersion:state.world.generatorVersion,
  outcome:state.outcome,steps:state.steps,breached:state.world.breached,
  resolvedGuardians:state.enemies.filter(e=>(e.guardsObjective==='carbunculus'||e.guardian===true)&&e.defeated).length,
  launch:state.launch??null,carried:{grose:state.grose,bag,gear:[{...state.party.player.gear},{...state.party.havel.gear}]},
  condition:{playerHp:state.party.player.hp,companionHp:state.party.havel.hp,injuryDays:state.injuryDays},trust:'unverified-local'};
}
/** A body as Scriptorium raised it: health and own AC without gear, level, XP missing to its next step. */
export interface LinkedBody{hp:number; ac:number; level:1|2|3; next:number; sil?:number; obr?:number;}
export interface LinkedLaunch{
 ticketId:string; companionId:string; metallurgiaRara:boolean;
 tools:Partial<Record<'iron_pickaxe'|'stone_pickaxe'|'worn_iron_pickaxe',number>>;
 /** From the stores of Scriptorium, in place of the free torches and bread of a standalone game. */
 supplies?:{torch_resin:number; bread:number};
 /** Unique pieces brought out by earlier expeditions; they no longer lie below. */
 found?:ItemId[];
 /** Pieces from the stores of Scriptorium worn from the first step, in place of the plain ones that then stay at home. */
 gear?:ItemId[];
 /** Those of them the scribe wears; the rest is on the mercenary, or on the only one it fits. */
 scribe?:ItemId[];
 /** Levels kept by Scriptorium; without them the party grows during the expedition as in a standalone game. */
 bodies?:{player:LinkedBody; havel:LinkedBody};
 /** Stats of the scribe raised by 1 for his life in the monastery. */
 life?:LifeStat[];
}
export const LIFE_STATS=['odo','duv','vul','cha'] as const;
export type LifeStat=typeof LIFE_STATS[number];
/** Called by scriptoriumLink.ts. The ticket is not signed: Scriptorium took the supplies from its
 * stores before the start and credits the result only for a ticket it has open. */
export function applyLinkedLaunch(state:GameState,launch:LinkedLaunch):GameState{
 if(!launch.ticketId||!launch.companionId||state.steps!==0||state.mode==='gameover'||state.launch)throw new Error('Invalid expedition launch');
 const next=structuredClone(state);next.expeditionId=launch.ticketId;
 next.launch={ticketId:launch.ticketId,companionId:launch.companionId,metallurgiaRara:launch.metallurgiaRara===true};
 for(const id of ['iron_pickaxe','stone_pickaxe','worn_iron_pickaxe'] as const)if((launch.tools[id]??0)>0)next.bag[id]=1;
 next.monastery.garden=createLinkedGarden();
 if(launch.supplies)for(const id of ['torch_resin','bread'] as const)changeBag(next,id,launch.supplies[id]-(next.bag[id]??0));
 const found=new Set<string>(launch.found??[]);
 for(const c of next.containers)c.items=c.items.filter(i=>!found.has(i.item));
 // Marked as taken, not removed: loading a save puts the pickaxe back on an empty place.
 const pickaxe=next.floors[2]?.tiles[CAVE_PICKAXE.y]?.[CAVE_PICKAXE.x]?.loot;
 if(pickaxe?.id===CAVE_PICKAXE.lootId&&found.has('worn_iron_pickaxe'))pickaxe.collected=true;
 if(launch.bodies){
  next.launch.xpAtHome=true;
  for(const id of ['player','havel'] as const){
   const m=next.party[id],b=launch.bodies[id];
   m.maxHp=m.hp=b.hp;m.base.ac=b.ac;m.level=b.level;m.xp=0;m.nextLevelXp=b.next;
   m.base.stats.sil=b.sil??m.base.stats.sil;m.base.stats.obr=b.obr??m.base.stats.obr;
   refreshMember(m);
  }
 }
 for(const stat of launch.life??[])next.party.player.base.stats[stat]+=1;
 refreshMember(next.party.player);
 for(const id of launch.gear??[]){
  const {player,havel}=next.party,m=launch.scribe?.includes(id)||!canWear(havel,id)?player:havel;
  if(isGear(id)&&canWear(m,id)){m.gear[itemDef(id).category as GearSlot]=id;refreshMember(m);}
 }
 next.startedWith={items:carriedItems(next),grose:next.grose};
 return next;
}
export function downloadResult(result:{expeditionId:string}):void{
 const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='subterra-expedition-'+result.expeditionId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
