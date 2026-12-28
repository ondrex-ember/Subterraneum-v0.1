/** Reads the quest part of a save. A fault here must never cost the player the save: a broken
 * quest is dropped, a broken whole starts empty. */
import {ITEM_IDS} from '../itemCatalog';
import {LAYOUT_NAMES} from '../world/worldLayout';
import {emptyQuests} from './questProgress';
import {validateQuest} from './generateQuest';
import {MAX_ACTIVE,MAX_FACTS,type Quest,type QuestObjective,type QuestState} from './questTypes';

const record=(x:unknown):x is Record<string,any>=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const int=(x:unknown):x is number=>Number.isSafeInteger(x);
const count=(x:unknown)=>int(x)&&x>=0;
const text=(x:unknown):x is string=>typeof x==='string'&&x.length<600;
const list=(x:unknown,each:(v:unknown)=>boolean,most=64)=>Array.isArray(x)&&x.length<=most&&x.every(each);
const optional=(x:unknown,ok:(v:any)=>boolean)=>x===undefined||ok(x);
const items=new Set<string>(ITEM_IDS);
const CORES=new Set(['survey','retrieve','hunt','repair','courier','track','cipher','mediate']);
const TWISTS=new Set(['collapse_escape','rival_claim','guardian_beast','cold_trail','flooded_detour','mercy_dilemma']);
const FACTIONS=new Set(['guild','chapel','smugglers']);
const STATUSES=new Set(['offered','active','ready','done','abandoned']);
const enemy=(x:unknown)=>typeof x==='string'&&/^[wafsg]:-?\d+,-?\d+:\d+$/.test(x);
const site=(x:unknown)=>record(x)&&int(x.x)&&int(x.y)&&int(x.level)&&Object.hasOwn(LAYOUT_NAMES,x.layout);
const reputation=(x:unknown)=>record(x)&&Object.entries(x).every(([k,v])=>FACTIONS.has(k)&&int(v));
const itemCount=(x:unknown)=>record(x)&&items.has(x.id)&&int(x.amount)&&x.amount>0;

function objective(o:unknown):o is QuestObjective{
  if(!record(o))return false;
  switch(o.kind){
    case 'reach':return site(o.site)&&count(o.radius);
    case 'defeat':return list(o.enemyIds,enemy,4)&&record(o.originChunk)&&int(o.originChunk.cx)&&int(o.originChunk.cy)&&int(o.need)&&o.need>0&&o.need<=o.enemyIds.length;
    case 'interact':return site(o.site)&&text(o.objectId)&&optional(o.grantsToken,text);
    case 'deliver':return site(o.site)&&int(o.amount)&&o.amount>0&&optional(o.item,v=>items.has(v))&&optional(o.token,text);
    case 'choose':return optional(o.site,site)&&Array.isArray(o.options)&&o.options.length>0&&list(o.options,c=>record(c)&&text(c.id)&&text(c.label)&&
      optional(c.nextNodeId,text)&&optional(c.fact,text)&&optional(c.repDelta,reputation)&&optional(c.costItem,itemCount)&&
      optional(c.lures,enemy)&&optional(c.grose,int)&&optional(c.done,text)&&optional(c.outro,text),4);
    default:return false;
  }
}

export function validSavedQuest(q:unknown):q is Quest{
  if(!record(q)||!text(q.id)||!CORES.has(q.core)||!optional(q.twist,v=>TWISTS.has(v))||!text(q.motif)||!['board','field'].includes(q.source)||
    !optional(q.faction,v=>FACTIONS.has(v))||!optional(q.actorId,text)||!optional(q.storyletId,text)||!STATUSES.has(q.status)||
    !text(q.title)||!text(q.intro)||!text(q.outro)||!text(q.startNodeId)||!text(q.currentNodeId)||!list(q.tokens,text,4)||
    !optional(q.facts,v=>list(v,text,4))||!optional(q.consumes,text)||!optional(q.repDelta,reputation)||!optional(q.resetRep,v=>FACTIONS.has(v))||!optional(q.rewardPenaltyPct,v=>count(v)&&v<=90)||!record(q.nodes)||Object.hasOwn(q.nodes,'__proto__'))return false;
  if(!record(q.reward)||!list(q.reward.items,i=>record(i)&&(i.item==='grose'||items.has(i.item))&&int(i.amount)&&i.amount>0&&i.amount<=4,4))return false;
  if(!Object.values(q.nodes).every((n:unknown)=>record(n)&&text(n.id)&&text(n.text)&&optional(n.nextNodeId,text)&&optional(n.action,text)&&optional(n.done,text)&&
    optional(n.stepLimit,v=>count(v)&&v>0)&&optional(n.startedAtStep,count)&&optional(n.stepsUsed,count)&&optional(n.onExpireNodeId,text)&&
    optional(n.expirePenaltyPct,v=>count(v)&&v<=90)&&objective(n.objective)))return false;
  return validateQuest(q as Quest).length===0;
}

/** null for a save without quests or with an unreadable quest part. */
export function validQuests(raw:unknown):QuestState{
  if(!record(raw)||raw.version!==1)return emptyQuests();
  const base=emptyQuests(),quests=(v:unknown,most:number)=>Array.isArray(v)?v.filter(validSavedQuest).slice(0,most):[];
  const strings=(v:unknown,most:number)=>Array.isArray(v)?v.filter(text).slice(-most):[];
  const rep=record(raw.reputation)?raw.reputation:{};
  const level=(v:unknown)=>int(v)?Math.max(-3,Math.min(3,v)):0;
  return {
    version:1,
    modeEnabled:raw.modeEnabled===true,
    nextSerial:int(raw.nextSerial)&&raw.nextSerial>0?raw.nextSerial:base.nextSerial,
    offerEpoch:count(raw.offerEpoch)?raw.offerEpoch:0,
    lastStoryletEpoch:int(raw.lastStoryletEpoch)?raw.lastStoryletEpoch:base.lastStoryletEpoch,
    fieldCooldownChunks:count(raw.fieldCooldownChunks)?raw.fieldCooldownChunks:0,
    offers:quests(raw.offers,3).filter(q=>q.status==='offered'),
    active:quests(raw.active,MAX_ACTIVE).filter(q=>q.status==='active'||q.status==='ready'),
    recentCores:strings(raw.recentCores,5).filter(c=>CORES.has(c)) as QuestState['recentCores'],
    recentMotifs:strings(raw.recentMotifs,6),
    reputation:{guild:level(rep.guild),chapel:level(rep.chapel),smugglers:level(rep.smugglers)},
    facts:Array.isArray(raw.facts)?raw.facts.filter((f:unknown)=>record(f)&&text(f.key)&&int(f.createdAtSerial)&&optional(f.actorId,text)&&optional(f.epoch,count)&&optional(f.consumed,v=>typeof v==='boolean')).slice(-MAX_FACTS):[],
    rewarded:count(raw.rewarded)?raw.rewarded:0,
    visited:strings(raw.visited,256),
  };
}
