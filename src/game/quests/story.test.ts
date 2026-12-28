/** The people, the chapters that grow out of earlier choices and the finds on the way. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,interactDungeon} from '../engine';
import {changeBag} from '../inventory';
import {chunkOf} from '../world/coords';
import {createWorld,syncWorldEnemies} from '../world/worldStore';
import type {GameState} from '../types';
import {REFUGE} from './generateQuest';
import {actorsOf} from './questActors';
import {FIELD_COOLDOWN} from './fieldFinds';
import {acceptQuest,advanceQuests,chooseQuestOption,currentNode,emptyQuests,handInQuest,refreshOffers,rerollOffers,abandonQuest} from './questProgress';
import {validQuests} from './questSave';
import {ringOf} from './questSites';
import {STORYLETS,STORY_COOLDOWN,type StoryletId} from './storylets';
import type {Quest,QuestState} from './questTypes';

const base=createInitialGameState();
const seedOf=(k:number)=>2113+k*877;
function cave(seed:number,quests:Partial<QuestState>={},level:1|2|3=2):GameState{
  return {...base,mode:'playing',floor:3,x:REFUGE.x,y:REFUGE.y,world:{...createWorld(seed),breached:true},
    party:{...base.party,player:{...base.party.player,level}},quests:{...emptyQuests(),modeEnabled:true,fieldCooldownChunks:1_000_000,...quests}};
}
const fact=(key:string)=>({key,createdAtSerial:1,epoch:2});
const offerOf=(s:GameState,id:StoryletId)=>s.quests!.offers.find(q=>q.storyletId===id);

/** What the party has to have done for each chapter to come. */
const DUE:Record<StoryletId,Partial<QuestState>>={
  st_relic_buyer:{facts:[fact('relic:sold')]},
  st_relic_gratitude:{facts:[fact('relic:returned')]},
  st_miner_stash:{facts:[fact('miner:saved')]},
  st_miner_guilt:{facts:[fact('miner:looted')]},
  st_broken_brace:{facts:[fact('repair:skipped')]},
  st_intercepted_mail:{facts:[fact('courier:opened')]},
  st_pack_alpha:{facts:[fact('hunt:done'),fact('hunt:done')]},
  st_guild_trust:{reputation:{guild:3,chapel:0,smugglers:0}},
  st_chapel_trust:{reputation:{guild:0,chapel:3,smugglers:0}},
  st_smugglers_heat:{reputation:{guild:0,chapel:0,smugglers:-2}},
};

function finish(start:GameState,id:string,pick=0):GameState{
  let s=acceptQuest({...start,x:REFUGE.x,y:REFUGE.y},id);
  const mine=()=>s.quests!.active.find(q=>q.id===id);
  assert.ok(mine(),'taken');
  for(let turn=0;turn<30;turn++){
    const q=mine();
    if(!q)return s;
    if(q.status==='ready'){s=handInQuest({...s,x:REFUGE.x,y:REFUGE.y,activeInscription:null},q.id);continue;}
    const o=currentNode(q).objective;
    if(o.kind==='defeat')s=advanceQuests({...s,world:{...s.world,defeated:[...s.world.defeated,...o.enemyIds]}});
    else if(o.kind==='reach')s=advanceQuests({...s,x:o.site.x,y:o.site.y});
    else{
      let here:GameState={...s,x:o.site!.x,y:o.site!.y,activeInscription:null,activeContainerId:null};
      if(o.kind==='choose'){
        const choice=o.options[Math.min(pick,o.options.length-1)];
        if(choice.costItem){here=structuredClone(here);changeBag(here,choice.costItem.id,choice.costItem.amount);}
        s=chooseQuestOption(here,q.id,choice.id);
      }else{
        if(o.kind==='deliver'&&o.item){here=structuredClone(here);changeBag(here,o.item,o.amount);}
        s=interactDungeon(here,'default',()=>10).state;
      }
    }
  }
  assert.fail(`${id} never ended`);
}

