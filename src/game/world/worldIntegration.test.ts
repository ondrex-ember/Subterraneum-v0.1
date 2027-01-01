import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,interactDungeon,moveParty,finishExpeditionReturn,finishExpeditionVictory,objectiveCleared,toggleChalkMark,performCombatAction,getContextualInteractLabel,turnParty} from '../engine';
import {BREACH,CAVE_ENTRY,CAVE_PICKAXE,SANCTUM} from './caveData';
import {address,CHUNK,chunkOf} from './coords';
import {createWorld,clearChunkCache,chunkCacheSize,getChunk,getTile,patchTile,reveal,isExplored,syncWorldEnemies,markDefeated,getMapView} from './worldStore';
import {migrateV5,saveExpeditionState,loadExpeditionState,serializeExpedition,STORAGE_KEY,SET_ASIDE_KEY,PREVIOUS_KEY,BACKUP_KEY,RESULTS_KEY,getSaveIssue} from '../saveState';
import {applyLinkedLaunch,buildExpeditionResult} from '../expeditionResult';
import {CaveChunkRenderer} from './caveChunkRenderer';
import type {GameState} from '../types';
const readyBreach=()=>{
 const s=createInitialGameState(1465,true);s.floor=2;s.x=BREACH.fromX;s.y=BREACH.fromY;s.dir=BREACH.approachDir;
 s.enemies.find(e=>e.guardsObjective)!.defeated=true;return s;
};
/** Through the broken wall to the statue, the rite, and down the portal. */
const down=(from:GameState):GameState=>{
 let s=from;s.x=SANCTUM.portal.x;s.y=SANCTUM.portal.y-1;s.dir=2;
 s=interactDungeon(s).state;assert.equal(s.world.devoted,true);return moveParty(s,'forward').state;
};
const cave=()=>{
 let s=readyBreach();s.bag.iron_pickaxe=1;s=interactDungeon(s).state;return down(s);
};
function fakeStorage(fn:(store:Map<string,string>)=>void){
 const store=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}};
 try{fn(store);}finally{delete (globalThis as any).window;}
}
test('only a pickaxe opens the split wall; the portal waits for the rite; walking round trip',()=>{
 let s=readyBreach();const fuel=s.torchFuel;
 assert.equal(s.floors[2].tiles[7][7].kind,'sealed_deep');
 for(let i=0;i<4;i++){s=interactDungeon(s,'default',()=>20).state;assert.equal(s.world.breached,false);}
 assert.equal(s.torchFuel,fuel);assert.equal(s.breachAttempts,0);
 s.bag.iron_pickaxe=1;s=interactDungeon(s,'default',()=>1).state;
 assert.equal(s.breachAttempts,1);assert.equal(s.world.breached,true);assert.equal(getTile(s,BREACH.x,BREACH.y)?.kind,'floor');
 s=down(s);assert.deepEqual([s.floor,s.x,s.y,s.dir],[3,CAVE_ENTRY.x,CAVE_ENTRY.y,CAVE_ENTRY.dir]);
 s=moveParty(s,'backward').state;assert.deepEqual([s.floor,s.x,s.y,s.dir],[2,BREACH.returnX,BREACH.returnY,BREACH.returnDir]);
});
test('imported Scriptorium tool opens immediately, no simulation RNG consumed',()=>{
 const s=applyLinkedLaunch(readyBreach(),{ticketId:'ticket-1',companionId:'hire-7',metallurgiaRara:false,tools:{stone_pickaxe:1}});
 const before=s.rngState,r=interactDungeon(s).state;
 assert.equal(r.world.breached,true);assert.equal(r.breachAttempts,1);assert.equal(r.rngState,before);assert.equal(r.bag.stone_pickaxe,1);
});
test('sparse patch, negative coordinates, 256-bit explored mask, cache size and save/reload',()=>{
 fakeStorage(()=>{
  const s=cave();s.x=-17;s.y=-1;const a=address(s.x,s.y);
  patchTile(s,s.x,s.y,{chalkMark:true});reveal(s,s.x,s.y,1);
  const base=getChunk(s.world,a.cx,a.cy).tiles[a.index];assert.notEqual(base.chalkMark,true);
  for(let i=0;i<90;i++)getChunk(s.world,100+i,100);
  assert.equal(chunkCacheSize(),64);clearChunkCache();
  assert.equal(getTile(s,s.x,s.y)?.chalkMark,true);assert.equal(s.world.explored[a.key].length,64);assert.ok(isExplored(s,3,-17,-1));
  assert.deepEqual(Object.keys(s.floors).sort(),['-1','-2','0','1','2','6']);assert.equal(Object.hasOwn(s.floors,'3'),false);assert.equal(getMapView(s).width,21);
  // Move to a known passable tile before saving.
  const tile=getChunk(s.world,a.cx,a.cy).tiles.findIndex(t=>t.kind==='floor');
  s.x=a.cx*16+tile%16;s.y=a.cy*16+(tile/16|0);syncWorldEnemies(s);
  assert.equal(saveExpeditionState(s),true);const raw=serializeExpedition(s);assert.ok(!raw.includes('"floors":{"3"'));
  clearChunkCache();const restored=loadExpeditionState()!;assert.equal(restored.floor,3);assert.equal(getTile(restored,-17,-1)?.chalkMark,true);
 });
});
test('generated enemy stays defeated and living enemies reset after unloading',()=>{
 let s=cave();s.x=-96;s.y=-96;syncWorldEnemies(s);
 const enemy=s.enemies.find(e=>e.floor===3)!;assert.ok(enemy);
 const alive=s.enemies.find(e=>e.floor===3&&e.id!==enemy.id)!;assert.ok(alive);
 enemy.defeated=true;markDefeated(s,enemy);alive.hp=1;const livingId=alive.id,defeatedId=enemy.id;
 s.x=160;s.y=160;syncWorldEnemies(s);assert.ok(!s.enemies.some(e=>e.id===livingId));
 s.x=-96;s.y=-96;syncWorldEnemies(s);assert.ok(!s.enemies.some(e=>e.id===defeatedId));assert.ok(s.enemies.find(e=>e.id===livingId)!.hp>1);
});
test('unready chunk gate stops input without consuming a roll or turn',()=>{
 const s=cave(),r=moveParty(s,'forward',undefined,()=>false);
 assert.equal(r.state,s);assert.equal(r.bumpReason,'chunk_loading');
});
test('unchanged cave geometry can be generated without consuming combat RNG',()=>{
 const a=cave(),b=cave();b.expeditionId=a.expeditionId;for(let i=0;i<20;i++)getChunk(a.world,i,50);
 assert.equal(a.rngState,b.rngState);assert.deepEqual(moveParty(a,'forward').state,moveParty(b,'forward').state);
});
test('migration preserves v5 data and backup, refuses corrupt saves without overwriting',()=>{
 fakeStorage(store=>{
  const original=createInitialGameState(1777,true);original.grose=40;original.bag.bandage=9;original.party.havel.hp=17;
  const old:any=structuredClone(original);old.stateVersion=5;delete old.expeditionId;delete old.startedWith;delete old.world;delete old.breachAttempts;delete old.objectiveReached;delete old.expeditionStarted;
  old.floors[2].tiles[BREACH.y][BREACH.x]={kind:'wall'};delete old.enemies.find((e:any)=>e.guardsObjective).guardsObjective;
  const raw=JSON.stringify(old);store.set(PREVIOUS_KEY,raw);
  const next=loadExpeditionState()!;assert.equal(next.stateVersion,6);assert.equal(store.get(BACKUP_KEY),raw);assert.equal(store.get(PREVIOUS_KEY),raw);
  assert.deepEqual(next.party,old.party);assert.deepEqual(next.bag,old.bag);assert.deepEqual(next.floors[-1],old.floors[-1]);assert.deepEqual(next.floors[1],old.floors[1]);assert.equal(next.grose,40);
  store.set(STORAGE_KEY,'{broken');assert.equal(loadExpeditionState(),null);assert.ok(getSaveIssue());assert.ok(saveExpeditionState(next));assert.equal(store.get(SET_ASIDE_KEY),'{broken');assert.ok(loadExpeditionState());
 });
});
test('guardian role works with arbitrary ID; completion only by physical living return, terminal receipt persists',()=>{
 fakeStorage(store=>{
  let s=readyBreach();const guard=s.enemies.find(e=>e.guardsObjective)!;guard.id='new-guardian';guard.defeated=false;
  s.objectiveReached=true;assert.equal(objectiveCleared(s),false);assert.equal(finishExpeditionVictory(s),s);
  s.floor=-1;s.x=1;s.y=3;s.expeditionId='test-exp-123';const r=finishExpeditionReturn(s);assert.equal(r.outcome,'retreat');
  assert.equal(saveExpeditionState(r),true);assert.equal(loadExpeditionState()?.mode,'gameover');assert.equal(saveExpeditionState(r),true);
  assert.equal(JSON.parse(store.get(RESULTS_KEY)!).length,1);assert.equal(buildExpeditionResult(r)?.trust,'unverified-local');
  const another={...createInitialGameState(1465,true),expeditionId:'next-exp'};saveExpeditionState(another);
  assert.equal(JSON.parse(store.get(RESULTS_KEY)!).length,1);
 });
});
test('chunk renderer builds at most one chunk/frame; neighbor eviction disposes geometry',()=>{
 const s=cave(),renderer=new CaveChunkRenderer();
 for(let i=1;i<=9;i++){renderer.update(s);assert.equal(renderer.count,i);}
 const built=renderer.root.children[0] as any;const geo=built.children.find((n:any)=>n.name==='merged cave rock').geometry;let disposed=false;geo.addEventListener('dispose',()=>disposed=true);
 s.x=160;s.y=160;syncWorldEnemies(s);renderer.update(s);assert.equal(renderer.count,1);assert.equal(disposed,true);
 for(let i=0;i<8;i++)renderer.update(s);assert.equal(renderer.count,9);
 renderer.dispose();assert.equal(renderer.count,0);
});
test('a tile change on a boundary invalidates both rendered chunks',()=>{
 const s=cave(),r=new CaveChunkRenderer();s.x=15;s.y=8;
 for(let i=0;i<9;i++)r.update(s);
 const a=r.root.children.find(n=>n.name==='Cave 0,0')!,b=r.root.children.find(n=>n.name==='Cave 1,0')!;
 patchTile(s,15,8,{kind:'wall'});
 for(let i=0;i<9;i++)r.update(s);
 assert.notEqual(r.root.children.find(n=>n.name==='Cave 0,0'),a);
 assert.notEqual(r.root.children.find(n=>n.name==='Cave 1,0'),b);r.dispose();
});
test('world supplies cap counts collected patches across distant chunks',()=>{
 const s=cave();
 for(let i=0;i<8;i++){
  const x=16*(i+4)+2,y=2;patchTile(s,x,y,{loot:{id:'supply'+i,label:'Zásoby',items:[{item:'bread',amount:1}],collected:true}});
 }
 s.x=160;s.y=2;s.dir=1;patchTile(s,161,2,{kind:'alcove',loot:{id:'extra',label:'Zásoby',items:[{item:'bread',amount:1}],collected:false}});
 const before=s.bag.bread??0,r=interactDungeon(s).state;
 assert.equal(r.bag.bread??0,before);assert.equal(getTile(r,161,2)?.loot?.collected,false);
});
test('the intervening 7092834 v6 save and pending result are migrated without loss',()=>{
 fakeStorage(store=>{
  const original=createInitialGameState(1777,true);original.grose+=3;
  const old:any=structuredClone(original);delete old.world;delete old.breachAttempts;delete old.objectiveReached;delete old.expeditionStarted;
  old.floors[2].tiles[BREACH.y][BREACH.x]={kind:'wall'};delete old.enemies.find((e:any)=>e.guardian).guardsObjective;
  const legacy=JSON.stringify(old);store.set(STORAGE_KEY,legacy);
  store.set('subterraneum_result_v1',JSON.stringify({v:1,expeditionId:'old-result',seed:42,outcome:'retreat',items:{bread:1},grose:3,injuryDays:0}));
  const next=loadExpeditionState()!;assert.equal(next.expeditionId,old.expeditionId);assert.deepEqual(next.startedWith,old.startedWith);assert.equal(next.grose,old.grose);
  assert.equal(store.get('subterraneum_expedition_v6_pre_world_backup'),legacy);
  assert.ok(next.world);assert.ok(next.enemies.some(e=>e.guardsObjective==='carbunculus'));
  assert.ok(store.get('subterraneum_result_v1'));
 });
});

