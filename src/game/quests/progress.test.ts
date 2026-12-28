import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,getContextualInteractLabel,interactDungeon,isPassable,moveParty,performCombatAction} from '../engine';
import {readExpedition,serializeExpedition} from '../saveState';
import {buildExpeditionResult} from '../expeditionResult';
import {CAVE_ENTRY} from '../world/caveData';
import {WORLD_LOOT_CAP,chunkEnemies} from '../world/populate';
import {VECTORS} from '../world/coords';
import {createWorld,getTile,patchTile,syncWorldEnemies,worldLootClaims} from '../world/worldStore';
import type {Direction,GameState} from '../types';
import {REFUGE,generateSurvey,validateQuest} from './generateQuest';
import {abandonQuest,acceptQuest,advanceQuests,atRefuge,chooseQuestOption,emptyQuests,handInQuest,questsOf,refreshOffers,rerollOffers,setQuestMode} from './questProgress';
import {validQuests} from './questSave';
import {REWARDED_QUEST_LIMIT,type Quest,type QuestSite} from './questTypes';

/** A party just through the portal, quests off. */
function cave(seed=1465):GameState{
  const s=createInitialGameState(seed,true);
  s.world={...createWorld(seed),breached:true};s.floor=3;s.x=CAVE_ENTRY.x;s.y=CAVE_ENTRY.y;s.expeditionId='test';
  // Terrain finds are tried on their own in story.test.ts.
  s.quests={...emptyQuests(),fieldCooldownChunks:1_000_000};
  syncWorldEnemies(s);return s;
}
const at=(s:GameState,p:{x:number;y:number}):GameState=>({...s,x:p.x,y:p.y});
const board=(s=cave())=>refreshOffers(setQuestMode(s,true));
/** The board holding plain surveys, so the steps of a test are known. */
function surveys(s=board()):GameState{
  const next=structuredClone(s),used=new Set<string>();
  for(const q of next.quests!.active){const at=siteOf(q);used.add(`${at.x},${at.y}`);}
  next.quests!.offers=[0,1,2].map(()=>{const made=generateSurvey(next,next.quests!.nextSerial++,used)!.quest,at=siteOf(made);used.add(`${at.x},${at.y}`);return made;});
  return next;
}
const taken=(s=board())=>{const b=surveys(s);return acceptQuest(b,questsOf(b).offers[0].id);};
const siteOf=(q:Quest)=>(q.nodes[q.startNodeId].objective as {site:QuestSite}).site;
const claims=(q:Quest)=>Object.values(q.nodes).flatMap(n=>'site' in n.objective&&n.objective.site?[`${n.objective.site.x},${n.objective.site.y}`]:[]);
const roll=()=>10;
const save=(s:GameState)=>readExpedition(serializeExpedition(s));
/** The survey done: stood at the goal, sketched, back at the refuge. */
function surveyed(state=taken()):GameState{
  const quest=questsOf(state).active[0];
  const there=advanceQuests(at(state,siteOf(quest)));
  return at(interactDungeon(there,'default',roll).state,REFUGE);
}

test('the board needs the mode, the cave and the refuge, and offers three places',()=>{
  const s=cave();
  assert.equal(refreshOffers(s),s);
  const on=setQuestMode(s,true);
  assert.ok(atRefuge(on),'the party arrives within reach of the board');
  const far=at(on,{x:8,y:7});assert.equal(refreshOffers(far),far);
  const offers=questsOf(refreshOffers(on)).offers;
  assert.equal(offers.length,3);
  assert.equal(new Set(offers.map(q=>q.core)).size,3);
  const places=offers.flatMap(q=>[...new Set(claims(q))]);
  assert.equal(new Set(places).size,places.length,'no two quests share a square');
  for(const quest of offers)assert.deepEqual(validateQuest(quest),[]);
  const old={...s,world:{...s.world,generatorVersion:1}};
  assert.equal(setQuestMode(old,true),old,'the old kind of cave has no quests');
});

test('two quests at most; giving one up costs nothing and draws a new board',()=>{
  let s=surveys();
  s=acceptQuest(s,questsOf(s).offers[0].id);s=acceptQuest(s,questsOf(s).offers[0].id);
  const third=questsOf(s).offers[0].id;
  assert.equal(acceptQuest(s,third),s);
  const grose=s.grose,dropped=abandonQuest(s,questsOf(s).active[0].id);
  assert.equal(questsOf(dropped).active.length,1);assert.equal(questsOf(dropped).offers.length,0);
  assert.equal(dropped.grose,grose);assert.equal(questsOf(dropped).offerEpoch,1);
  const redrawn=rerollOffers(refreshOffers(dropped));
  assert.notDeepEqual(questsOf(redrawn).offers,questsOf(refreshOffers(dropped)).offers);
});

