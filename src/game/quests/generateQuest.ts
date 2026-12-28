/** Builds quests over the cave as it is. The same seed, serial and state of the world
 * always give the same quest. The board that offers them is filled in storylets.ts. */
import {CHUNK,chunkOf,hash32,rng32} from '../world/coords';
import {LANDMARKS} from '../world/caveData';
import {worldLayout,type WorldLayout} from '../world/worldLayout';
import type {DungeonEnemy,GameState,LootEntry} from '../types';
import {BEASTS,CIPHER,COURIER,HUNT,MEDIATE,PLACES,REPAIR,RETRIEVE,SURVEY,TRACK,TWISTS,directionWords,renderTemplate} from './questTemplates';
import {actorFor} from './questActors';
import {FARTHEST_RING,createSurveyor,findChunk,freeTiles,pathSteps,pickBy,pickSite,ringForLevel,ringOf,scanAffordances,type ChunkAffordance,type Scan,type Surveyor,type Wanted} from './questSites';
import type {CoreId,CzNoun,FactionId,Quest,QuestNode,QuestSite,TwistId} from './questTypes';

export const QUEST_VERSION=1;
/** "Průlom · Útočiště", where quests are offered and handed in. */
export const REFUGE:{x:number;y:number}=LANDMARKS[0];

/** A stream of its own: neither combat nor the world ever sees it. */
export const questRng=(seed:number,serial:number,attempt:number)=>rng32(hash32(seed,QUEST_VERSION,serial,attempt,0x71756573));
export const fieldTriggerRng=(seed:number,cx:number,cy:number)=>rng32(hash32(seed,QUEST_VERSION,cx,cy,0x6669656c));

/** The old kind of world has no rooms to send anyone to. */
export const questsAvailable=(state:GameState)=>state.world.generatorVersion>=2;

export type Tier='near'|'deep'|'story';

const pickOne=<T>(list:readonly T[],random:()=>number):T=>list[Math.floor(random()*list.length)];
const layoutAt=(state:GameState,x:number,y:number)=>worldLayout(state.world.seed,chunkOf(x),chunkOf(y),state.world.generatorVersion);
const at=(state:GameState,p:{x:number;y:number}):QuestSite=>({x:p.x,y:p.y,layout:layoutAt(state,p.x,p.y),level:0});
const dirTo=(p:{x:number;y:number})=>directionWords(p.x-REFUGE.x,p.y-REFUGE.y);
/** Which way a chunk lies from the refuge, as an angle. */
const heading=(cx:number,cy:number)=>Math.atan2(cy*CHUNK+CHUNK/2-REFUGE.y,cx*CHUNK+CHUNK/2-REFUGE.x);
const apart=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

/** Animals a quest may name: the ones that can be hunted or drawn away with food. */
export const beastsOf=(chunk:ChunkAffordance)=>chunk.foes.filter(e=>Object.hasOwn(BEASTS,e.sprite));
const beastName=(e:DungeonEnemy)=>BEASTS[e.sprite as keyof typeof BEASTS];

export interface Board{
  state:GameState;surveyor:Surveyor;
  /** Squares "x,y" and enemy ids other quests already use. */
  used:Set<string>;
  /** Where the quests in hand lead; the deeper offers like to go the same way. */
  cone:number[];
}

/** The quest before the reward, the complication and the numbers are added. */
export interface Plan{
  quest:Quest;
  /** The step done at the goal by hand: an animal can guard it. */
  main?:string;
  /** The step that puts something worth selling into the party's hands. */
  prize?:string;
  chunk:ChunkAffordance;
  /** Where the party stands when the work is done. */
  end:{x:number;y:number};
  names:Record<string,CzNoun|string>;
}
interface Draw{board:Board;random:()=>number;rings:[number,number];farthest:number;twist?:TwistId;id:string;serial:number;
  /** A hunt for two animals or none. */
  pair?:boolean;}

/** Where an animal that can be hunted or drawn away lives. */
const WILD:readonly WorldLayout[]=['dome','fissure','mine','labyrinth','ossuary','cistern'];