test('abandoned pick is accessible just after entering floor II, grants no XP and opens breach immediately',()=>{
 let s=createInitialGameState(1465,true);s.floor=2;s.x=1;s.y=1;s.dir=1;
 const xp=s.party.player.xp;
 s=moveParty(s,'forward').state;
 assert.equal(s.x,2);assert.equal(getContextualInteractLabel(s),'Sebrat pohozený krumpáč');
 const r=interactDungeon(s);assert.equal(r.sound,'loot');s=r.state;
 assert.equal(s.bag.worn_iron_pickaxe,1);assert.equal(s.party.player.xp,xp);
 assert.equal(getTile(s,CAVE_PICKAXE.x,CAVE_PICKAXE.y)?.loot?.collected,true);
 assert.equal(interactDungeon(s).state.bag.worn_iron_pickaxe,1);
 s.enemies.find(e=>e.guardsObjective)!.defeated=true;
 const walk=(n:number)=>{for(let i=0;i<n;i++){const r=moveParty(s,'forward');assert.equal(r.moved,true);s=r.state;}};
 const turn=(d:-1|1)=>{s=turnParty(s,d);};
 walk(1);turn(1);walk(2);turn(-1);walk(3);turn(1);walk(2);turn(1);walk(1);turn(-1);walk(6);turn(-1);
 assert.deepEqual([s.x,s.y,s.dir],[BREACH.fromX,BREACH.fromY,BREACH.approachDir]);
 s=interactDungeon(s).state;assert.equal(s.world.breached,true);assert.equal(s.breachAttempts,1);
 assert.equal(down(s).floor,3);
});
test('existing v6 save gains the tool, and collected tool stays gone after reload',()=>{
 fakeStorage(()=>{
  const s=createInitialGameState(9,true);
  s.floors[2].tiles[CAVE_PICKAXE.y][CAVE_PICKAXE.x]={kind:'floor',chalkMark:true};
  assert.equal(saveExpeditionState(s),true);
  let live=loadExpeditionState()!;assert.equal(live.floors[2].tiles[1][3].loot?.id,CAVE_PICKAXE.lootId);assert.equal(live.floors[2].tiles[1][3].chalkMark,true);
  live.floor=2;live.x=2;live.y=1;live.dir=1;
  live=interactDungeon(live).state;assert.equal(live.bag.worn_iron_pickaxe,1);
  assert.equal(saveExpeditionState(live),true);
  const resumed=loadExpeditionState()!;assert.equal(resumed.floors[2].tiles[1][3].loot?.collected,true);assert.equal(resumed.bag.worn_iron_pickaxe,1);
 });
});