test('a survey walked with real steps, sketched with the action button and handed in once',()=>{
  let s=taken();
  const quest=questsOf(s).active[0],site=siteOf(quest),grose=s.grose,xp=s.party.player.xp;
  const walk=(to:{x:number;y:number})=>{
    const key=(x:number,y:number)=>`${x},${y}`,prev=new Map([[key(s.x,s.y),'']]),queue=[[s.x,s.y]];
    for(let i=0;i<queue.length&&!prev.has(key(to.x,to.y));i++)for(const [dx,dy] of VECTORS){
      const x=queue[i][0]+dx,y=queue[i][1]+dy;
      if(!prev.has(key(x,y))&&Math.abs(x-16)<64&&Math.abs(y-16)<64&&isPassable(getTile(s,x,y)!)){prev.set(key(x,y),key(queue[i][0],queue[i][1]));queue.push([x,y]);}
    }
    const path:number[][]=[];for(let k=key(to.x,to.y);k;k=prev.get(k)!)path.unshift(k.split(',').map(Number));
    for(const [x,y] of path.slice(1)){
      const dir=VECTORS.findIndex(([dx,dy])=>dx===x-s.x&&dy===y-s.y) as Direction;
      // Real time: foes do not pull the party into turns on the way.
      s=advanceQuests(moveParty({...s,dir,party:{...s.party,player:{...s.party.player,hp:s.party.player.maxHp}}},'forward',roll,undefined,true,true).state);
      assert.deepEqual([s.x,s.y],[x,y],'the way is open');
    }
  };
  walk(site);
  assert.equal(questsOf(s).active[0].currentNodeId,'sketch');
  assert.equal(getContextualInteractLabel(s),'Zakreslit místo');
  s=interactDungeon(s,'default',roll).state;
  assert.equal(questsOf(s).active[0].status,'ready');assert.ok(s.activeInscription);
  s={...s,activeInscription:null,activeContainerId:null};
  walk(REFUGE);
  assert.match(getContextualInteractLabel(s)!,/^Odevzdat/);
  const paid=interactDungeon(s,'default',roll).state;
  assert.equal(paid.grose,grose+quest.reward.grose);assert.equal(questsOf(paid).active.length,0);
  assert.ok(paid.party.player.xp!==xp||paid.party.player.level>1);
  assert.equal(handInQuest(paid,quest.id),paid,'no second payment');
});

test('rewards go home, stop after six quests and do not touch the world loot limit',()=>{
  let s=cave();
  // Every chunk loot of the expedition already taken.
  for(let k=0;k<WORLD_LOOT_CAP;k++)patchTile(s,100+k,100,{loot:{id:`t${k}`,label:'x',items:[],collected:true}});
  assert.equal(worldLootClaims(s),WORLD_LOOT_CAP);
  s.startedWith={items:{},grose:s.grose};
  s=setQuestMode(s,true);
  const start=s.grose;let expected=start;
  for(let n=0;n<REWARDED_QUEST_LIMIT+2;n++){
    s=surveyed(taken(refreshOffers(s)));
    const quest=questsOf(s).active[0],before=s.grose;
    s=handInQuest(s,quest.id);
    assert.equal(questsOf(s).active.length,0,`quest ${n}`);
    if(n<REWARDED_QUEST_LIMIT){expected+=quest.reward.grose;assert.equal(s.grose,before+quest.reward.grose);}
    else assert.equal(s.grose,before);
    s={...s,activeInscription:null,party:{...s.party,player:{...s.party.player,hp:s.party.player.maxHp}}};
  }
  assert.equal(s.grose,expected);assert.equal(questsOf(s).rewarded,REWARDED_QUEST_LIMIT);
  assert.equal(buildExpeditionResult({...s,mode:'gameover',outcome:'returned'})!.grose,expected-start);
});