test('six people, the same for the same cave, two of each party',()=>{
  const names=new Set<string>();
  for(let k=0;k<50;k++){
    const six=actorsOf(seedOf(k));
    assert.deepEqual(six,actorsOf(seedOf(k)));
    assert.equal(new Set(six.map(a=>a.name.nom)).size,6);
    assert.deepEqual(six.map(a=>a.faction),['guild','guild','chapel','chapel','smugglers','smugglers']);
    for(const a of six)names.add(a.name.nom);
  }
  assert.equal(names.size,12);
});

test('every chapter comes when it is due, can be played to the end and is told once',()=>{
  assert.deepEqual(STORYLETS.map(s=>s.id).sort(),Object.keys(DUE).sort());
  const built:Record<string,number>={};
  for(const story of STORYLETS){
    for(let k=0;k<24;k++){
      const start=cave(seedOf(k),{offerEpoch:3,...structuredClone(DUE[story.id])});syncWorldEnemies(start);
      const board=refreshOffers(start),quest=offerOf(board,story.id);
      if(!quest)continue;
      built[story.id]=(built[story.id]??0)+1;
      assert.equal(board.quests!.offers.length,3);
      assert.equal(board.quests!.offers.indexOf(quest),2,'the chapter is the third offer');
      assert.equal(new Set(board.quests!.offers.map(q=>q.core)).size,3,story.id);
      assert.equal(board.quests!.lastStoryletEpoch,3);
      assert.ok(!/[{}]/.test(quest.intro+quest.title+quest.outro));
      // It survives a save exactly.
      assert.deepEqual(validQuests(structuredClone(board.quests)).offers,board.quests!.offers,story.id);
      for(const pick of [0,1]){
        const done=finish(structuredClone(board),quest.id,pick),quests=done.quests!;
        assert.equal(quests.rewarded,1,`${story.id} ${pick}`);
        for(const key of quest.facts??[])assert.ok(quests.facts.some(f=>f.key===key),`${story.id} leaves ${key}`);
        if(quest.consumes)assert.ok(quests.facts.find(f=>f.key===quest.consumes)!.consumed);
        // Three boards later the same chapter does not come back.
        const later=refreshOffers({...done,x:REFUGE.x,y:REFUGE.y,quests:{...quests,offers:[],offerEpoch:quests.offerEpoch+STORY_COOLDOWN}});
        assert.equal(offerOf(later,story.id),undefined,`${story.id} ${pick} twice`);
      }
    }
    assert.ok((built[story.id]??0)>=12,`${story.id} found room in ${built[story.id]??0} of 24 caves`);
  }
});

test('chapters keep three boards apart, age out and leave reputation where the table says',()=>{
  const start=cave(seedOf(1),{offerEpoch:3,facts:[fact('relic:returned'),fact('miner:saved')]});
  let s=refreshOffers(start);
  assert.ok(offerOf(s,'st_miner_stash'));
  s=rerollOffers(s);
  assert.equal(s.quests!.offers.filter(q=>q.storyletId).length,0,'one board later: nothing new');
  s=rerollOffers(rerollOffers(s));
  assert.ok(offerOf(s,'st_miner_stash'),'still waiting, it was never taken');
  const old=refreshOffers(cave(seedOf(1),{offerEpoch:20,facts:[fact('relic:sold')]}));
  assert.equal(offerOf(old,'st_relic_buyer'),undefined,'forgotten');

  const buyer=refreshOffers(cave(seedOf(2),{offerEpoch:3,facts:[fact('relic:sold')]}));
  const restored=finish(buyer,offerOf(buyer,'st_relic_buyer')!.id,1);
  assert.deepEqual(restored.quests!.reputation,{guild:0,chapel:2,smugglers:-1});
  assert.ok(restored.quests!.facts.some(f=>f.key==='chapel:restored'));
  const heat=refreshOffers(cave(seedOf(4),{offerEpoch:3,reputation:{guild:0,chapel:0,smugglers:-3}}));
  assert.equal(finish(heat,offerOf(heat,'st_smugglers_heat')!.id).quests!.reputation.smugglers,0);
});

