/** Taking quests, moving through their steps and paying for them. Every function takes a
 * state and returns it unchanged or a changed copy; only `useQuestAction` writes into the
 * copy the engine is already building. */
import {recordFinished} from '../journalStore';
import {appendLog,cloneState,grantXp} from '../engine';
import {changeBag,bagCount,fitsInBag} from '../inventory';
import {itemName} from '../itemCatalog';
import type {GameState} from '../types';
import {CHUNK} from '../world/coords';
import {REFUGE,questsAvailable} from './generateQuest';
import {enterChunk,unvisitedChunk} from './fieldFinds';
import {generateOffers} from './storylets';
import {MAX_ACTIVE,MAX_FACTS,REWARDED_QUEST_LIMIT,type FactionId,type Quest,type QuestChoice,type QuestNode,type QuestSite,type QuestState,type QuestStatus} from './questTypes';
import {PROGRESS} from './questTemplates';

/** Squares around the landmark from which the board can be used. */
const REFUGE_REACH=2;
const INTERACT_REACH=1;

export const emptyQuests=():QuestState=>({version:1,modeEnabled:false,nextSerial:1,offerEpoch:0,lastStoryletEpoch:-3,fieldCooldownChunks:0,
  offers:[],active:[],recentCores:[],recentMotifs:[],reputation:{guild:0,chapel:0,smugglers:0},facts:[],rewarded:0,visited:[]});
export const questsOf=(state:GameState):QuestState=>state.quests??emptyQuests();

const span=(a:{x:number;y:number},b:{x:number;y:number})=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const manhattan=(a:{x:number;y:number},b:{x:number;y:number})=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const inCave=(state:GameState)=>state.floor===3&&questsAvailable(state);
export const atRefuge=(state:GameState)=>inCave(state)&&span(state,REFUGE)<=REFUGE_REACH;
export const currentNode=(quest:Quest):QuestNode=>quest.nodes[quest.currentNodeId];

/** The steps behind the current one and the ones straight ahead, for the Journal. */
export function questPath(quest:Quest):{done:QuestNode[];ahead:QuestNode[]}{
  const next=(node:QuestNode)=>[node.nextNodeId,node.onExpireNodeId,...(node.objective.kind==='choose'?node.objective.options.map(o=>o.nextNodeId):[])].filter((id):id is string=>!!id);
  // The way walked is the shortest way from the start to where the quest stands now.
  const from=new Map<string,string>(),queue=[quest.startNodeId],seen=new Set(queue);
  while(queue.length){
    const id=queue.shift()!;
    for(const to of quest.nodes[id]?next(quest.nodes[id]):[])if(!seen.has(to)&&quest.nodes[to]){seen.add(to);from.set(to,id);queue.push(to);}
  }
  const done:QuestNode[]=[];
  for(let id=from.get(quest.currentNodeId);id;id=from.get(id))done.unshift(quest.nodes[id]);
  const ahead:QuestNode[]=[];
  for(let id=currentNode(quest).nextNodeId;id&&quest.nodes[id]&&ahead.length<5;id=quest.nodes[id].nextNodeId)ahead.push(quest.nodes[id]);
  return {done,ahead};
}

/** A copy with its own quest state, ready to be changed. */
function draftOf(state:GameState):{next:GameState;quests:QuestState}{
  const next=cloneState(state);
  next.quests=next.quests??emptyQuests();
  return {next,quests:next.quests};
}

export function setQuestMode(state:GameState,on:boolean):GameState{
  if(!questsAvailable(state)||questsOf(state).modeEnabled===on)return state;
  const {next,quests}=draftOf(state);
  quests.modeEnabled=on;
  // A countdown does not run while the mode is off.
  for(const quest of quests.active){
    const node=currentNode(quest);
    if(!node.stepLimit)continue;
    if(!on)node.stepsUsed=next.steps-(node.startedAtStep??next.steps);
    else{node.startedAtStep=next.steps-(node.stepsUsed??0);delete node.stepsUsed;}
  }
  appendLog(next,'narrative',on?PROGRESS.modeOn:PROGRESS.modeOff,undefined,'quest');
  return on?advanceQuests(next):next;
}

