/** Data model of the cave quests, see docs/QUEST-GENERATOR-SPEC.md. A finished quest is a
 * snapshot: texts, goals and nodes are stored with it, so later template changes
 * never break a quest in progress. */
import type {LootEntry} from '../types';
import type {ItemId} from '../itemCatalog';
import type {WorldLayout} from '../world/worldLayout';

export type FactionId='guild'|'chapel'|'smugglers';
export type CoreId='survey'|'retrieve'|'hunt'|'repair'|'courier'|'track'|'cipher'|'mediate';
export type TwistId='collapse_escape'|'rival_claim'|'guardian_beast'|'cold_trail'|'flooded_detour'|'mercy_dilemma';
export type Gender='m'|'ma'|'f'|'n'|'pl';

/** A Czech name in every case the templates need. `in` and `to` carry their preposition,
 * because which one a place takes cannot be derived. */
export interface CzNoun{
  nom:string;gen:string;dat:string;acc:string;loc:string;ins:string;
  gender:Gender;
  /** "v kapli", "ve starých štolách" */
  in:string;
  /** "do kaple", "do starých štol" */
  to:string;
}

export interface QuestSite{x:number;y:number;layout:WorldLayout;/** Cave level; today the cave has only level 0. */level:number;}

export interface QuestFact{key:string;actorId?:string;createdAtSerial:number;
  /** The turn of the board it happened in; a fact ages by turns, not by quest numbers. */
  epoch?:number;consumed?:boolean;}

export interface QuestChoice{
  id:string;label:string;
  /** Left out when the choice ends the quest. */
  nextNodeId?:string;
  fact?:string;
  repDelta?:Partial<Record<FactionId,number>>;
  costItem?:{id:ItemId;amount:number};
  /** An animal lured away: counted as gone, without any reward. */
  lures?:string;
  /** Added to (or taken from) the groschen paid at hand-in. */
  grose?:number;
  /** Written into the chronicle once chosen. */
  done?:string;
  /** Replaces the closing words of the quest, when the choice changes how it ended. */
  outro?:string;
}

export type QuestObjective=
  |{kind:'reach';site:QuestSite;radius:number}
  |{kind:'defeat';enemyIds:string[];originChunk:{cx:number;cy:number};need:number}
  |{kind:'interact';site:QuestSite;objectId:string;grantsToken?:string}
  |{kind:'deliver';site:QuestSite;item?:ItemId;token?:string;amount:number}
  |{kind:'choose';site?:QuestSite;options:QuestChoice[]};

export interface QuestNode{
  id:string;
  text:string;
  objective:QuestObjective;
  /** Left out on the last step: the quest is then ready to be handed in. */
  nextNodeId?:string;
  /** On the action button, for steps the player does by hand. */
  action?:string;
  /** Written into the chronicle when the step is done. */
  done?:string;
  stepLimit?:number;
  startedAtStep?:number;
  /** Steps of the limit already used, kept while the quest mode is off. */
  stepsUsed?:number;
  onExpireNodeId?:string;
  /** Taken from the reward when the limit of this step ran out, in per cent. */
  expirePenaltyPct?:number;
}

export type QuestStatus='offered'|'active'|'ready'|'done'|'abandoned';

export interface QuestReward{xp:number;grose:number;items:LootEntry[];}

export interface Quest{
  /** "q:<QUEST_VERSION>:<serial>" */
  id:string;
  core:CoreId;
  twist?:TwistId;
  motif:string;
  storyletId?:string;
  source:'board'|'field';
  faction?:FactionId;
  actorId?:string;
  title:string;
  intro:string;
  /** Said when the quest is handed in. */
  outro:string;
  startNodeId:string;
  nodes:Record<string,QuestNode>;
  currentNodeId:string;
  /** Quest things that never enter the player's bag. */
  tokens:string[];
  /** Remembered by the world once the quest is handed in. */
  facts?:string[];
  /** The remembered thing this story grew from; used up when the quest is taken. */
  consumes?:string;
  /** What the parties think of the party once it is done; replaces the client's usual thanks. */
  repDelta?:Partial<Record<FactionId,number>>;
  /** A party that forgets its grudge. */
  resetRep?:FactionId;
  status:QuestStatus;
  reward:QuestReward;
  rewardPenaltyPct?:number;
}

export interface QuestState{
  version:1;
  modeEnabled:boolean;
  nextSerial:number;
  offerEpoch:number;
  lastStoryletEpoch:number;
  fieldCooldownChunks:number;
  offers:Quest[];
  active:Quest[];
  recentCores:CoreId[];
  recentMotifs:string[];
  reputation:Record<FactionId,number>;
  facts:QuestFact[];
  /** Quests that have paid on this expedition, see REWARDED_QUEST_LIMIT. */
  rewarded:number;
  /** Chunks already walked into, newest last; terrain finds only happen in new ones. */
  visited:string[];
}

export const MAX_ACTIVE=2;
export const MAX_FACTS=64;

/** Decided by the author on 28. 12. 2026: at most this many quests of an expedition pay groschen. */
export const REWARDED_QUEST_LIMIT=6;
