/** The board of three over many caves, and every kind of quest on it played to its end. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,interactDungeon,isPassable} from '../engine';
import {CHUNK,VECTORS,chunkOf,localOf,tileIndex} from '../world/coords';
import {chunkEnemies} from '../world/populate';
import {createWorld,getChunk,syncWorldEnemies} from '../world/worldStore';
import {changeBag} from '../inventory';
import type {GameState} from '../types';
import {REFUGE,buildQuest,fillSlot,newBoard,ringsFor,validateQuest,type Tier} from './generateQuest';
import {acceptQuest,advanceQuests,chooseQuestOption,currentNode,emptyQuests,handInQuest,setQuestMode} from './questProgress';
import {validSavedQuest} from './questSave';
import {BEASTS} from './questTemplates';
import {SCAN_LIMIT,pathSteps,ringOf} from './questSites';
import type {CoreId,Quest,TwistId} from './questTypes';

const base=createInitialGameState();
const seedOf=(k:number)=>1465+k*991;
function cave(seed:number,level:1|2|3=1):GameState{
  return {...base,mode:'playing',floor:3,x:REFUGE.x,y:REFUGE.y,world:{...createWorld(seed),breached:true},
    // Terrain finds are tried on their own in story.test.ts.
    party:{...base.party,player:{...base.party.player,level}},quests:{...emptyQuests(),modeEnabled:true,fieldCooldownChunks:1_000_000}};
}
const TIERS:Tier[]=['near','deep','story'];
function boardOf(state:GameState,first=1){
  const board=newBoard(state),taken=new Set<CoreId>(),offers:(Quest|null)[]=[];
  TIERS.forEach((tier,i)=>{const q=fillSlot(board,first+i,tier,taken);offers.push(q);if(q)taken.add(q.core);});
  return {board,offers};
}
const sites=(q:Quest)=>Object.values(q.nodes).flatMap(n=>'site' in n.objective&&n.objective.site?[n.objective.site]:[]);
const atHome=(x:number,y:number)=>Math.max(Math.abs(x-REFUGE.x),Math.abs(y-REFUGE.y))<=2;

test('three offers over hundreds of caves: sound, different, within budget, every kind turns up',()=>{
  const cores=new Set<CoreId>(),twists=new Set<TwistId>();
  let boards=0;
  for(let k=0;k<400;k++){
    const state=cave(seedOf(k),(1+k%3) as 1|2|3),before=structuredClone(state);
    const {board,offers}=boardOf(state);
    assert.deepEqual(state,before,'reading the cave changes nothing');
    assert.ok(board.surveyor.known().length<=SCAN_LIMIT);
    assert.equal(offers.filter(Boolean).length,3,`seed ${seedOf(k)}`);boards++;
    const claimed=new Set<string>();
    assert.equal(new Set(offers.map(q=>q!.core)).size,3,`seed ${seedOf(k)}: ${offers.map(q=>q!.motif)}`);
    for(const q of offers as Quest[]){
      cores.add(q.core);if(q.twist)twists.add(q.twist);
      assert.deepEqual(validateQuest(q),[],q.motif);
      assert.ok(validSavedQuest(structuredClone(q)),`${q.motif} survives a save`);
      const mine=new Set<string>();
      for(const s of sites(q)){
        if(atHome(s.x,s.y))continue;
        const cx=chunkOf(s.x),cy=chunkOf(s.y),tiles=getChunk(state.world,cx,cy).tiles,tile=tiles[tileIndex(localOf(s.x),localOf(s.y))];
        assert.ok(ringOf(cx,cy)>=1,'outside the hand-made cave');
        assert.ok(tile.kind==='floor'&&!tile.loot&&!tile.note,`seed ${seedOf(k)} ${q.motif}: ${tile.kind}`);
        mine.add(`${s.x},${s.y}`);
      }
      for(const key of mine){assert.ok(!claimed.has(key),'no square twice');claimed.add(key);}
      for(const node of Object.values(q.nodes))if(node.objective.kind==='defeat'){
        const {originChunk:{cx,cy},enemyIds}=node.objective;
        const living=chunkEnemies(state.world.seed,2,cx,cy,getChunk(state.world,cx,cy).tiles);
        for(const id of enemyIds)assert.ok(living.some(e=>e.id===id&&Object.hasOwn(BEASTS,e.sprite)),`${id} is an animal of ${cx},${cy}`);
      }
    }
    const [near]=offers as Quest[];
    assert.equal(near.twist,undefined);assert.equal(near.reward.xp,15);
    assert.deepEqual(boardOf(cave(seedOf(k),(1+k%3) as 1|2|3)).offers,offers,'the same board again');
  }
  assert.ok(boards===400);
  assert.deepEqual([...cores].sort(),['cipher','courier','hunt','mediate','repair','retrieve','survey','track']);
  assert.deepEqual([...twists].sort(),['cold_trail','collapse_escape','flooded_detour','guardian_beast','mercy_dilemma','rival_claim']);
  assert.deepEqual(ringsFor('deep',1),[2,2]);
});

/** Every square of every quest can be walked to from the refuge. */
test('every goal of every offer can be walked to',()=>{
  const open=(state:GameState,x:number,y:number)=>isPassable(getChunk(state.world,chunkOf(x),chunkOf(y)).tiles[tileIndex(localOf(x),localOf(y))]);
  for(let k=0;k<30;k++){
    const state=cave(seedOf(k),(1+k%3) as 1|2|3),offers=boardOf(state).offers as Quest[],goals=offers.flatMap(sites);
    // Two chunks of slack around everything the board points at.
    const span=(v:number[])=>[(Math.floor(Math.min(...v)/CHUNK)-2)*CHUNK,(Math.floor(Math.max(...v)/CHUNK)+3)*CHUNK-1];
    const [x0,x1]=span([REFUGE.x,...goals.map(g=>g.x)]),[y0,y1]=span([REFUGE.y,...goals.map(g=>g.y)]);
    const seen=new Set([`${REFUGE.x},${REFUGE.y}`]),queue=[[REFUGE.x,REFUGE.y]];
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of VECTORS){
      const x=queue[i][0]+dx,y=queue[i][1]+dy,key=`${x},${y}`;
      if(x<x0||y<y0||x>x1||y>y1||seen.has(key)||!open(state,x,y))continue;
      seen.add(key);queue.push([x,y]);
    }
    for(const q of offers)for(const s of sites(q))assert.ok(seen.has(`${s.x},${s.y}`),`seed ${seedOf(k)} ${q.motif} ${s.x},${s.y}`);
  }
});