/** Fills the board when the party stands at it and it is empty. */
export function refreshOffers(state:GameState):GameState{
  const quests=questsOf(state);
  if(!quests.modeEnabled||!atRefuge(state)||quests.offers.length)return state;
  const {next,quests:draft}=draftOf(state);
  draft.offers=generateOffers(next);
  return draft.offers.length?next:state;
}

/** Throws the board away and draws another one. */
export function rerollOffers(state:GameState):GameState{
  if(!questsOf(state).modeEnabled||!atRefuge(state))return state;
  const {next,quests}=draftOf(state);
  quests.offers=[];quests.offerEpoch++;
  quests.offers=generateOffers(next);
  return next;
}

export const acceptBlocker=(state:GameState):string|null=>questsOf(state).active.length>=MAX_ACTIVE?PROGRESS.tooMany:null;

export function acceptQuest(state:GameState,id:string):GameState{
  if(!questsOf(state).modeEnabled||!atRefuge(state)||acceptBlocker(state))return state;
  if(!questsOf(state).offers.some(q=>q.id===id))return state;
  const {next,quests}=draftOf(state);
  const quest=quests.offers.find(q=>q.id===id)!;
  quests.offers=quests.offers.filter(q=>q.id!==id);
  quest.status='active';enter(next,quest,quest.startNodeId);
  quests.active.push(quest);
  // A story is told once: what it grew from is used up.
  const source=quest.consumes?quests.facts.find(f=>f.key===quest.consumes&&!f.consumed):undefined;
  if(source)source.consumed=true;
  appendLog(next,'combo',`${PROGRESS.taken}: ${quest.title}.`,undefined,'quest');
  return advanceQuests(next);
}

/** Costs nothing. */
export function abandonQuest(state:GameState,id:string):GameState{
  if(!questsOf(state).active.some(q=>q.id===id))return state;
  const {next,quests}=draftOf(state);
  const quest=quests.active.find(q=>q.id===id)!;
  quests.active=quests.active.filter(q=>q.id!==id);
  if(quest.source==='board'){
    // A brace left unmended does not mend itself.
    if(quest.core==='repair')remember(quests,'repair:skipped',quest.actorId);
    turnOver(quests,quest);
  }
  appendLog(next,'narrative',`${PROGRESS.dropped}: ${quest.title}.`,undefined,'quest');
  if(next.activeInscription?.quest===id)next.activeInscription=null;
  return next;
}

/** After a quest ends the board starts over, and the director remembers what it has just offered. */
function turnOver(quests:QuestState,quest:Quest){
  quests.offers=[];quests.offerEpoch++;
  quests.recentCores=[...quests.recentCores,quest.core].slice(-5);
  quests.recentMotifs=[...quests.recentMotifs,quest.motif].slice(-6);
}

function enter(state:GameState,quest:Quest,id:string){
  quest.currentNodeId=id;
  const node=currentNode(quest);
  if(node.stepLimit){node.startedAtStep=state.steps;delete node.stepsUsed;}
}

function finishNode(state:GameState,quest:Quest,next:string|undefined){
  const node=currentNode(quest);
  if(node.done)appendLog(state,'narrative',node.done,undefined,'quest');
  if(next){enter(state,quest,next);return;}
  quest.status='ready';
  appendLog(state,'combo',quest.source==='field'?`${PROGRESS.finished}: ${quest.title}.`:`${PROGRESS.finished}: ${quest.title}. ${PROGRESS.goBack}`,undefined,'quest');
  if(quest.source==='field')pay(state,quest);
}

const addRep=(quests:QuestState,delta:Partial<Record<FactionId,number>>)=>{
  for(const [id,n] of Object.entries(delta) as [FactionId,number][])quests.reputation[id]=Math.max(-3,Math.min(3,quests.reputation[id]+n));
};
function remember(quests:QuestState,key:string,actorId?:string){
  quests.facts.push({key,...(actorId?{actorId}:{}),createdAtSerial:quests.nextSerial,epoch:quests.offerEpoch});
  while(quests.facts.length>MAX_FACTS){
    const used=quests.facts.findIndex(f=>f.consumed);
    quests.facts.splice(used<0?0:used,1);
  }
}

/** What a hand-in would give right now. */
export function payment(state:GameState,quest:Quest){
  const paid=questsOf(state).rewarded<REWARDED_QUEST_LIMIT,share=1-(quest.rewardPenaltyPct??0)/100;
  return {paid,xp:paid?Math.round(quest.reward.xp*share):0,grose:paid?Math.max(1,Math.floor(quest.reward.grose*share)):0,items:paid?quest.reward.items:[]};
}

