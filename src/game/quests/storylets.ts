/** The director: fills the board and lets earlier choices come back as new work. A board
 * offers one near and plain quest, one deeper with a complication and one that ends in a
 * choice; now and then the third is the next chapter of something the party started. */
import type {GameState} from '../types';
import {buildQuest,claim,fillSlot,newBoard,questsAvailable,type Board,type BuildOptions,type Plan} from './generateQuest';
import {actorFor} from './questActors';
import {STORIES,TWISTS,renderTemplate} from './questTemplates';
import type {CoreId,FactionId,Quest,QuestChoice,QuestFact,QuestState,TwistId} from './questTypes';

/** Boards between two chapters. */
export const STORY_COOLDOWN=3;
const ATTEMPTS=4;

export type StoryletId=keyof typeof STORIES;
export interface Storylet{
  id:StoryletId;core:CoreId;twist?:TwistId;faction:FactionId;
  /** A remembered thing to grow from, or plain yes for those resting on reputation or a count. */
  when:(quests:QuestState)=>QuestFact|boolean;
  rings?:[number,number];pair?:boolean;
  /** Pays the most a quest can. */
  rich?:boolean;bonus?:number;
  facts?:string[];repDelta?:Partial<Record<FactionId,number>>;resetRep?:FactionId;
  /** Changes the steps of the plain quest into those of the story. */
  shape?:(quest:Quest)=>void;
}

/** The newest unused fact of those keys that is at least one board old and not older than `most`. */
const recall=(keys:string[],most:number)=>(q:QuestState):QuestFact|false=>[...q.facts].reverse().find(f=>{
  const age=q.offerEpoch-(f.epoch??q.offerEpoch);
  return !f.consumed&&keys.includes(f.key)&&age>=1&&age<=most;
})??false;
const knows=(q:QuestState,key:string)=>q.facts.some(f=>f.key===key);

const retell=(quest:Quest,id:string,text:string,done?:string)=>{const node=quest.nodes[id];if(!node)return;node.text=text;if(done)node.done=done;};
function choose(quest:Quest,id:string,options:QuestChoice[],action?:string){
  const node=quest.nodes[id];
  if(node?.objective.kind!=='choose')return;
  node.objective.options=options;if(action)node.action=action;
}

export const STORYLETS:readonly Storylet[]=[
  // What reputation has earned comes first.
  {id:'st_guild_trust',core:'repair',twist:'collapse_escape',faction:'guild',rings:[3,5],rich:true,facts:['arc:guild_master'],
    when:q=>q.reputation.guild>=3&&!knows(q,'arc:guild_master')},
  {id:'st_chapel_trust',core:'cipher',faction:'chapel',rich:true,facts:['arc:chapel_keeper'],
    when:q=>q.reputation.chapel>=3&&!knows(q,'arc:chapel_keeper')},
  {id:'st_smugglers_heat',core:'courier',twist:'collapse_escape',faction:'smugglers',rings:[2,3],facts:['arc:smugglers_truce'],resetRep:'smugglers',repDelta:{},
    when:q=>q.reputation.smugglers<=-2&&!knows(q,'arc:smugglers_truce'),
    // No questions, so no looking inside.
    shape:quest=>{const pick=quest.nodes.pick,peek=quest.nodes.peek;pick.nextNodeId=(peek.objective as {options:QuestChoice[]}).options[0].nextNodeId;delete quest.nodes.peek;}},
  {id:'st_broken_brace',core:'repair',twist:'guardian_beast',faction:'guild',facts:['shaft:secured'],repDelta:{guild:2},
    when:recall(['repair:skipped','collapse:expired'],4)},
  {id:'st_relic_buyer',core:'mediate',faction:'chapel',when:recall(['relic:sold'],6),
    shape:quest=>{
      const words=STORIES.st_relic_buyer;
      retell(quest,'sideA',words.sideA,words.sideADone);retell(quest,'sideB',words.sideB,words.sideBDone);retell(quest,'verdict',words.verdict);
      choose(quest,'verdict',[
        {id:'buyer',label:words.back,fact:'buyer:backed',repDelta:{smugglers:1,chapel:-1},grose:1,done:words.backDone},
        {id:'chapel',label:words.restore,fact:'chapel:restored',repDelta:{chapel:2,smugglers:-1},done:words.restoreDone},
      ]);
    }},
  {id:'st_miner_guilt',core:'track',faction:'guild',when:recall(['miner:looted'],5),
    shape:quest=>{
      const words=STORIES.st_miner_guilt;
      retell(quest,'clue1',words.clue1,words.clue1Done);retell(quest,'clue2',words.clue2,words.clue2Done);retell(quest,'find',words.find);
      choose(quest,'find',[
        {id:'clear',label:words.clear,fact:'guilt:cleared',repDelta:{guild:1},done:words.cleared},
        {id:'hide',label:words.hide,fact:'guilt:hidden',repDelta:{smugglers:1,guild:-1},grose:2,done:words.hidden},
      ],words.findAction);
    }},
  {id:'st_intercepted_mail',core:'mediate',faction:'guild',when:recall(['courier:opened'],6),
    shape:quest=>{
      const words=STORIES.st_intercepted_mail,first=quest.nodes.sideA.objective;
      if(first.kind==='interact')first.grantsToken='vein_map';
      retell(quest,'sideA',words.sideA,words.sideADone);retell(quest,'sideB',words.sideB,words.sideBDone);retell(quest,'verdict',words.verdict);
      choose(quest,'verdict',[
        {id:'guild',label:words.guild,fact:'vein:guild',repDelta:{guild:2,smugglers:-1},done:words.guildDone},
        {id:'smugglers',label:words.smugglers,fact:'vein:smugglers',repDelta:{smugglers:2,guild:-1},done:words.smugglersDone},
      ],words.verdictAction);
    }},
  {id:'st_miner_stash',core:'cipher',faction:'guild',facts:['stash:claimed'],repDelta:{guild:1},bonus:1,when:recall(['miner:saved'],6),
    shape:quest=>{quest.nodes.cache.done=STORIES.st_miner_stash.cacheDone;}},
  {id:'st_relic_gratitude',core:'cipher',faction:'chapel',facts:['cipher:solved'],repDelta:{chapel:1},when:recall(['relic:returned'],8)},
  {id:'st_pack_alpha',core:'hunt',faction:'guild',pair:true,facts:['hunt:culled'],repDelta:{guild:1},bonus:1,
    when:q=>q.facts.filter(f=>f.key==='hunt:done').length>=2&&!knows(q,'hunt:culled')},
];

