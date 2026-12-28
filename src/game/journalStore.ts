/** The part of the Journal that is saved: what the party has come to know and what it has finished.
 * Nothing here is read by the rules of the game, and a fault here never costs the player the save. */
import {ITEM_IDS,type ItemId} from './itemCatalog';
import {isSpecies,type SpeciesId} from './enemyCatalog';
import type {FactionId} from './quests/questTypes';

export interface FinishedQuest{id:string;title:string;actorId?:string;faction?:FactionId;outro:string;
  /** Empty when the stores had run out. */
  reward:string;}
export interface JournalState{creatures:SpeciesId[];items:ItemId[];people:string[];
  /** Sites the party has stood at. */
  places:string[];
  done:FinishedQuest[];
  /** The one quest the strip on screen is to follow; all of them when absent. */
  tracked?:string;}

export const DONE_KEEP=30;
export const emptyJournal=():JournalState=>({creatures:[],items:[],people:[],places:[],done:[]});

/** Adds a finished quest, newest first. `state` is a working copy; its journal is replaced, not changed. */
export function recordFinished(state:{journal?:JournalState},entry:FinishedQuest):void{
  const journal=state.journal??emptyJournal();
  state.journal={...journal,done:[entry,...journal.done.filter(q=>q.id!==entry.id)].slice(0,DONE_KEEP)};
}

const record=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const text=(x:unknown):x is string=>typeof x==='string'&&x.length<600;
const items=new Set<string>(ITEM_IDS);
const FACTIONS=new Set(['guild','chapel','smugglers']);

function finished(x:unknown):x is FinishedQuest{
  return record(x)&&text(x.id)&&text(x.title)&&text(x.outro)&&text(x.reward)&&
    (x.actorId===undefined||text(x.actorId))&&(x.faction===undefined||FACTIONS.has(x.faction as string));
}

/** What cannot be read is left out. */
export function validJournal(raw:unknown):JournalState{
  if(!record(raw))return emptyJournal();
  const list=<T,>(v:unknown,ok:(x:unknown)=>boolean,most:number):T[]=>Array.isArray(v)?v.filter(ok).slice(0,most) as T[]:[];
  return {
    creatures:list<SpeciesId>(raw.creatures,isSpecies,64),
    items:list<ItemId>(raw.items,x=>items.has(x as string),256),
    people:list<string>(raw.people,text,64),
    places:list<string>(raw.places,text,128),
    done:list<FinishedQuest>(raw.done,finished,DONE_KEEP),
    ...(text(raw.tracked)&&{tracked:raw.tracked}),
  };
}