/** Pays and closes a finished quest; `state` is a draft. */
function pay(state:GameState,quest:Quest){
  const quests=state.quests!,{paid,xp,grose,items}=payment(state,quest);
  if(paid){
    grantXp(state,xp);state.grose+=grose;
    for(const {item,amount} of items){if(item==='grose')state.grose+=amount;else changeBag(state,item,amount);}
    quests.rewarded++;
  }
  quest.status='done';
  quests.active=quests.active.filter(q=>q.id!==quest.id);
  for(const fact of quest.facts??[])remember(quests,fact,quest.actorId);
  // A client thinks better of the party for work done, unless the story or a choice on
  // the way already spoke for them.
  const chose=Object.values(quest.nodes).some(n=>n.objective.kind==='choose'&&n.objective.options.some(o=>o.repDelta));
  if(quest.repDelta)addRep(quests,quest.repDelta);
  else if(quest.faction&&!chose)addRep(quests,{[quest.faction]:1});
  if(quest.resetRep)quests.reputation[quest.resetRep]=0;
  // A terrain find leaves the board as it is.
  if(quest.source==='board')turnOver(quests,quest);
  const what=[`+${xp} XP`,`+${grose} gr.`,...items.map(i=>i.item==='grose'?`+${i.amount} gr.`:`${itemName(i.item)} ×${i.amount}`)].join(', ');
  recordFinished(state,{id:quest.id,title:quest.title,...(quest.actorId&&{actorId:quest.actorId}),...(quest.faction&&{faction:quest.faction}),outro:quest.outro,reward:paid?what:''});
  appendLog(state,'loot',paid?`${quest.outro} (${what})`:`${quest.outro} ${PROGRESS.limit}`,undefined,'quest');
}

export const readyQuests=(state:GameState)=>questsOf(state).active.filter(q=>q.status==='ready');

export function handInQuest(state:GameState,id:string):GameState{
  const quest=readyQuests(state).find(q=>q.id===id);
  if(!quest||!questsOf(state).modeEnabled||!atRefuge(state))return state;
  const {next,quests}=draftOf(state);
  if(!fitsInBag(next,payment(next,quest).items)){appendLog(next,'warning',PROGRESS.bagFull,undefined,'quest');return next;}
  pay(next,quests.active.find(q=>q.id===id)!);
  return next;
}

/** The square a step points at; null for steps without one. */
export function nodeSite(node:QuestNode):QuestSite|null{
  return 'site' in node.objective?node.objective.site??null:null;
}

const overLimit=(state:GameState,node:QuestNode)=>!!node.stepLimit&&!!node.onExpireNodeId&&state.steps-(node.startedAtStep??state.steps)>node.stepLimit;

/** Where the step stands after what has happened in the world, if it moves at all. */
function due(state:GameState,quest:Quest):(()=>void)|null{
  if(quest.status!=='active')return null;
  const node=currentNode(quest),objective=node.objective;
  if(overLimit(state,node))return ()=>{
    quest.rewardPenaltyPct=Math.max(quest.rewardPenaltyPct??0,node.expirePenaltyPct??30);
    if(quest.twist==='collapse_escape')remember(state.quests!,'collapse:expired');
    appendLog(state,'warning',PROGRESS.expired,undefined,'quest');
    enter(state,quest,node.onExpireNodeId!);
  };
  const beaten=new Set(state.world.defeated);
  if(objective.kind==='reach'&&state.floor===3&&span(state,objective.site)<=objective.radius)return ()=>finishNode(state,quest,node.nextNodeId);
  if(objective.kind==='defeat'&&objective.enemyIds.filter(id=>beaten.has(id)).length>=objective.need)return ()=>finishNode(state,quest,node.nextNodeId);
  if(objective.kind==='choose'){
    // The animal the choice is about is already gone, so there is nothing to decide.
    const lure=objective.options.find(o=>o.lures&&beaten.has(o.lures));
    if(lure)return ()=>finishNode(state,quest,lure.nextNodeId);
  }
  return null;
}