test('a choice made in one quest brings the next chapter a board later',()=>{
  let s=refreshOffers(cave(seedOf(5),{},1));
  for(let turn=0;turn<12&&s.quests!.offers[2].core!=='retrieve';turn++)s=rerollOffers(s);
  const relic=s.quests!.offers[2];
  assert.equal(relic.core,'retrieve');
  syncWorldEnemies(s);
  s=finish(s,relic.id,relic.nodes.beast?1:0);
  assert.ok(s.quests!.facts.some(f=>f.key==='relic:returned'||f.key==='relic:sold'));
  s=refreshOffers({...s,x:REFUGE.x,y:REFUGE.y});
  assert.ok(s.quests!.offers.some(q=>q.storyletId),'the story goes on');
});

/** Walks into chunk after chunk until something turns up. */
function wander(start:GameState,most=60){
  let s=start;
  for(let i=0;i<most;i++){
    s=advanceQuests({...s,x:16*(-2-i%3)+8,y:16*(i-20)+8});
    const find=s.quests!.active.find(q=>q.source==='field');
    if(find)return {s,find,entered:i+1};
  }
  return null;
}

test('walking into new parts of the deeper cave turns up small work, with pauses in between',()=>{
  const fresh=()=>cave(seedOf(7),{fieldCooldownChunks:0});
  const off=wander({...fresh(),quests:{...fresh().quests!,modeEnabled:false}});
  assert.equal(off,null,'nothing while the mode is off');
  const near=advanceQuests({...fresh(),x:REFUGE.x,y:-12});
  assert.equal(near.quests!.active.length,0,'nothing close to the refuge');
  const found=wander(fresh())!;
  assert.ok(found,'something within sixty chunks');
  const {s,find}=found,site=(find.nodes.look.objective as {site:{x:number;y:number}}).site;
  assert.equal(chunkOf(site.x),chunkOf(s.x));assert.equal(chunkOf(site.y),chunkOf(s.y));
  assert.ok(ringOf(chunkOf(site.x),chunkOf(site.y))>=2);
  assert.equal(s.quests!.fieldCooldownChunks,FIELD_COOLDOWN);
  assert.equal(advanceQuests(s),s,'the same chunk turns up nothing twice');
  assert.deepEqual(validQuests(structuredClone(s.quests)),s.quests);
  const dropped=abandonQuest(s,find.id);
  assert.equal(dropped.quests!.offerEpoch,s.quests!.offerEpoch,'the board is left alone');
  assert.ok(!dropped.quests!.facts.length);
});

test('a find is paid where it lies, whatever it is, and leaves the board alone',()=>{
  const seen=new Set<string>();
  for(let k=0;k<120&&seen.size<3;k++){
    const found=wander(cave(seedOf(k),{fieldCooldownChunks:0}));
    if(!found||seen.has(found.find.core))continue;
    const {s,find}=found;seen.add(find.core);
    const site=(find.nodes.look.objective as {site:{x:number;y:number}}).site;
    let here=interactDungeon({...s,x:site.x,y:site.y,activeInscription:null},'default',()=>10).state;
    if(here.quests!.active.some(q=>q.id===find.id)){
      assert.equal(find.core,'retrieve');
      here=chooseQuestOption(here,find.id,'keep');
    }
    assert.ok(!here.quests!.active.some(q=>q.id===find.id),find.core);
    assert.equal(here.quests!.rewarded,1);
    assert.equal(here.grose-s.grose,find.core==='retrieve'?3:2);
    assert.equal(here.quests!.offerEpoch,s.quests!.offerEpoch);
  }
  assert.equal(seen.size,3,[...seen].join());
});
