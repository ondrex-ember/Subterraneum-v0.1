/** Fills the Journal from what happens. Everything it can work out from the state it also works
 * out for older saves, so their Journal does not start blank. */
import {ITEM_IDS,type ItemId} from './itemCatalog';
import {isSpecies,type SpeciesId} from './enemyCatalog';
import {visibleEnemyIds} from './enemyRoaming';
import {emptyJournal,type JournalState} from './journalStore';
import {placesHere} from './journalPlaces';
import type {GameState} from './types';

/** `old` with whatever of `found` it lacks; `old` itself when nothing is new. */
function add<T>(old:T[],found:Iterable<T>):T[]{
  const have=new Set(old),news:T[]=[];
  for(const item of found)if(!have.has(item)){have.add(item);news.push(item);}
  return news.length?[...old,...news]:old;
}

const isItem=(id:unknown):id is ItemId=>(ITEM_IDS as readonly unknown[]).includes(id);

function itemsHeld(state:GameState):ItemId[]{
  const worn=[state.party.player,state.party.havel].flatMap(member=>Object.values(member.gear));
  return [...Object.keys(state.bag),...Object.keys(state.monastery.chest?.items??{}),...worn].filter(isItem);
}

function creaturesMet(state:GameState):SpeciesId[]{
  const seen=state.mode==='playing'?visibleEnemyIds(state):new Set<string>();
  return state.enemies
    // A wound or a defeat says the party has met it, even if it is out of sight now.
    .filter(e=>seen.has(e.id)||e.defeated||e.hp<e.maxHp)
    .map(e=>e.look??e.sprite).filter(isSpecies);
}

function peopleKnown(state:GameState):string[]{
  const quests=state.quests;
  if(!quests)return [];
  return [...quests.offers,...quests.active].map(q=>q.actorId).concat(quests.facts.map(f=>f.actorId)).filter((id):id is string=>!!id);
}

/** The saved journal together with what the state shows right now. */
export function journalOf(state:GameState):JournalState{
  const old=state.journal??emptyJournal();
  const creatures=add(old.creatures,creaturesMet(state)),items=add(old.items,itemsHeld(state));
  const people=add(old.people,[...peopleKnown(state),...old.done.map(q=>q.actorId).filter((id):id is string=>!!id)]);
  const places=add(old.places,placesHere(state));
  return creatures===old.creatures&&items===old.items&&people===old.people&&places===old.places?old:{...old,creatures,items,people,places};
}

/** Call after every finished action. Returns the same state when nothing new was learnt. */
export function noteJournal(state:GameState):GameState{
  const journal=journalOf(state);
  if(journal===state.journal)return state;
  // Nothing to write down yet: do not add an empty journal to the state.
  if(!state.journal&&!journal.creatures.length&&!journal.items.length&&!journal.people.length&&!journal.places.length)return state;
  return {...state,journal};
}

/** Follows one quest on screen; the same one again lets go. */
export function trackQuest(state:GameState,id:string):GameState{
  const {tracked,...journal}=journalOf(state);
  return {...state,journal:tracked===id?journal:{...journal,tracked:id}};
}