/** Call after every finished action. Returns the same state when nothing moved. */
export function advanceQuests(state:GameState):GameState{
  const quests=state.quests;
  if(!quests?.modeEnabled||state.mode!=='playing'||!questsAvailable(state))return state;
  const entered=inCave(state)?unvisitedChunk(state):null;
  if(!entered&&!quests.active.some(q=>due(state,q)))return state;
  const {next,quests:draft}=draftOf(state);
  // A step can be met already when it begins, so go on until nothing moves. A quest has at most five steps.
  for(let pass=0;pass<8;pass++){
    const moves=draft.active.map(q=>due(next,q)).filter(Boolean);
    if(!moves.length)break;
    for(const move of moves)move!();
  }
  if(entered)enterChunk(next,entered);
  return next;
}

export interface QuestActionHere{quest:Quest;node:QuestNode;label:string;}

/** The step the action button would work on where the party stands. */
export function questActionHere(state:GameState):QuestActionHere|null{
  const quests=state.quests;
  if(!quests?.modeEnabled||state.mode!=='playing'||state.activeEnemyId||!inCave(state))return null;
  for(const quest of quests.active){
    if(quest.status!=='active')continue;
    const node=currentNode(quest),o=node.objective,site=nodeSite(node);
    if(!site||manhattan(state,site)>INTERACT_REACH)continue;
    if(o.kind==='interact')return {quest,node,label:node.action??PROGRESS.act};
    if(o.kind==='choose')return {quest,node,label:node.action??PROGRESS.decide};
    if(o.kind==='deliver'){
      if(o.item){
        const name=`${itemName(o.item)} ×${o.amount}`;
        return {quest,node,label:bagCount(state,o.item)>=o.amount?`${PROGRESS.give}: ${name}`:`${PROGRESS.missing}: ${name}`};
      }
      return {quest,node,label:node.action??PROGRESS.give};
    }
  }
  if(atRefuge(state)&&quests.active.some(q=>q.status==='ready'))return (q=>({quest:q,node:currentNode(q),label:`${PROGRESS.handIn}: ${q.title}`}))(quests.active.find(q=>q.status==='ready')!);
  return null;
}

/** The action button on a quest step. `draft` is the engine's copy and is changed. Returns
 * whether something was done, or null when there is no quest business here. */
export function useQuestAction(draft:GameState):'loot'|'none'|'fail'|null{
  const here=questActionHere(draft);
  if(!here)return null;
  const quests=draft.quests!,quest=quests.active.find(q=>q.id===here.quest.id)!,node=currentNode(quest),o=node.objective;
  const show=(title:string,body:string,choice=false)=>{draft.activeInscription={title,body,...(choice?{quest:quest.id}:{})};draft.activeContainerId=null;};
  if(quest.status==='ready'){
    if(!fitsInBag(draft,payment(draft,quest).items)){appendLog(draft,'warning',PROGRESS.bagFull,undefined,'quest');return 'fail';}
    pay(draft,quest);show(quest.title,draft.logs[0].text);return 'loot';
  }
  if(o.kind==='choose'){show(quest.title,node.text,true);return 'none';}
  if(o.kind==='interact'){
    if(o.grantsToken)quest.tokens.push(o.grantsToken);
  }else if(o.kind==='deliver'){
    if(o.item){
      if(bagCount(draft,o.item)<o.amount){appendLog(draft,'warning',here.label,undefined,'quest');return 'fail';}
      changeBag(draft,o.item,-o.amount);
    }else if(o.token){
      if(!quest.tokens.includes(o.token))return 'fail';
      quest.tokens=quest.tokens.filter(t=>t!==o.token);
    }
  }else return null;
  const said=node.done;
  finishNode(draft,quest,node.nextNodeId);
  // finishNode moves the quest on, which the compiler cannot see.
  const status=quest.status as QuestStatus;
  // A decision that follows on the spot opens at once.
  const after=currentNode(quest);
  if(status==='active'&&after.objective.kind==='choose'&&after.objective.site&&manhattan(draft,after.objective.site)<=INTERACT_REACH)show(quest.title,after.text,true);
  else show(quest.title,[said,status==='active'?after.text:quest.source==='field'?quest.outro:PROGRESS.goBack].filter(Boolean).join(' '));
  return 'loot';
}

