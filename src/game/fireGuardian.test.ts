import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createInitialGameState,moveParty,performCombatAction,interactDungeon,takeAllContainerItems,relightTorch} from './engine';
import {craftTorch,craftTorchBlocker} from './partyActions';
import {bagCount,bagPlacesUsed} from './inventory';
import {generateChunk} from './world/generateChunk';
import {chunkEnemies} from './world/populate';
import {syncWorldEnemies,generatedEnemyOrigin,getTile,clearChunkCache} from './world/worldStore';
import {saveExpeditionState,loadExpeditionState,serializeExpedition,STORAGE_KEY} from './saveState';
import {advanceEnemyExploration} from './enemyRoaming';
import {enemyArtId} from './authoredEnemies';
import {FireGuardianFlames} from './fireGuardianVisual';
import {DungeonSpriteAtlas} from './dungeonSprites';
import {enemySounds,enemyWeaponImpact} from './audio/enemySounds';
import {buildExpeditionResult,applyLinkedLaunch} from './expeditionResult';
import type {GameState,Direction} from './types';

const first=(seed:number)=>chunkEnemies(seed,2,1,3,generateChunk(seed,2,1,3).tiles).find(e=>e.sprite==='fire_guardian')!;
function setup(){
 const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.expeditionStarted=true;s.expeditionId='ignis-test';
 const e=first(s.seed);
 assert.ok(e);s.x=e.x;s.y=e.y+1;s.dir=0;syncWorldEnemies(s);
 assert.equal(getTile(s,s.x,s.y)?.kind,'floor');
 return {s,e:s.enemies.find(a=>a.id===e.id)!};
}
function slain(){
 const {s,e}=setup();e.hp=1;
 const fighting=moveParty(s,'forward',d=>d).state;assert.equal(fighting.activeEnemyId,e.id);
 const killed=performCombatAction(fighting,'havel_strike',d=>d).state;
 assert.equal(killed.activeEnemyId,null);assert.ok(killed.world.defeated.includes(e.id));
 return {killed,e};
}
test('first forge guardian has stable original position in many seeds and nothing in v1 or fixed cave',()=>{
 for(let seed=0;seed<80;seed++){
  const e=first(seed);assert.ok(e,'first forge missing for seed '+seed);
  assert.deepEqual(generatedEnemyOrigin(e.id),{x:e.x,y:e.y});
  assert.equal(e.floor,3);assert.equal(enemyArtId(e),'fire_guardian_olda');
  const foes=chunkEnemies(seed,2,1,3,generateChunk(seed,2,1,3).tiles);
  assert.equal(foes.filter(x=>x.sprite==='fire_guardian').length,1);
  assert.ok(foes.filter(x=>x.id!==e.id).every(x=>Math.abs(x.x-e.x)+Math.abs(x.y-e.y)>=3));
  assert.ok(!chunkEnemies(seed,1,1,3,generateChunk(seed,1,1,3).tiles).some(x=>x.sprite==='fire_guardian'));
  assert.ok(!chunkEnemies(seed,2,1,1,generateChunk(seed,2,1,1).tiles).some(x=>x.sprite==='fire_guardian'));
 }
 assert.equal(enemyArtId({floor:3,sprite:'fire_guardian',id:'f:6,7:70'}),'fire_guardian');
});
test('guardian approaches a nearby party even with a bright torch and never advances during combat',()=>{
 const {s,e}=setup();s.x=e.x-2;s.y=e.y;s.torchFuel=100;
 // The chosen forge's western approach is open for this seed.
 assert.equal(getTile(s,s.x,s.y)?.kind,'floor');
 const oldX=e.x,oldY=e.y;advanceEnemyExploration(s,'step');
 assert.equal(Math.abs(e.x-oldX)+Math.abs(e.y-oldY),1);
 assert.equal(e.roam?.awareness?.level,'alerted');
 assert.equal(s.world.roaming?.[e.id]?.x,e.x);
 s.activeEnemyId=e.id;const snap=JSON.stringify(s);
 advanceEnemyExploration(s,'step');assert.equal(JSON.stringify(s),snap);
});
test('real combat, ash loot, pickup, craft, relight and no duplication across reload',()=>{
 const {killed,e}=slain();const box=killed.containers.find(c=>c.sourceEnemyId===e.id)!;
 assert.equal(box.kind,'ash_pile');
 // Olda's guardian may also carry a vial of tonic (tonic.test.ts); the two materials are always there
 assert.deepEqual(box.items.filter(i=>i.item!=='stamina_tonic').map(({item,amount})=>({item,amount})),[{item:'ember_coal',amount:1},{item:'charred_wood',amount:1}]);
 assert.equal(bagCount(killed,'ember_coal'),0);
 const opened=interactDungeon(killed).state;assert.equal(opened.activeContainerId,box.id);
 const looted=takeAllContainerItems(opened,box.id).state;
 assert.equal(bagCount(looted,'ember_coal'),1);assert.equal(bagCount(looted,'charred_wood'),1);
 assert.equal(takeAllContainerItems(looted,box.id).state,looted);
 const crafted=craftTorch(looted);assert.equal(bagCount(crafted,'torch_ember'),bagCount(looted,'torch_ember')+1);
 assert.equal(bagCount(crafted,'ember_coal'),0);assert.equal(bagCount(crafted,'charred_wood'),0);
 assert.equal(craftTorch(crafted),crafted);assert.equal(bagCount(looted,'ember_coal'),1);
 crafted.torchFuel=0;const relit=relightTorch(crafted);assert.ok(relit.torchFuel>0);assert.equal(relit.torchKind,'torch_ember');assert.equal(bagCount(relit,'torch_ember'),0);assert.equal(bagCount(relit,'torch_resin'),bagCount(looted,'torch_resin'));
 const store=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}};
 try{
  for(const sample of [killed,looted,crafted]){
   assert.ok(saveExpeditionState(sample));clearChunkCache();const restored=loadExpeditionState()!;
   assert.ok(restored);assert.ok(restored.world.defeated.includes(e.id));assert.ok(!restored.enemies.some(x=>x.id===e.id&&!x.defeated));
   assert.deepEqual(restored.bag,sample.bag);assert.deepEqual(restored.containers,sample.containers);
  }
  const restored=loadExpeditionState()!;restored.x+=64;syncWorldEnemies(restored);restored.x-=64;syncWorldEnemies(restored);
  assert.ok(!restored.enemies.some(x=>x.id===e.id&&!x.defeated));
  assert.equal(restored.containers.filter(c=>c.sourceEnemyId===e.id).length,1);
 }finally{delete (globalThis as any).window;}
});
test('craft respects dungeon-only, combat, shortages, atomic bag capacity and local-only receipt',()=>{
 const {s}=setup();assert.ok(craftTorchBlocker(s));assert.equal(craftTorch(s),s);
 s.bag={ember_coal:2,charred_wood:2,torch_resin:5,bread:45};assert.equal(bagPlacesUsed(s),12);
 assert.ok(craftTorchBlocker(s));assert.equal(craftTorch(s),s);
 s.bag.ember_coal=1;assert.equal(craftTorchBlocker(s),null);
 const crafted=craftTorch(s);assert.equal(bagPlacesUsed(crafted),12);
 assert.equal(crafted.bag.torch_resin,5);assert.equal(crafted.bag.torch_ember,1);assert.equal(crafted.bag.charred_wood,1);
 for(const floor of [-1,0] as const){const atHome={...s,floor};assert.equal(craftTorch(atHome),atHome);}
 const fighting={...s,activeEnemyId:'x'};assert.equal(craftTorch(fighting),fighting);
 const linked=applyLinkedLaunch(createInitialGameState(1465,true),{ticketId:'q',companionId:'h',metallurgiaRara:false,tools:{}});
 linked.floor=3;linked.bag.ember_coal=2;linked.bag.charred_wood=2;
 const resultState=craftTorch(linked);resultState.mode='gameover';resultState.outcome='returned';
 const result=buildExpeditionResult(resultState)!;assert.equal(result.items?.torch_resin,undefined);assert.equal(result.items?.torch_ember,undefined);assert.equal(result.carried.bag.torch_ember,undefined);assert.equal(result.items?.ember_coal,undefined);assert.equal(result.carried.bag.charred_wood,undefined);
});
test('both frame pairs are transparent registered PNGs; 18 flame/spark cards animate without new meshes',()=>{
 for(const id of ['fire-guardian','fire-guardian-olda'])for(const pose of ['idle','attack']){
  const b=readFileSync(new URL('../assets/subterraneum/characters/'+id+'-'+pose+'.png',import.meta.url));
  assert.equal(b.readUInt32BE(16),156);assert.equal(b.readUInt32BE(20),184);assert.equal(b[25],6);
 }
 const atlas=new DungeonSpriteAtlas(),fire=new FireGuardianFlames(atlas);
 fire.update(0,'fire_guardian_olda',true,0,1.9,2.4,182/184);
 assert.equal(fire.mesh.count,18);const start=Array.from(fire.mesh.instanceMatrix.array);
 fire.update(.23,'fire_guardian_olda',true,0,1.9,2.4,182/184);
 assert.notDeepEqual(Array.from(fire.mesh.instanceMatrix.array),start);
 fire.update(.23,'fire_guardian_olda',true,1,1.9,2.4,182/184);
 assert.notDeepEqual(Array.from(fire.mesh.instanceMatrix.array),start);
 assert.ok(Array.from(fire.mesh.instanceMatrix.array).every(Number.isFinite));
 fire.update(.4,'fire_guardian',true,1,1.9,2.4,182/184,0);assert.equal(fire.mesh.visible,false);
 fire.dispose();atlas.dispose();
 assert.equal(enemySounds({sprite:'fire_guardian',floor:3}).alert,'torchIgnition');
 assert.equal(enemyWeaponImpact({sprite:'fire_guardian',floor:3},'heavy'),'bodyBluntClose');
});
