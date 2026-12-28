/** Small work noticed on the way: walking into a new part of the deeper cave with the quest
 * mode on may turn something up. It is taken at once and paid on the spot. */
import {appendLog} from '../engine';
import type {GameState} from '../types';
import {chunkKey,chunkOf} from '../world/coords';
import {QUEST_VERSION,claim,fieldTriggerRng,newBoard} from './generateQuest';
import {FIELD} from './questTemplates';
import {analyzeChunk,pickSite,ringOf} from './questSites';
import {MAX_ACTIVE,type Quest,type QuestNode,type QuestSite} from './questTypes';

export const FIELD_CHANCE=.18;
/** New chunks that pass in silence after a find. */
export const FIELD_COOLDOWN=3;
const FIELD_RING=2;
const MOST_VISITED=256;

/** The chunk the party stands in, when it has not stood in it on this expedition. */
export function unvisitedChunk(state:GameState):{cx:number;cy:number}|null{
  if(state.activeEnemyId)return null;
  const cx=chunkOf(state.x),cy=chunkOf(state.y);
  return state.quests?.visited.includes(chunkKey(cx,cy))?null:{cx,cy};
}

function findAt(kind:number,serial:number,site:QuestSite):Quest{
  const node=(id:string,text:string,objective:QuestNode['objective'],more:Partial<QuestNode>):QuestNode=>({id,text,objective,...more});
  const words=[FIELD.trace,FIELD.brace,FIELD.cache][kind],core=(['survey','repair','retrieve'] as const)[kind];
  const first=node('look',words.text,{kind:'interact',site,objectId:'find'},{action:words.action,done:words.done,...(kind===2?{nextNodeId:'choose'}:{})});
  const nodes:Record<string,QuestNode>={look:first};
  if(kind===2)nodes.choose=node('choose',FIELD.cache.choose,{kind:'choose',site,options:[
    {id:'give',label:FIELD.cache.give,repDelta:{chapel:1},done:FIELD.cache.given},
    {id:'keep',label:FIELD.cache.keep,repDelta:{smugglers:1},grose:1,done:FIELD.cache.kept},
  ]},{});
  return {id:`f:${QUEST_VERSION}:${serial}`,core,motif:`field:${core}`,source:'field',title:words.title,intro:words.text,outro:words.outro,
    startNodeId:'look',currentNodeId:'look',nodes,tokens:[],status:'active',reward:{xp:15,grose:2,items:[]}};
}

/** Notes the chunk as walked into and perhaps turns something up there. `draft` is changed. */
export function enterChunk(draft:GameState,{cx,cy}:{cx:number;cy:number}){
  const quests=draft.quests!;
  quests.visited=[...quests.visited,chunkKey(cx,cy)].slice(-MOST_VISITED);
  if(quests.fieldCooldownChunks>0){quests.fieldCooldownChunks--;return;}
  if(ringOf(cx,cy)<FIELD_RING||quests.active.length>=MAX_ACTIVE)return;
  const random=fieldTriggerRng(draft.world.seed,cx,cy);
  if(random()>=FIELD_CHANCE)return;
  const used=newBoard(draft).used;
  for(const offer of quests.offers)claim(used,offer);
  const chunk=analyzeChunk(draft,cx,cy,used),clean=chunk.clean.filter(c=>Math.abs(c.x-draft.x)+Math.abs(c.y-draft.y)>=3);
  if(!clean.length)return;
  const spot=pickSite({...chunk,clean},random);
  const quest=findAt(Math.floor(random()*3),quests.nextSerial++,{x:spot.x,y:spot.y,layout:chunk.layout,level:0});
  quests.active.push(quest);
  quests.fieldCooldownChunks=FIELD_COOLDOWN;
  appendLog(draft,'combo',`${FIELD.found}: ${quest.title}. ${quest.intro}`,undefined,'quest');
}