export const choiceBlocker=(state:GameState,choice:QuestChoice):string|null=>
  choice.costItem&&bagCount(state,choice.costItem.id)<choice.costItem.amount?`${PROGRESS.missing}: ${itemName(choice.costItem.id)}`:null;

export function chooseQuestOption(state:GameState,questId:string,optionId:string):GameState{
  if(!questActionHereFor(state,questId))return state;
  const {next,quests}=draftOf(state);
  const quest=quests.active.find(q=>q.id===questId)!,node=currentNode(quest);
  if(node.objective.kind!=='choose')return state;
  const choice=node.objective.options.find(o=>o.id===optionId);
  if(!choice||choiceBlocker(next,choice))return state;
  if(choice.costItem)changeBag(next,choice.costItem.id,-choice.costItem.amount);
  if(choice.fact)remember(quests,choice.fact,quest.actorId);
  if(choice.repDelta)addRep(quests,choice.repDelta);
  if(choice.grose)quest.reward.grose=Math.max(1,Math.min(6,quest.reward.grose+choice.grose));
  if(choice.lures){
    // Gone for good, but no fight was won: no experience and nothing to search.
    if(!next.world.defeated.includes(choice.lures))next.world.defeated.push(choice.lures);
    next.enemies=next.enemies.filter(e=>e.id!==choice.lures);
    if(next.world.roaming)delete next.world.roaming[choice.lures];
  }
  if(choice.done)appendLog(next,'narrative',choice.done,undefined,'quest');
  if(choice.outro)quest.outro=choice.outro;
  next.activeInscription=null;
  finishNode(next,quest,choice.nextNodeId);
  return advanceQuests(next);
}

/** Whether the choice of this quest can be made where the party stands. */
export function questActionHereFor(state:GameState,questId:string):boolean{
  const quest=questsOf(state).active.find(q=>q.id===questId);
  if(!quest||quest.status!=='active'||!questsOf(state).modeEnabled||state.mode!=='playing'||state.activeEnemyId||!inCave(state))return false;
  const node=currentNode(quest),site=nodeSite(node);
  return node.objective.kind==='choose'&&(!site||manhattan(state,site)<=INTERACT_REACH);
}

export interface QuestMark{questId:string;x:number;y:number;area:boolean;ready:boolean;}

/** Where an accepted quest points right now. A hunt has no fixed square, only the animal's whereabouts. */
export function questTarget(state:GameState,quest:Quest):QuestMark|null{
  const mark=(x:number,y:number,area=false,ready=false):QuestMark=>({questId:quest.id,x,y,area,ready});
  if(quest.status==='ready')return mark(REFUGE.x,REFUGE.y,false,true);
  if(quest.status!=='active')return null;
  const node=currentNode(quest),o=node.objective,site=nodeSite(node);
  if(site)return mark(site.x,site.y);
  if(o.kind!=='defeat')return null;
  const beaten=new Set(state.world.defeated),left=o.enemyIds.filter(id=>!beaten.has(id));
  const alive=state.enemies.find(e=>left.includes(e.id))??left.map(id=>state.world.roaming?.[id]).find(Boolean);
  return alive?mark(alive.x,alive.y,true):mark(o.originChunk.cx*CHUNK+CHUNK/2,o.originChunk.cy*CHUNK+CHUNK/2,true);
}

export function questMarks(state:GameState):QuestMark[]{
  const quests=state.quests;
  if(!quests?.modeEnabled||!inCave(state))return [];
  return quests.active.map(q=>questTarget(state,q)).filter((m):m is QuestMark=>!!m);
}

const ARROWS=['↑','↗','→','↘','↓','↙','←','↖'];
/** Which way the mark lies from where the party looks, and roughly how far in steps. */
export function bearing(state:GameState,mark:{x:number;y:number}):{arrow:string;steps:number}{
  const dx=mark.x-state.x,dy=mark.y-state.y,far=Math.abs(dx)+Math.abs(dy);
  const turn=Math.atan2(dx,-dy)/(Math.PI/4)-state.dir*2;
  return {arrow:far?ARROWS[((Math.round(turn)%8)+8)%8]:'•',steps:far<=10?far:Math.round(far/5)*5};
}
export const stepsLeft=(state:GameState,node:QuestNode):number|null=>
  node.stepLimit?Math.max(0,node.stepLimit-(state.steps-(node.startedAtStep??state.steps))):null;