const step=(id:string,text:string,objective:QuestNode['objective'],more:Partial<QuestNode>={}):QuestNode=>({id,text,objective,...more});
const chain=(nodes:QuestNode[])=>Object.fromEntries(nodes.map((n,i)=>[n.id,i<nodes.length-1&&n.objective.kind!=='choose'?{...n,nextNodeId:nodes[i+1].id}:n]));
function draft(d:Draw,core:CoreId,faction:FactionId,names:Record<string,CzNoun|string>,texts:{title:string;intro:string;outro:string},nodes:QuestNode[],facts?:string[]):Quest{
  const actor=actorFor(d.board.state.seed,faction,d.serial),say=(t:string)=>renderTemplate(t,names);
  names.actor=actor.name;
  return {id:d.id,core,motif:core,source:'board',faction,actorId:actor.id,title:say(texts.title),intro:say(texts.intro),outro:say(texts.outro),
    startNodeId:nodes[0].id,currentNodeId:nodes[0].id,nodes:chain(nodes),tokens:[],...(facts?{facts}:{}),status:'offered',reward:{xp:15,grose:2,items:[]}};
}

/** A chunk and a free square in it; next to an animal when one is to guard the goal. */
function place(d:Draw,wanted:Omit<Wanted,'rings'>&{rings?:[number,number]}={}):{chunk:ChunkAffordance;site:QuestSite;beast?:DungeonEnemy}|null{
  const {board,random}=d,{state,used}=board,guarded=d.twist==='guardian_beast',wet=d.twist==='flooded_detour';
  const chunk=findChunk(state,board.surveyor,random,{
    rings:d.rings,farthest:d.farthest,prefer:(cx,cy)=>board.cone.some(a=>apart(a,heading(cx,cy))<=Math.PI/4)?20:0,...wanted,
    where:(cx,cy,layout)=>(!guarded||WILD.includes(layout))&&(!wet||layout==='cistern')&&(d.twist!=='collapse_escape'||ringOf(cx,cy)>=2)&&(wanted.where?.(cx,cy,layout)??true),
    fits:c=>freeTiles(c,used).length>0&&(!guarded||beastsOf(c).some(b=>!used.has(b.id)))&&(!wet||c.hasWater)&&(wanted.fits?.(c)??true),
  });
  if(!chunk)return null;
  if(guarded){
    const beast=pickOne(beastsOf(chunk).filter(b=>!used.has(b.id)),random),tile=pickBy(chunk,beast,random,used);
    return tile?{chunk,site:at(state,tile),beast}:null;
  }
  return {chunk,site:at(state,pickSite(chunk,random,used))};
}

const span=(a:{x:number;y:number},b:{x:number;y:number})=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
/** Squares between two of a quest's own goals within one chunk. */
const GAP=5;

interface Spot{chunk:ChunkAffordance;site:QuestSite;}
/** Squares leading up to a goal, the first of them first: in the chunks next door and no
 * farther out, or else in the goal's own, never on top of each other. */
function leadUp(board:Board,random:()=>number,goal:Spot,count:number,within:boolean):Spot[]|null{
  const {state,used}=board,taken=new Set(used),spots:Spot[]=[goal];
  taken.add(`${goal.site.x},${goal.site.y}`);
  for(let i=0;i<count;i++){
    const {chunk}=spots[0],free=(c:ChunkAffordance)=>freeTiles(c,taken).filter(t=>spots.every(s=>span(t,s.site)>=GAP));
    const next=(within?null:findChunk(state,board.surveyor,random,{
      rings:[1,Math.max(1,chunk.ring)],farthest:Math.max(1,chunk.ring),
      where:(cx,cy)=>Math.max(Math.abs(cx-chunk.cx),Math.abs(cy-chunk.cy))===1,fits:c=>free(c).length>0,
    }))??(free(chunk).length?chunk:null);
    if(!next)return null;
    const site=at(state,pickSite({...next,clean:free(next)},random));
    taken.add(`${site.x},${site.y}`);spots.unshift({chunk:next,site});
  }
  return spots.slice(0,count);
}

const ownerOf=(layout:WorldLayout):FactionId=>layout==='camp'||layout==='fissure'?'smugglers':layout==='chapel'||layout==='ossuary'||layout==='cistern'?'chapel':'guild';