/** Plays one quest to the refuge: jumps to each goal, fells what has to fall, brings what is
 * asked and takes the option `pick` chooses. */
function play(start:GameState,quest:Quest,pick:(n:number)=>number,dawdle=false):GameState{
  let s:GameState={...start,quests:{...start.quests!,offers:[structuredClone(quest)]}};
  s=acceptQuest({...s,x:REFUGE.x,y:REFUGE.y},quest.id);
  assert.equal(s.quests!.active.length,1,quest.motif);
  for(let turn=0;turn<30;turn++){
    const q=s.quests!.active[0];
    if(!q)return s;
    if(q.status==='ready'){s=handInQuest({...s,x:REFUGE.x,y:REFUGE.y,activeInscription:null},q.id);continue;}
    const node=currentNode(q),o=node.objective;
    if(node.stepLimit&&dawdle){s=advanceQuests({...s,steps:s.steps+node.stepLimit+1,x:100,y:100});continue;}
    if(o.kind==='defeat')s=advanceQuests({...s,world:{...s.world,defeated:[...s.world.defeated,...o.enemyIds]}});
    else if(o.kind==='reach')s=advanceQuests({...s,x:o.site.x,y:o.site.y});
    else if(o.kind==='choose'){
      let here:GameState={...s,x:o.site!.x,y:o.site!.y,activeInscription:null};
      const choice=o.options[pick(o.options.length)];
      if(choice.costItem){here=structuredClone(here);changeBag(here,choice.costItem.id,choice.costItem.amount);}
      s=chooseQuestOption(here,q.id,choice.id);
      assert.notEqual(s,here,`${quest.motif}: ${choice.id} did nothing`);
    }else{
      let here:GameState={...s,x:o.site.x,y:o.site.y,activeInscription:null,activeContainerId:null};
      if(o.kind==='deliver'&&o.item){here=structuredClone(here);changeBag(here,o.item,o.amount);}
      const next=interactDungeon(here,'default',()=>10).state;
      assert.notEqual(next.quests!.active[0]?.currentNodeId+String(next.quests!.active[0]?.status),q.currentNodeId+q.status,`${quest.motif}: stuck at ${q.currentNodeId}`);
      s=next;
    }
  }
  assert.fail(`${quest.motif} never ended: ${s.quests!.active[0]?.currentNodeId}`);
}

