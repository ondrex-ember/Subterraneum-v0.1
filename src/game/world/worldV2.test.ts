import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {generateChunk,GENERATOR_VERSION} from './generateChunk';
import {worldLayout,ROOM_LAYOUTS,roomAnchor,ROOM_NOTES} from './worldLayout';
import {CHUNK,tileIndex,caveChunk} from './coords';
import {chunkEnemies,WORLD_LOOT_CAP} from './populate';
import {generatedAnimalLoot} from '../survivalRecipes';
import {createInitialGameState} from '../engine';
import {getChunk,patchTile,syncWorldEnemies,markDefeated,clearChunkCache,getTile} from './worldStore';
import {saveExpeditionState,loadExpeditionState,STORAGE_KEY} from '../saveState';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {CaveLifeRenderer} from './caveLife';
const seed=1465;
test('published v1 chunks and enemy placements stay byte-for-byte unchanged',()=>{
 const fixtures=[
  [1465,-7,8,'db526adce318d82497f8b8f1ef848e553df951f2064642c38afa03866a3a8e03'],
  [42,4,-3,'09bdec3cab99c8456622a55781f312435c8937b303d82f7ffbc9f22ce6fda9ab'],
  [1465,0,1,'5eca3401017aa1be4ec862f8e201c0d1e965988d828b78a3e81d8d08ef2883dc'],
  [1234,100,-101,'750c473aada45a9e8c755b56e58f7877ef5395442ce1179125e37c59c83bf325'],
  [0,-1,0,'6813084deaecb4040ba9090d1588c34eeffcbe888d863940653af1e7c79fd8dc'],
 ] as const;
 for(const [s,x,y,hash] of fixtures){const c=generateChunk(s,1,x,y);assert.equal(createHash('sha256').update(JSON.stringify([c,chunkEnemies(s,1,x,y,c.tiles)])).digest('hex'),hash);}
});
test('new expedition chooses version 2; v2 is deterministic across visit order and retains the authored entrance',()=>{
 assert.equal(GENERATOR_VERSION,2);assert.equal(createInitialGameState(seed,true).world.generatorVersion,2);
 const a=generateChunk(seed,2,-7,8);generateChunk(seed,2,100,100);generateChunk(seed,1,-7,8);
 assert.deepEqual(generateChunk(seed,2,-7,8),a);
 assert.notDeepEqual(generateChunk(seed+1,2,-7,8).tiles,a.tiles);
 assert.notDeepEqual(generateChunk(seed,1,-7,8).tiles,a.tiles);
 for(let y=0;y<2;y++)for(let x=0;x<2;x++)assert.deepEqual(generateChunk(seed,1,x,y),generateChunk(seed,2,x,y));
});
test('five authored landmarks and three first exit topologies are discoverable; landmark notes and water exist',()=>{
 assert.equal(worldLayout(seed,0,-1),'dome');assert.equal(worldLayout(seed,2,0),'fissure');assert.equal(worldLayout(seed,1,2),'mine');
 const rooms=[[0,-2,'camp'],[1,-1,'chapel'],[2,2,'ossuary'],[3,0,'cistern'],[1,3,'forge']] as const;
 assert.deepEqual(rooms.map(r=>r[2]).sort(),[...ROOM_LAYOUTS].sort());
 for(const [x,y,l] of rooms){
  assert.equal(worldLayout(seed,x,y),l);const c=generateChunk(seed,2,x,y);
  const a=c.tiles[tileIndex(...roomAnchor(l))];assert.equal(a.kind,'inscription');assert.deepEqual(a.note,ROOM_NOTES[l]);
  if(l==='cistern')assert.ok(c.tiles.filter(t=>t.kind==='water').length>10);
 }
});
test('version 2 habitats preserve previous enemy archetypes and add animals without XP or money',()=>{
 const sprites=new Set<string>();let camp=0;
 for(let y=-12;y<=12;y++)for(let x=-12;x<=12;x++){
  const c=generateChunk(seed,2,x,y),e=chunkEnemies(seed,2,x,y,c.tiles);
  assert.deepEqual(e,chunkEnemies(seed,2,x,y,c.tiles));
  if(!caveChunk(x,y)&&worldLayout(seed,x,y)==='chapel')assert.equal(e.length,0);
  if(!caveChunk(x,y)&&worldLayout(seed,x,y)==='camp')camp+=e.length;
  for(const enemy of e){sprites.add(enemy.sprite);if(enemy.sprite==='fire_guardian'){assert.equal(worldLayout(seed,x,y),'forge');assert.deepEqual(enemy.loot,[{item:'ember_coal',amount:1},{item:'charred_wood',amount:1}]);}else assert.deepEqual(enemy.loot,generatedAnimalLoot(enemy.sprite));assert.match(enemy.id,/^[wafsgm]:-?\d+,-?\d+:\d+$/);if(enemy.id.startsWith('a:')||enemy.id.startsWith('s:'))assert.equal(enemy.xpReward,0);assert.equal(enemy.floor,3);}
  for(const t of c.tiles)if(t.loot)for(const item of t.loot.items)assert.ok(['torch_resin','bandage','bread'].includes(item.item));
 }
 assert.deepEqual([...sprites].sort(),['fire_guardian','giant_fly','giant_rat','giant_snake','giant_toad','smuggler','spider_mother','spiderling','stone_giant','wolf','wraith']);assert.ok(camp>0);assert.equal(WORLD_LOOT_CAP,8);
});
test('old version 1 saves stay version 1 with sparse patches, defeated enemy and exact map after reload; v2 persists too',()=>{
 const store=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}};
 try{
  for(const version of [1,2]){
   store.clear();const s=createInitialGameState(seed,true);s.world.generatorVersion=version;
   // a version 1 world never had fires, not even the camp by the pool
   if(version===1)delete s.world.fires;
   s.world.breached=true;s.floor=3;
   const c=getChunk(s.world,-4,-4),i=c.tiles.findIndex(t=>t.kind==='floor');
   s.x=-4*CHUNK+i%CHUNK;s.y=-4*CHUNK+(i/CHUNK|0);patchTile(s,s.x,s.y,{chalkMark:true});
   syncWorldEnemies(s);const foe=s.enemies.find(e=>e.floor===3);assert.ok(foe);foe.defeated=true;markDefeated(s,foe);
   assert.ok(saveExpeditionState(s));const original=store.get(STORAGE_KEY)!;assert.equal(JSON.parse(original).world.generatorVersion,version);
   clearChunkCache();const restored=loadExpeditionState()!;assert.equal(restored.world.generatorVersion,version);
   assert.deepEqual(restored.world,s.world);assert.equal(getTile(restored,s.x,s.y)?.chalkMark,true);
   assert.deepEqual(getChunk(restored.world,-4,-4),c);assert.ok(!restored.enemies.some(e=>e.id===foe.id&&!e.defeated));
  }
 }finally{delete (globalThis as any).window;}
});
test('animated bats, rats, drops and flames reuse shared instances without changing simulation state',()=>{
 const renderer=new CaveLifeRenderer(),group=new THREE.Group(),life=renderer.create(group,[
  {kind:'bat',x:3,y:2.9,z:3,phase:1},{kind:'rat',x:4,y:.1,z:5,phase:2},{kind:'drip',x:5,y:3,z:6,phase:3},{kind:'fire',x:5,y:.15,z:5,phase:4}
 ])!;
 assert.equal(life.count,4);
 const instances=group.children as THREE.InstancedMesh[],before=instances.map(m=>Array.from(m.instanceMatrix.array));
 life.update(.38);assert.equal(group.children.length,instances.length);for(let i=0;i<instances.length;i++)assert.notDeepEqual(Array.from(instances[i].instanceMatrix.array),before[i]);
 life.dispose();assert.equal(group.children.length,0);renderer.dispose();
 const s=createInitialGameState(seed,true);s.floor=3;s.world.breached=true;s.x=7;s.y=26;
 const r=new CaveChunkRenderer(),snapshot=JSON.stringify(s);for(let i=0;i<9;i++)r.update(s,i/60);
 const entry=r.root.getObjectByName('Cave 0,1')!;
 assert.ok(entry.getObjectByName('live campfire'));assert.ok(entry.getObjectByName('flying bat wings'));
 const n=r.diagnostics.meshBuilds;for(let i=0;i<20;i++)r.update(s,i/30);
 assert.equal(r.diagnostics.meshBuilds,n);assert.equal(JSON.stringify(s),snapshot);assert.ok(r.diagnostics.ambientLife>0);
 r.dispose();assert.equal(r.diagnostics.ambientLife,0);
});
test('room scenes use the intended landmark dressing, and visual v2 dome is taller than v1',()=>{
 const s=createInitialGameState(seed,true);s.floor=3;s.world.breached=true;
 const r=new CaveChunkRenderer();
 for(const [cx,cy,l] of [[0,-2,'camp'],[1,-1,'chapel'],[2,2,'ossuary'],[3,0,'cistern'],[1,3,'forge']] as const){
  s.x=cx*16+7;s.y=cy*16+7;r.update(s,1);
  const g=r.root.getObjectByName('Cave '+cx+','+cy)!;assert.equal(g.userData.layout,l);
  if(l==='camp'||l==='forge')assert.ok(g.getObjectByName('live campfire'));
  if(l==='cistern')assert.ok(g.userData.waterVertices>0);
  if(l==='chapel'||l==='ossuary')assert.ok(g.getObjectByName('waymarks'));
 }
 s.x=7;s.y=-8;r.update(s,1);const g=r.root.getObjectByName('Cave 0,-1')!;
 const mesh=g.getObjectByName('merged cave rock') as THREE.Mesh;mesh.geometry.computeBoundingBox();assert.ok(mesh.geometry.boundingBox!.max.y>8);
 r.dispose();
});
