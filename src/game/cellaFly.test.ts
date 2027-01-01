import test from 'node:test';
import assert from 'node:assert/strict';
import {CELLA_FLY_ID,CELLA_FLY_HOME,installCellaFly,isCellaFly} from './cellaFly';
import {createInitialGameState,getEnemyAt,interactDungeon,moveParty,resolveRealtimeMeleeStrike,resolveRealtimeEnemyStrike,resolveRealtimeScribeAction,syncRealtimeEnemyTile} from './engine';
import {createRealtimeCombatRuntime,stepRealtimeCombat,findMeleeTargets,selectFocusedEnemy} from './realtimeCombat';
import {muscaTarget,enterMusca,endMusca} from './musca';
import {readExpedition,serializeExpedition,loadExpeditionState,STORAGE_KEY} from './saveState';
import {isFreeTileWalkable} from './freeLook';
import {foeBodies} from './throwWorld';
import {stoneTarget} from './slingSystem';
import {seatsInReach} from './seats';
import {catSafeTile} from './friendlyCat';
import {FriendlyCatModel} from './friendlyCatModel';
import {computeCatSensoryReadout} from './uiMood';
import {stoneInReach} from './looseStones';
import {advanceEnemyExploration,campThreats} from './enemyRoaming';
import type {GameState} from './types';

const fly=(s:GameState)=>s.enemies.find(isCellaFly)!;
const inCella=()=>{
 const s=createInitialGameState(1465,true);s.floor=-1;s.x=1;s.y=2;s.dir=3;
 const entered=interactDungeon(s,'default',()=>20).state;
 assert.deepEqual([entered.floor,entered.x,entered.y,entered.dir],[-1,34,2,3]);
 return entered;
};
const noop=()=>{};

test('Cella: a single harmless fly is already visible two squares ahead after entering; Musca works and costs 12 Calm',()=>{
 const s=inCella();const e=fly(s);
 assert.ok(e);assert.equal(s.enemies.filter(e=>e.id===CELLA_FLY_ID).length,1);
 assert.deepEqual([e.x,e.y],[CELLA_FLY_HOME.x,CELLA_FLY_HOME.y]);assert.equal(e.xpReward,0);assert.deepEqual(e.loot,[]);
 assert.equal(installCellaFly(s),false);
 const rt=createRealtimeCombatRuntime(s),walk=(x:number,y:number)=>isFreeTileWalkable(s,x,y),p={x:s.x+.5,y:s.y+.5,yaw:Math.PI};
 assert.ok(walk(e.x,e.y));
 const offer=muscaTarget(s,rt,p,walk);assert.ok('id' in offer);assert.deepEqual([offer.id,offer.x,offer.y],[e.id,e.x+.5,e.y+.5]);
 assert.ok('why' in muscaTarget(s,rt,{...p,yaw:0},walk),'must face the fly');
 assert.ok('why' in muscaTarget(s,rt,{...p,x:p.x+1.1},()=>true),'limited range');
 const entered=enterMusca(s,e.id);assert.equal(entered.calm,s.calm-12);assert.deepEqual([entered.x,entered.y],[s.x,s.y]);
 assert.equal(fly(entered).hp,e.hp);assert.equal(endMusca(entered,false).calm,entered.calm);
});

test('Cella: fly hovers, remains unaware even at touching distance, and is absent from every attack target list',()=>{
 let s=inCella();s.x=33;
 const e=fly(s),rt=createRealtimeCombatRuntime(s),walk=(x:number,y:number)=>isFreeTileWalkable(s,x,y),px=s.x+.5,py=s.y+.5;
 let strikes=0;const cb={onPlayerSwingImpact:noop,onEnemyStrikeImpact:()=>strikes++,onEnemyBleed:noop,onConditionExpire:noop,onEnemyFled:noop,onEnemyTileMoved:noop,onDeathSaveTick:noop};
 const a=rt.enemies.get(e.id)!;const before=[a.wx,a.wz];
 for(let i=0;i<180;i++)stepRealtimeCombat(rt,s,px,py,Math.PI,1/60,walk,cb);
 assert.notDeepEqual([a.wx,a.wz],before);assert.equal(a.aiState,'idle');assert.equal(strikes,0);assert.equal(rt.combatActive,false);
 assert.equal(getEnemyAt(s,s.floor,e.x,e.y),undefined);assert.equal(selectFocusedEnemy(s,rt,px,py,Math.PI,walk),null);
 assert.deepEqual(findMeleeTargets(s,rt,px,py,Math.PI,'thrust',1,walk),[]);
 assert.ok(!foeBodies(s,rt.enemies).some(b=>b.id===e.id));assert.equal(stoneTarget(s),undefined);assert.deepEqual(campThreats(s),[]);
 assert.equal(resolveRealtimeEnemyStrike(s,e.id,{blocking:false,perfectParry:false,dodged:false},()=>20).state,s);
 assert.deepEqual(resolveRealtimeMeleeStrike(s,'thrust',1,[{enemyId:e.id,distance:1}],()=>20).hits,[]);
 assert.equal(resolveRealtimeScribeAction(s,'scribe_trip',e.id,()=>20).ok,false);
 assert.equal(syncRealtimeEnemyTile(s,e.id,33,3),s,'practice fly always stays at its home square');
 s=moveParty(s,'forward',()=>20).state;assert.deepEqual([s.x,s.y],[32,2]);assert.equal(s.activeEnemyId,null);
 advanceEnemyExploration(s,'step');assert.equal(fly(s).hp,e.hp);
 rt.possessedEnemyId=e.id;const pos=[a.wx,a.wz];stepRealtimeCombat(rt,s,32.5,2.5,0,.1,walk,cb);assert.deepEqual([a.wx,a.wz],pos);
});