/** A quest with one step of every kind, standing on the step `from`. */
function every(from:string,state=cave()):GameState{
  const s=setQuestMode(state,true),site={x:12,y:40,layout:'mine' as const,level:0},base=taken(board(cave(77)));
  const quest:Quest={...questsOf(base).active[0],id:'q:1:99',startNodeId:'reach',currentNodeId:from,status:'active',tokens:from==='give'?['parcel']:[],
    nodes:{
      reach:{id:'reach',text:'a',objective:{kind:'reach',site,radius:2},nextNodeId:'fight'},
      fight:{id:'fight',text:'b',objective:{kind:'defeat',enemyIds:['a:0,2:40'],originChunk:{cx:0,cy:2},need:1},nextNodeId:'take'},
      take:{id:'take',text:'c',objective:{kind:'interact',site,objectId:'o',grantsToken:'parcel'},nextNodeId:'give'},
      give:{id:'give',text:'d',objective:{kind:'deliver',site,token:'parcel',amount:1},nextNodeId:'pick'},
      pick:{id:'pick',text:'e',stepLimit:30,startedAtStep:0,onExpireNodeId:'late',objective:{kind:'choose',site,options:[
        {id:'keep',label:'Nechat',fact:'relic:sold',repDelta:{smugglers:1,chapel:-1},grose:1},
        {id:'back',label:'Vrátit',fact:'relic:returned',repDelta:{chapel:1}}]}},
      late:{id:'late',text:'f',objective:{kind:'reach',site:{...site,x:REFUGE.x,y:REFUGE.y},radius:2}},
    }};
  s.quests={...emptyQuests(),modeEnabled:true,active:[quest],nextSerial:100};
  return s;
}

test('saved in every kind of step, a quest comes back as it was',()=>{
  for(const node of ['reach','fight','take','give','pick','late']){
    const s=every(node);
    assert.deepEqual(validateQuest(s.quests!.active[0]),[],node);
    assert.deepEqual(save(s).quests,s.quests,node);
  }
});

test('the steps move by walking, fighting, taking, giving and choosing',()=>{
  const site={x:12,y:40};
  let s=advanceQuests(at(every('reach'),site));
  assert.equal(s.quests!.active[0].currentNodeId,'fight');
  assert.equal(advanceQuests(s),s,'nothing more until the animal falls');
  s=advanceQuests({...s,world:{...s.world,defeated:['a:0,2:40']}});
  assert.equal(s.quests!.active[0].currentNodeId,'take');
  s={...interactDungeon(s,'default',roll).state,activeInscription:null};
  assert.deepEqual(s.quests!.active[0].tokens,['parcel']);
  s=interactDungeon(s,'default',roll).state;
  assert.equal(s.quests!.active[0].currentNodeId,'pick');
  assert.equal(s.activeInscription?.quest,'q:1:99','the decision opens at once');
  const sold=chooseQuestOption(s,'q:1:99','keep');
  assert.equal(sold.quests!.active[0].status,'ready');
  assert.deepEqual(sold.quests!.facts.map(f=>f.key),['relic:sold']);
  assert.deepEqual(sold.quests!.reputation,{guild:0,chapel:-1,smugglers:1});
  assert.equal(chooseQuestOption(sold,'q:1:99','back'),sold);
});

test('a countdown that runs out leads on with a smaller reward, and waits while the mode is off',()=>{
  let s=every('pick');s.steps=10;s.quests!.active[0].nodes.pick.startedAtStep=0;
  s=setQuestMode(s,false);s.steps=500;
  assert.equal(advanceQuests(s),s);
  s=setQuestMode(s,true);
  assert.equal(s.quests!.active[0].currentNodeId,'pick','twenty steps are still left');
  assert.equal(advanceQuests({...s,steps:s.steps+20}).quests!.active[0].currentNodeId,'pick');
  const late=advanceQuests({...s,x:40,y:40,steps:s.steps+21});
  assert.equal(late.quests!.active[0].currentNodeId,'late');
  assert.equal(late.quests!.active[0].rewardPenaltyPct,30);
});

test('a damaged quest part never costs the save; an old save has none',()=>{
  const s=taken(),raw=JSON.parse(serializeExpedition(s));
  for(const junk of [5,'x',[],null,{version:2},{version:1,active:[{id:1}],offers:'no',facts:[{}],reputation:{guild:99}}]){
    const loaded=readExpedition(JSON.stringify({...raw,quests:junk}));
    assert.equal(loaded.quests!.active.length,0);
    assert.ok(loaded.quests!.reputation.guild<=3);
  }
  const bent=structuredClone(raw);bent.quests.active[0].nodes.go.objective.site.x='8';
  bent.quests.active.push(structuredClone(raw.quests.active[0]));bent.quests.active[1].id='q:1:2';
  assert.deepEqual(readExpedition(JSON.stringify(bent)).quests!.active.map(q=>q.id),['q:1:2'],'only the broken one is dropped');
  delete raw.quests;
  assert.equal(readExpedition(JSON.stringify(raw)).quests,undefined);
  assert.deepEqual(validQuests(undefined),emptyQuests());
});