test('every kind of quest can be played to its payment, whichever way is chosen',()=>{
  const played=new Set<string>();
  for(let k=0;k<250;k++){
    const state=cave(seedOf(k),(1+k%3) as 1|2|3);syncWorldEnemies(state);
    for(const quest of boardOf(state).offers as Quest[]){
      for(const [name,pick] of [['first',()=>0],['last',(n:number)=>n-1]] as const){
        const done=play(structuredClone(state),quest,pick);
        assert.equal(done.quests!.rewarded,1,`${quest.motif} ${name}`);
        assert.ok(done.grose>state.grose,`${quest.motif} ${name}`);
        played.add(quest.motif);
      }
    }
  }
  assert.ok(played.size>=12,[...played].sort().join(' '));
});

test('a collapse gives steps enough to get home, and less pay when they are wasted',()=>{
  let seen=0;
  for(let k=0;k<200&&seen<25;k++){
    const state=cave(seedOf(k),2);
    const quest=buildQuest(newBoard(state),1,0,'deep','survey','collapse_escape');
    if(!quest)continue;
    seen++;
    const limit=quest.nodes.back.stepLimit!,from=(quest.nodes.sketch.objective as {site:{x:number;y:number}}).site;
    const walk=pathSteps(state,from,REFUGE)!;
    assert.ok(walk>0&&limit>=walk*1.3&&limit>=walk+12,`limit ${limit} for ${walk} steps`);
    const slow=play(structuredClone(state),quest,()=>0,true),quick=play(structuredClone(state),quest,()=>0);
    assert.ok(slow.grose<quick.grose);
    assert.ok(slow.quests!.facts.some(f=>f.key==='collapse:expired'));
  }
  assert.ok(seen>=10,`${seen} collapses`);
});

test('a guarded goal: the animal can be fought or drawn off with bread, and a dead one asks nothing',()=>{
  let seen=0;
  for(let k=0;k<300&&seen<20;k++){
    const state=cave(seedOf(k),2);
    const quest=buildQuest(newBoard(state),1,0,'deep','survey','guardian_beast');
    if(!quest)continue;
    seen++;
    const choose=quest.nodes.beast.objective;assert.equal(choose.kind,'choose');
    const lure=(choose as Extract<typeof choose,{kind:'choose'}>).options[1].lures!;
    const fed=play(structuredClone(state),quest,n=>n-1);
    assert.ok(fed.world.defeated.includes(lure),'drawn off for good');
    assert.equal(fed.party.player.xp-state.party.player.xp,quest.reward.xp,'no experience for a fight that never was');
    const gone={...state,world:{...state.world,defeated:[lure]}};
    let s=acceptQuest({...gone,quests:{...gone.quests!,offers:[structuredClone(quest)]}},quest.id);
    const site=(quest.nodes.go.objective as {site:{x:number;y:number}}).site;
    s=advanceQuests({...s,x:site.x,y:site.y});
    assert.equal(s.quests!.active[0].currentNodeId,'sketch');
  }
  assert.ok(seen>=10,`${seen} guarded`);
});