test('Cella: old save and imported expedition get one fly without resetting the player, and rebuilt rooms are left alone',()=>{
 const s=inCella();s.enemies=s.enemies.filter(e=>!isCellaFly(e));
 const raw=serializeExpedition(s),imported=readExpedition(raw);
 assert.equal(imported.enemies.filter(e=>e.id===CELLA_FLY_ID).length,1);assert.deepEqual([imported.floor,imported.x,imported.y],[s.floor,s.x,s.y]);
 assert.equal(readExpedition(serializeExpedition(imported)).enemies.filter(e=>e.id===CELLA_FLY_ID).length,1);
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'window'),mem=new Map([[STORAGE_KEY,raw]]);
 Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>mem.set(k,v),removeItem:(k:string)=>mem.delete(k)}}});
 try{const loaded=loadExpeditionState()!;assert.ok(loaded);assert.equal(loaded.enemies.filter(e=>e.id===CELLA_FLY_ID).length,1);assert.equal(fly(loaded).id,CELLA_FLY_ID);}
 finally{if(descriptor)Object.defineProperty(globalThis,'window',descriptor);else Reflect.deleteProperty(globalThis,'window');}
 const own=structuredClone(s);own.floors[-1].tiles[2][32]={kind:'wall'};installCellaFly(own);assert.ok(!own.enemies.some(e=>e.id===CELLA_FLY_ID),'no fly in the wall');
 const scenario=structuredClone(s);scenario.enemies=[];assert.equal(installCellaFly(scenario),false);
});


test('Cella: a harmless fly never prevents sitting, cat movement, stone pickup or counts as a sensory threat; a hostile fly still does',()=>{
 const s=inCella();s.x=30;s.y=2;s.dir=0;
 const harmless=fly(s),hostile={...harmless,id:'hostile_test_fly',training:undefined};
 const clean={...s,enemies:[]},danger={...s,enemies:[hostile]};
 const seats=seatsInReach(clean,[]);assert.ok(seats.length,'the actual seat at 30,1 from 30,2');
 assert.deepEqual(seatsInReach(s,[]),seats,'the CI regression: sitting beside the practice fly');
 assert.deepEqual(seatsInReach(danger,[]),[],'a real enemy still prevents sitting');
 assert.equal(catSafeTile(s,harmless.x,harmless.y),true);
 assert.equal(catSafeTile(danger,hostile.x,hostile.y),false);
 assert.equal(computeCatSensoryReadout(s).threatsNearby,0);
 assert.equal(computeCatSensoryReadout(danger).threatsNearby,1);
 s.stones=[{floor:-1,x:harmless.x+.5,y:harmless.y+.5}];
 const front={x:harmless.x,y:harmless.y};
 assert.ok(stoneInReach(s,front));assert.equal(stoneInReach({...s,enemies:[hostile]},front),undefined);
});

test('Cella: the local cat settles in exactly the same way with or without the harmless fly',()=>{
 const s=inCella(),clean={...s,enemies:s.enemies.filter(e=>!isCellaFly(e))};
 const a=new FriendlyCatModel(),b=new FriendlyCatModel();
 try{
  for(let i=0;i<180;i++){a.update(s,i/60,1/60);b.update(clean,i/60,1/60);}
  assert.ok(a.root.visible&&b.root.visible);
  assert.ok(a.root.position.distanceTo(b.root.position)<1e-8,'the pet does not hold the cat in danger mode');
 }finally{a.dispose();b.dispose();}
});