type Builder=(d:Draw)=>(Plan&{beast?:DungeonEnemy})|null;
const BUILD:Record<CoreId,Builder>={
  survey(d){
    const found=place(d);if(!found)return null;
    const {chunk,site,beast}=found,names={site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
    const quest=draft(d,'survey',ownerOf(chunk.layout),names,{title:SURVEY.title,intro:pickOne(SURVEY.intros,d.random),outro:pickOne(SURVEY.outros,d.random)},[
      step('go',say(SURVEY.go),{kind:'reach',site,radius:2}),
      step('sketch',say(SURVEY.sketch),{kind:'interact',site,objectId:'sketch'},{action:SURVEY.action,done:SURVEY.sketched}),
    ]);
    return {quest,chunk,main:'sketch',prize:'sketch',end:site,names,beast};
  },
  retrieve(d){
    // Such rooms are rare: the two near the refuge serve when the deeper rings have none.
    const deeper=d.rings[0];
    const found=place(d,{layouts:['chapel','ossuary'],rings:[1,d.rings[1]],prefer:(cx,cy)=>ringOf(cx,cy)>=deeper?10:0});if(!found)return null;
    const {chunk,site,beast}=found,names={site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
    const quest=draft(d,'retrieve','chapel',names,{title:RETRIEVE.title,intro:pickOne(RETRIEVE.intros,d.random),outro:pickOne(RETRIEVE.outros,d.random)},[
      step('go',say(RETRIEVE.go),{kind:'reach',site,radius:2}),
      step('pick',RETRIEVE.find,{kind:'interact',site,objectId:'relic',grantsToken:'relic'},{action:RETRIEVE.action,done:RETRIEVE.found}),
      step('choose',RETRIEVE.choose,{kind:'choose',site,options:[
        {id:'return',label:RETRIEVE.give,fact:'relic:returned',repDelta:{chapel:1},done:RETRIEVE.given,outro:RETRIEVE.returned},
        {id:'sell',label:RETRIEVE.sell,fact:'relic:sold',repDelta:{smugglers:1,chapel:-1},grose:2,done:RETRIEVE.sold,outro:RETRIEVE.traded},
      ]}),
    ]);
    return {quest,chunk,main:'pick',end:site,names,beast};
  },
  hunt(d){
    const free=(c:ChunkAffordance)=>beastsOf(c).filter(b=>!d.board.used.has(b.id));
    const chunk=findChunk(d.board.state,d.board.surveyor,d.random,{
      rings:d.rings,farthest:d.farthest,layouts:WILD,fits:c=>free(c).length>=(d.pair?2:1),
      where:(cx,cy)=>d.twist!=='collapse_escape'||ringOf(cx,cy)>=2,
      prefer:(cx,cy)=>d.board.cone.some(a=>apart(a,heading(cx,cy))<=Math.PI/4)?20:0,
    });
    if(!chunk)return null;
    const prey=free(chunk).slice(0,2),pair=prey.length>1,end={x:prey[0].x,y:prey[0].y};
    const names={site:PLACES[chunk.layout],dir:dirTo(end),beast:beastName(prey[0])};
    const quest=draft(d,'hunt','guild',names,{title:pair?HUNT.titlePair:HUNT.title,intro:pickOne(pair?HUNT.introsPair:HUNT.intros,d.random),outro:pickOne(HUNT.outros,d.random)},[
      step('hunt',renderTemplate(pair?HUNT.goPair:HUNT.go,names),{kind:'defeat',enemyIds:prey.map(b=>b.id),originChunk:{cx:chunk.cx,cy:chunk.cy},need:prey.length},{done:HUNT.done}),
    ],['hunt:done']);
    return {quest,chunk,end,names};
  },
  repair(d){
    const found=place(d,{layouts:['mine','forge','labyrinth','dome','camp']});if(!found)return null;
    const {chunk,site,beast}=found,names={site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
    const material=pickOne(REPAIR.materials,d.random);
    const quest=draft(d,'repair','guild',names,{title:REPAIR.title,intro:pickOne(REPAIR.intros,d.random),outro:pickOne(REPAIR.outros,d.random)},[
      step('bring',say(material.bring),{kind:'deliver',site,item:material.item,amount:material.amount},{done:REPAIR.brought}),
      step('fix',material.fix,{kind:'interact',site,objectId:'brace'},{action:REPAIR.action,done:REPAIR.fixed}),
    ],['repair:done']);
    return {quest,chunk,main:'bring',end:site,names,beast};
  },
  courier(d){
    const first=place(d);if(!first)return null;
    const {chunk,site,beast}=first,way=heading(chunk.cx,chunk.cy);
    // Somewhere else, no nearer the refuge and more or less the same way.
    const second=findChunk(d.board.state,d.board.surveyor,d.random,{
      rings:[chunk.ring,Math.max(chunk.ring,d.rings[1])],farthest:Math.max(chunk.ring,d.farthest),
      where:(cx,cy,layout)=>(cx!==chunk.cx||cy!==chunk.cy)&&layout!==chunk.layout&&apart(way,heading(cx,cy))<=Math.PI/3,
      fits:c=>freeTiles(c,d.board.used).length>0,
    });
    if(!second)return null;
    const goal=at(d.board.state,pickSite(second,d.random,d.board.used));
    const names={from:PLACES[chunk.layout],to:PLACES[second.layout],site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
    const owner:FactionId=d.twist!=='rival_claim'&&d.random()<.6?'smugglers':'guild';
    const quest=draft(d,'courier',owner,names,{title:COURIER.title,intro:pickOne(COURIER.intros,d.random),outro:pickOne(COURIER.outros,d.random)},[
      step('pick',say(COURIER.pick),{kind:'interact',site,objectId:'parcel',grantsToken:'parcel'},{action:COURIER.pickAction,done:COURIER.picked}),
      step('peek',COURIER.peek,{kind:'choose',site,options:[
        {id:'keep',label:COURIER.keepShut,nextNodeId:'deliver'},
        {id:'open',label:COURIER.open,nextNodeId:'deliver',fact:'courier:opened',grose:-1,done:COURIER.opened},
      ]}),
      step('deliver',say(COURIER.deliver),{kind:'deliver',site:goal,token:'parcel',amount:1},{action:COURIER.deliverAction,done:COURIER.delivered}),
    ],['courier:delivered']);
    return {quest,chunk,main:'pick',prize:'pick',end:goal,names,beast};
  },
  track(d){
    // The miner waits at the far end; the signs of him start a little nearer.
    const last=place(d,{layouts:['labyrinth','fissure','mine']});if(!last)return null;
    const {chunk,site,beast}=last,clues=leadUp(d.board,d.random,{chunk,site},2,false);if(!clues)return null;
    const [first,second]=clues,names={from:PLACES[first.chunk.layout],site:PLACES[chunk.layout],dir:dirTo(first.site)},say=(t:string)=>renderTemplate(t,names);
    const quest=draft(d,'track','guild',names,{title:TRACK.title,intro:pickOne(TRACK.intros,d.random),outro:pickOne(TRACK.outros,d.random)},[
      step('clue1',say(TRACK.clue1),{kind:'interact',site:first.site,objectId:'clue'},{action:TRACK.clue1Action,done:TRACK.clue1Done}),
      step('clue2',TRACK.clue2,{kind:'interact',site:second.site,objectId:'tag',grantsToken:'miner_tag'},{action:TRACK.clue2Action,done:TRACK.clue2Done}),
      step('find',TRACK.find,{kind:'choose',site,options:[
        {id:'lead',label:TRACK.lead,fact:'miner:saved',repDelta:{guild:1},done:TRACK.led,outro:TRACK.saved},
        {id:'loot',label:TRACK.loot,fact:'miner:looted',repDelta:{guild:-1,smugglers:1},grose:2,done:TRACK.looted,outro:TRACK.left},
      ]},{action:TRACK.findAction}),
    ]);
    return {quest,chunk,main:'find',end:site,names,beast};
  },
  cipher(d){
    const deeper=d.rings[0];
    const found=place(d,{layouts:['chapel','cistern','ossuary'],rings:[1,d.rings[1]],prefer:(cx,cy)=>ringOf(cx,cy)>=deeper?10:0});if(!found)return null;
    const {chunk,site,beast}=found,signs=leadUp(d.board,d.random,{chunk,site},2,true);if(!signs)return null;
    // The place found is the second sign; the cache lies beyond it.
    const [first,cache]=signs,names={site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
    const quest=draft(d,'cipher','chapel',names,{title:CIPHER.title,intro:pickOne(CIPHER.intros,d.random),outro:pickOne(CIPHER.outros,d.random)},[
      step('signA',say(CIPHER.signA),{kind:'interact',site:first.site,objectId:'sign',grantsToken:'cipher_half'},{action:CIPHER.signAAction,done:CIPHER.signADone}),
      step('signB',CIPHER.signB,{kind:'interact',site,objectId:'sign'},{action:CIPHER.signBAction,done:CIPHER.signBDone}),
      step('cache',CIPHER.cache,{kind:'interact',site:cache.site,objectId:'cache'},{action:CIPHER.cacheAction,done:CIPHER.cacheDone}),
    ]);
    return {quest,chunk,main:'signB',end:cache.site,names,beast};
  },
  mediate(d){
    const deeper=d.rings[0];
    const found=place(d,{layouts:['camp','forge'],rings:[1,Math.max(2,d.rings[1])],prefer:(cx,cy)=>ringOf(cx,cy)>=deeper?10:0});if(!found)return null;
    const {chunk,site}=found,sides=leadUp(d.board,d.random,{chunk,site},1,true);if(!sides)return null;
    const [first]=sides,names={site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
    const quest=draft(d,'mediate','guild',names,{title:MEDIATE.title,intro:pickOne(MEDIATE.intros,d.random),outro:pickOne(MEDIATE.outros,d.random)},[
      step('sideA',MEDIATE.sideA,{kind:'interact',site:first.site,objectId:'side'},{action:MEDIATE.sideAAction,done:MEDIATE.sideADone}),
      step('sideB',MEDIATE.sideB,{kind:'interact',site,objectId:'side'},{action:MEDIATE.sideAAction,done:MEDIATE.sideBDone}),
      step('verdict',MEDIATE.verdict,{kind:'choose',site,options:[
        {id:'guild',label:MEDIATE.guild,repDelta:{guild:1,smugglers:-1},done:MEDIATE.guildDone},
        {id:'smugglers',label:MEDIATE.smugglers,repDelta:{smugglers:1,guild:-1},done:MEDIATE.smugglersDone},
        {id:'split',label:MEDIATE.split,repDelta:{},done:MEDIATE.splitDone},
      ]},{action:MEDIATE.verdictAction}),
    ]);
    return {quest,chunk,end:site,names};
  },
};

/** Puts `first` in front of the step `before`. */
function insertBefore(quest:Quest,before:string,first:string){
  if(quest.startNodeId===before){quest.startNodeId=first;quest.currentNodeId=first;}
  for(const node of Object.values(quest.nodes))if(node.nextNodeId===before)node.nextNodeId=first;
}

/** Works the complication into the graph. False when this quest cannot carry it. */
function complicate(board:Board,random:()=>number,plan:Plan&{beast?:DungeonEnemy},twist:TwistId):boolean{
  const {quest,names}=plan,say=(t:string)=>renderTemplate(t,names);
  if(twist==='guardian_beast'){
    const {beast,main}=plan;if(!beast||!main)return false;
    const words=TWISTS.guardian_beast,named={...names,beast:beastName(beast)};
    const site=(quest.nodes[main].objective as {site:QuestSite}).site;
    insertBefore(quest,main,'beast');
    quest.nodes.beast=step('beast',renderTemplate(words.choose,named),{kind:'choose',site,options:[
      {id:'fight',label:words.fight,nextNodeId:'fight'},
      {id:'lure',label:words.lure,nextNodeId:main,costItem:{id:'bread',amount:1},lures:beast.id,done:words.lured},
    ]});
    quest.nodes.fight=step('fight',renderTemplate(words.fightText,named),{kind:'defeat',enemyIds:[beast.id],originChunk:{cx:plan.chunk.cx,cy:plan.chunk.cy},need:1},{nextNodeId:main});
  }else if(twist==='rival_claim'){
    const {prize}=plan;if(!prize||quest.faction==='smugglers')return false;
    const words=TWISTS.rival_claim,node=quest.nodes[prize],site=(node.objective as {site:QuestSite}).site;
    quest.nodes.rival=step('rival',words.choose,{kind:'choose',site,options:[
      {id:'keep',label:words.keep,...(node.nextNodeId?{nextNodeId:node.nextNodeId}:{})},
      {id:'sell',label:words.sell,fact:`${quest.core}:sold`,repDelta:{smugglers:1,[quest.faction!]:-1},grose:2,done:words.sold,outro:words.traded},
    ]});
    node.nextNodeId='rival';
  }else if(twist==='collapse_escape'){
    if(plan.chunk.ring<2)return false;
    const words=TWISTS.collapse_escape,home=at(board.state,REFUGE);
    const walk=pathSteps(board.state,plan.end,REFUGE)??pathSteps(board.state,plan.end,REFUGE,2,5);
    const far=Math.abs(plan.end.x-REFUGE.x)+Math.abs(plan.end.y-REFUGE.y);
    const limit=walk===null?Math.ceil(far*1.6)+12:Math.ceil(walk*1.3)+12;
    for(const node of Object.values(quest.nodes)){
      if(node.objective.kind==='choose')for(const option of node.objective.options){if(!option.nextNodeId)option.nextNodeId='back';}
      else if(!node.nextNodeId)node.nextNodeId='back';
    }
    quest.nodes.back=step('back',words.back,{kind:'reach',site:home,radius:2},{stepLimit:limit,onExpireNodeId:'late',expirePenaltyPct:30});
    quest.nodes.late=step('late',words.late,{kind:'reach',site:home,radius:2});
  }else if(twist==='flooded_detour'){
    if(!plan.chunk.hasWater)return false;
    if(quest.nodes.go)quest.nodes.go.text=say(TWISTS.flooded_detour.go);
  }else if(twist==='cold_trail'){
    // The trail starts next door and leads on to the place itself.
    const start=quest.startNodeId,goal=(quest.nodes[start].objective as {site?:QuestSite}).site;
    if(plan.chunk.ring>3||!goal)return false;
    const trail=leadUp(board,random,{chunk:plan.chunk,site:goal},1,false);
    if(!trail||trail[0].chunk===plan.chunk)return false;
    const words=TWISTS.cold_trail,ends={...names,from:PLACES[trail[0].chunk.layout],to:PLACES[plan.chunk.layout]};
    insertBefore(quest,start,'trail');
    quest.nodes.trail=step('trail',renderTemplate(words.text,ends),{kind:'interact',site:trail[0].site,objectId:'trail'},
      {action:words.action,done:renderTemplate(words.done,ends),nextNodeId:start});
  }else if(twist==='mercy_dilemma'){
    const words=TWISTS.mercy_dilemma;
    if(quest.core==='repair'){
      const fix=quest.nodes.fix,site=(fix.objective as {site:QuestSite}).site;
      fix.nextNodeId='stash';
      quest.nodes.stash=step('stash',words.stash,{kind:'choose',site,options:[
        {id:'give',label:words.give,repDelta:{guild:1},done:words.given},
        {id:'keep',label:words.keep,repDelta:{guild:-1},grose:2,done:words.kept},
      ]},{action:words.stashAction});
    }else if(quest.core==='mediate'){
      const verdict=quest.nodes.verdict.objective;
      if(verdict.kind!=='choose')return false;
      verdict.options.push({id:'bribe',label:MEDIATE.bribe,repDelta:{smugglers:1,guild:-1},grose:2,done:MEDIATE.bribeDone});
    }else if(quest.core==='track'){
      const find=quest.nodes.find.objective;
      if(find.kind!=='choose')return false;
      find.options.push({id:'tend',label:TRACK.tend,fact:'miner:saved',repDelta:{guild:2},costItem:{id:'bandage',amount:1},done:TRACK.tended,outro:TRACK.saved});
    }else return false;
  }else return false;
  quest.twist=twist;quest.motif=`${quest.core}+${twist}`;
  quest.intro=`${quest.intro} ${TWISTS[twist as keyof typeof TWISTS].intro}`;
  return true;
}

const SUPPLIES=['torch_resin','bandage','bread'] as const;
function rewardFor(tier:Tier,faction:FactionId,level:number,random:()=>number):Quest['reward']{
  const xp=tier==='near'?15:faction==='chapel'||level>=3?35:25;
  const base=tier==='near'?2+Math.floor(random()*2):tier==='deep'?4+Math.floor(random()*2):3+Math.floor(random()*3);
  const grose=Math.min(6,base+(faction==='smugglers'&&tier!=='near'?1:0));
  const first=Math.floor(random()*SUPPLIES.length),items:LootEntry[]=[{item:SUPPLIES[first],amount:1}];
  if(tier==='deep'&&faction!=='chapel'&&random()<.5)items.push({item:SUPPLIES[(first+1+Math.floor(random()*2))%SUPPLIES.length],amount:1});
  return {xp,grose,items};
}

/** The rings a tier of the board looks into, by the hero's level. */
export function ringsFor(tier:Tier,level:number):[number,number]{
  const [from,to]=ringForLevel(level);
  return tier==='near'?[1,2]:tier==='deep'?[Math.max(2,from),Math.max(2,to)]:[from,to];
}

export interface BuildOptions{
  farthest?:number;rings?:[number,number];pair?:boolean;
  /** Retells the finished quest as a chapter of a longer story. */
  story?:(plan:Plan)=>void;
}
/** One quest of the given core and complication, or null when the cave has no room for it. */
export function buildQuest(board:Board,serial:number,attempt:number,tier:Tier,core:CoreId,twist?:TwistId,options:BuildOptions={}):Quest|null{
  const {state}=board,random=questRng(state.world.seed,serial,attempt),level=state.party.player.level,rings=options.rings??ringsFor(tier,level);
  const plan=BUILD[core]({board,random,rings,farthest:options.farthest??rings[1]+2,twist,serial,pair:options.pair,id:`q:${QUEST_VERSION}:${serial}`});
  if(!plan||twist&&!complicate(board,random,plan,twist))return null;
  plan.quest.reward=rewardFor(tier,plan.quest.faction!,level,random);
  options.story?.(plan);
  return validateQuest(plan.quest).length?null:plan.quest;
}

/** Squares and animals a quest has a hold on. */
export function claim(used:Set<string>,quest:Quest){
  for(const node of Object.values(quest.nodes)){
    const o=node.objective;
    if('site' in o&&o.site)used.add(`${o.site.x},${o.site.y}`);
    if(o.kind==='defeat')for(const id of o.enemyIds)used.add(id);
  }
}

export function newBoard(state:GameState):Board{
  const used=new Set<string>(),cone:number[]=[];
  for(const quest of state.quests?.active??[]){
    claim(used,quest);
    const site=Object.values(quest.nodes).map(n=>'site' in n.objective?n.objective.site:undefined).find(s=>s&&ringOf(chunkOf(s.x),chunkOf(s.y))>0);
    if(site)cone.push(Math.atan2(site.y-REFUGE.y,site.x-REFUGE.x));
  }
  return {state,surveyor:createSurveyor(state),used,cone};
}

const TIERS:Record<Tier,{cores:readonly CoreId[];twists:(core:CoreId)=>(TwistId|undefined)[]}>={
  near:{cores:['survey','hunt','repair','courier'],twists:()=>[undefined]},
  deep:{cores:['survey','retrieve','hunt','repair','courier','track','cipher'],twists:core=>
    core==='hunt'||core==='cipher'?['collapse_escape']:core==='retrieve'?['collapse_escape','guardian_beast','cold_trail']:
    core==='repair'?['collapse_escape','guardian_beast','flooded_detour','mercy_dilemma']:core==='track'?['collapse_escape','guardian_beast','mercy_dilemma']:
    core==='courier'?['collapse_escape','guardian_beast','rival_claim','flooded_detour']:['collapse_escape','guardian_beast','rival_claim','flooded_detour','cold_trail']},
  // Every quest of this slot ends in a decision.
  story:{cores:['retrieve','track','mediate','survey','courier','repair'],twists:core=>
    core==='retrieve'?[undefined,'cold_trail']:core==='track'||core==='mediate'?[undefined,'mercy_dilemma']:core==='repair'?['mercy_dilemma']:['rival_claim']},
};
const ATTEMPTS=8;

/** Fills one slot: the kinds not seen lately come first, and a plain survey if all else fails. */
export function fillSlot(board:Board,serial:number,tier:Tier,taken:ReadonlySet<CoreId>=new Set()):Quest|null{
  const quests=board.state.quests,recent=quests?.recentCores??[],motifs=quests?.recentMotifs??[];
  const random=questRng(board.state.world.seed,serial,99);
  const {cores,twists}=TIERS[tier];
  const ranked=cores.filter(c=>!taken.has(c)).map(core=>({core,score:random()*10+(recent.includes(core)?0:15)-(recent.slice(-2).includes(core)?100:0)}))
    .sort((a,b)=>b.score-a.score);
  let attempt=0;
  for(const {core} of ranked){
    const offered=twists(core).map(twist=>({twist,score:random()*10-(motifs.includes(twist?`${core}+${twist}`:core)?25:0)})).sort((a,b)=>b.score-a.score);
    for(const {twist} of offered){
      if(attempt>=ATTEMPTS)break;
      const quest=buildQuest(board,serial,attempt++,tier,core,twist);
      if(quest){claim(board.used,quest);return quest;}
    }
    if(attempt>=ATTEMPTS)break;
  }
  // Everything near may have been walked through; then a survey goes wherever there is still dark.
  const spare=buildQuest(board,serial,ATTEMPTS,'near','survey',undefined,{farthest:FARTHEST_RING});
  if(spare)claim(board.used,spare);
  return spare;
}

/** A survey of one place around the cave, or null when there is nowhere left to send anyone.
 * `reserved` holds "x,y" of squares other quests already use. */
export function generateSurvey(state:GameState,serial:number,reserved:ReadonlySet<string>=new Set()):{quest:Quest;scan:Scan}|null{
  if(!questsAvailable(state))return null;
  const random=questRng(state.world.seed,serial,0),scan=scanAffordances(state,random,3,reserved);
  if(!scan.chunks.length)return null;
  const chunk=scan.chunks[Math.floor(random()*scan.chunks.length)];
  const site=at(state,pickSite(chunk,random,reserved));
  const names={site:PLACES[chunk.layout],dir:dirTo(site)},say=(t:string)=>renderTemplate(t,names);
  const d:Draw={board:{state,surveyor:createSurveyor(state),used:new Set(),cone:[]},random,rings:[1,2],farthest:FARTHEST_RING,serial,id:`q:${QUEST_VERSION}:${serial}`};
  const quest=draft(d,'survey',ownerOf(chunk.layout),names,{title:SURVEY.title,intro:pickOne(SURVEY.intros,random),outro:pickOne(SURVEY.outros,random)},[
    step('go',say(SURVEY.go),{kind:'reach',site,radius:2}),
    step('sketch',say(SURVEY.sketch),{kind:'interact',site,objectId:'sketch'},{action:SURVEY.action,done:SURVEY.sketched}),
  ]);
  quest.reward=rewardFor('near',quest.faction!,state.party.player.level,random);
  return {quest,scan};
}

/** Every reference leads somewhere, every node can be reached, nothing loops and the
 * last step ends the quest. Returns what is wrong, or an empty list. */
export function validateQuest(quest:Quest):string[]{
  const wrong:string[]=[],nodes=quest.nodes,ids=Object.keys(nodes);
  // Five steps, and one more for the branch taken when a countdown runs out.
  if(ids.length<1||ids.length>6)wrong.push(`${ids.length} nodes`);
  for(const id of [quest.startNodeId,quest.currentNodeId])if(!nodes[id])wrong.push(`no node ${id}`);
  const after=(id:string)=>{
    const n=nodes[id];if(!n)return [];
    const next=n.objective.kind==='choose'?n.objective.options.map(o=>o.nextNodeId):[n.nextNodeId];
    return [...next,...(n.onExpireNodeId?[n.onExpireNodeId]:[])];
  };
  const state=new Map<string,1|2>();
  const walk=(id:string)=>{
    if(state.get(id)===1){wrong.push(`loop at ${id}`);return;}
    if(state.get(id)===2)return;
    state.set(id,1);
    for(const next of after(id))if(next!==undefined){
      if(!nodes[next])wrong.push(`${id} leads to missing ${next}`);else walk(next);
    }
    state.set(id,2);
  };
  if(nodes[quest.startNodeId])walk(quest.startNodeId);
  for(const id of ids){
    if(nodes[id].id!==id)wrong.push(`${id} is called ${nodes[id].id}`);
    if(!state.has(id))wrong.push(`${id} is never reached`);
    if(!nodes[id].text||/[{}]/.test(nodes[id].text))wrong.push(`${id} has a bad text`);
  }
  for(const t of [quest.title,quest.intro,quest.outro])if(!t||/[{}]/.test(t))wrong.push('bad text');
  const {xp,grose}=quest.reward;
  if(![15,25,35].includes(xp)||!Number.isSafeInteger(grose)||grose<1||grose>6)wrong.push('reward out of bounds');
  return wrong;
}