/** Retells a plain quest as the storylet's chapter. */
function tell(board:Board,story:Storylet,fact:QuestFact|boolean,serial:number){
  return (plan:Plan)=>{
    const {quest,names}=plan,words=STORIES[story.id],actor=actorFor(board.state.world.seed,story.faction,serial);
    names.actor=actor.name;
    story.shape?.(quest);
    quest.storyletId=story.id;quest.motif=story.id;
    quest.faction=story.faction;quest.actorId=actor.id;
    quest.title=renderTemplate(words.title,names);
    quest.intro=renderTemplate(words.intro,names)+(story.twist?` ${TWISTS[story.twist as keyof typeof TWISTS].intro}`:'');
    quest.outro=renderTemplate(words.outro,names);
    // A choice may still change how it ends; the story's own facts replace the plain ones.
    if(story.facts)quest.facts=[...story.facts];else delete quest.facts;
    if(story.repDelta)quest.repDelta={...story.repDelta};
    if(story.resetRep)quest.resetRep=story.resetRep;
    if(typeof fact==='object')quest.consumes=fact.key;
    if(story.rich)quest.reward={xp:35,grose:6,items:[{item:'bandage',amount:1},{item:'bread',amount:1}]};
    if(story.bonus)quest.reward.grose=Math.min(6,quest.reward.grose+story.bonus);
  };
}

/** The chapter that is due and that the cave has room for, or null. */
export function storyletQuest(board:Board,serial:number):Quest|null{
  const quests=board.state.quests;
  if(!quests)return null;
  for(const story of STORYLETS){
    if(quests.active.some(q=>q.storyletId===story.id))continue;
    const fact=story.when(quests);
    if(!fact)continue;
    const options:BuildOptions={pair:story.pair,rings:story.rings,story:tell(board,story,fact,serial)};
    for(let attempt=0;attempt<ATTEMPTS;attempt++){
      const quest=buildQuest(board,serial,200+attempt,'story',story.core,story.twist,options);
      if(quest){claim(board.used,quest);return quest;}
    }
  }
  return null;
}

/** Fills the board. Takes serials from `state.quests`, so `state` must be a draft. */
export function generateOffers(state:GameState):Quest[]{
  if(!questsAvailable(state))return [];
  const board=newBoard(state),quests=state.quests!,serials=[0,1,2].map(()=>quests.nextSerial++);
  // A chapter goes first, so that the other two steer clear of its kind.
  const story=quests.offerEpoch-quests.lastStoryletEpoch>=STORY_COOLDOWN?storyletQuest(board,serials[2]):null;
  if(story)quests.lastStoryletEpoch=quests.offerEpoch;
  const taken=new Set<CoreId>(story?[story.core]:[]),offers:Quest[]=[];
  for(const [i,tier] of (['near','deep'] as const).entries()){
    const quest=fillSlot(board,serials[i],tier,taken);
    if(quest){offers.push(quest);taken.add(quest.core);}
  }
  const third=story??fillSlot(board,serials[2],'story',taken);
  if(third)offers.push(third);
  return offers;
}
