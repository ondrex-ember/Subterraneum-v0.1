import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createInitialGameState,interactDungeon} from './engine';
import {gendered,isFeminine} from './grammar';
import {journalOf,noteJournal,trackQuest} from './journal';
import {knownPlaces,placesHere} from './journalPlaces';
import {DONE_KEEP,emptyJournal,recordFinished,validJournal} from './journalStore';
import {applySaveFile,readSaveFile} from './saveFile';
import {loadExpeditionState,readExpedition,saveExpeditionState,serializeExpedition} from './saveState';
import {REFUGE,generateSurvey} from './quests/generateQuest';
import {acceptQuest,advanceQuests,emptyQuests,handInQuest,questPath,questsOf,refreshOffers,setQuestMode} from './quests/questProgress';
import {CAVE_ENTRY} from './world/caveData';
import {createWorld,syncWorldEnemies} from './world/worldStore';
import type {GameState} from './types';

/** A party just through the portal with one plain survey taken. */
function taken():GameState{
  let s=createInitialGameState(1465,true);
  s.world={...createWorld(1465),breached:true};s.floor=3;s.x=CAVE_ENTRY.x;s.y=CAVE_ENTRY.y;s.expeditionId='test';
  s.quests={...emptyQuests(),fieldCooldownChunks:1_000_000};syncWorldEnemies(s);
  s=refreshOffers(setQuestMode(s,true));
  const next=structuredClone(s);next.quests!.offers=[generateSurvey(next,next.quests!.nextSerial++,new Set())!.quest];
  return acceptQuest(next,next.quests!.offers[0].id);
}

test('the past tense of the chronicle follows the gender of the foe',()=>{
  for(const name of ['Velká krysa','Velká ropucha','Pavoučí matka'])assert.equal(isFeminine(name),true,name);
  for(const name of ['Velký had','Vlk z moravské nivy','Sklepní pašerák','Strážce kadidelnice','Ohnivý strážce','Mladý jeskynní pavouk'])assert.equal(isFeminine(name),false,name);
  assert.equal(gendered({name:'Velká krysa'},'zaútočil','zaútočila'),'zaútočila');
});

test('the journal learns what the party holds and meets, and only once',()=>{
  const s=createInitialGameState(1465,true);
  assert.equal(s.journal,undefined);
  const noted=noteJournal(s);
  assert.ok(noted.journal!.items.includes('bandage')&&noted.journal!.items.includes('iron_flail'),'bag and worn gear');
  assert.deepEqual(noted.journal!.creatures,['smuggler'],'Vít stands in sight of the first square');
  assert.equal(noteJournal(noted),noted,'nothing new, the same state');
  const foe=noted.enemies.find(e=>(e.look??e.sprite)!=='smuggler')!;
  const met=noteJournal({...noted,enemies:noted.enemies.map(e=>e===foe?{...e,hp:0,defeated:true}:e)});
  assert.deepEqual(met.journal!.creatures,['smuggler',foe.look??foe.sprite]);
});

test('a quest handed in stays in the journal, with its steps and its people',()=>{
  let s=taken();
  const quest=questsOf(s).active[0],site=(quest.nodes[quest.startNodeId].objective as {site:{x:number;y:number}}).site;
  assert.equal(s.logs[0].topic,'quest');
  const start=questPath(quest);
  assert.deepEqual(start.done,[]);assert.equal(start.ahead.length,1,'sketch, then hand in');
  s=advanceQuests({...s,x:site.x,y:site.y});
  assert.equal(questPath(questsOf(s).active[0]).done.length,1);
  s=interactDungeon(s,'default',()=>10).state;
  assert.equal(questsOf(s).active[0].status,'ready');
  s=handInQuest({...s,activeInscription:null,activeContainerId:null,x:REFUGE.x,y:REFUGE.y},quest.id);
  assert.equal(questsOf(s).active.length,0);
  const [done]=s.journal!.done;
  assert.equal(done.title,quest.title);assert.ok(done.reward);
  if(quest.actorId)assert.ok(journalOf(s).people.includes(quest.actorId));
});

test('finished quests keep newest first and do not pile up without end',()=>{
  const state:{journal?:ReturnType<typeof emptyJournal>}={};
  for(let i=0;i<DONE_KEEP+5;i++)recordFinished(state,{id:'q'+i,title:'t',outro:'',reward:''});
  assert.equal(state.journal!.done.length,DONE_KEEP);assert.equal(state.journal!.done[0].id,'q'+(DONE_KEEP+4));
});

test('a damaged journal loses what cannot be read and nothing else',()=>{
  assert.deepEqual(validJournal('nonsense'),emptyJournal());
  const read=validJournal({creatures:['giant_rat','dragon',7],items:['bread','sword_of_nowhere'],people:['guild_0',{}],places:null,done:[{id:'a'},{id:'b',title:'B',outro:'',reward:''}],tracked:5});
  assert.deepEqual([read.creatures,read.items,read.people,read.places,read.done.map(q=>q.id),read.tracked],[['giant_rat'],['bread'],['guild_0'],[],['b'],undefined]);
});

test('the journal is saved; a game saved before it opens without one',()=>{
  const s=noteJournal(taken());
  assert.deepEqual(readExpedition(serializeExpedition(s))!.journal,s.journal);
  const {journal,...old}=s;
  assert.equal(readExpedition(serializeExpedition(old))!.journal,undefined);
  assert.ok(readExpedition(serializeExpedition({...s,journal:'broken' as never})),'the save survives');
});

test('one quest may be followed on screen, and let go again',()=>{
  const s=taken(),id=questsOf(s).active[0].id;
  const on=trackQuest(s,id);
  assert.equal(on.journal!.tracked,id);assert.equal(trackQuest(on,id).journal!.tracked,undefined);
});

test('places: home from the start, caves only once through the breach',()=>{
  const home=createInitialGameState(1465,true),start=knownPlaces(home,[]);
  assert.ok(start.some(p=>p.id==='foculus'));assert.ok(!start.some(p=>p.group==='Jeskyně'));
  const cave=knownPlaces(taken(),['studna']);
  assert.ok(cave.some(p=>p.id==='refuge'));
  assert.equal(new Set(cave.map(p=>p.id)).size,cave.length);
  assert.ok(cave.every(p=>p.name&&p.body!==undefined));
  assert.deepEqual(placesHere(home),[]);
});

const dir=new URL('../../qa/ulozene-hry/',import.meta.url);
for(const name of readdirSync(dir).filter(f=>f.endsWith('.json')))test(`${name}: the journal fills from a played game and saves with it`,()=>{
  const m=new Map<string,string>(),g=globalThis as any,old=g.window;
  g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
  try{
    applySaveFile(readSaveFile(readFileSync(new URL(name,dir),'utf8')));
    const loaded=loadExpeditionState()!,noted=noteJournal(loaded);
    assert.ok(noted.journal!.items.length);
    assert.ok(saveExpeditionState(noted));
    assert.deepEqual(loadExpeditionState()!.journal,noted.journal);
  }finally{if(old===undefined)delete g.window;else g.window=old;}
});
