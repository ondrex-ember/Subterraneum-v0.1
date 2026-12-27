import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type {DungeonEnemy} from '../types';
import {isAnimalEnemy} from '../types';
import {createInitialGameState,moveParty,performCombatAction} from '../engine';
import {buildNativeGiantRatSprite,buildNativeGiantSnakeSprite,buildNativeGiantToadSprite} from '../nativePixelSprites';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {generateChunk} from './generateChunk';
import {ecologyAnchors,type EcologyKind} from './caveEcology';
import {CaveEcologyRenderer} from './caveEcologyRenderer';
import {chunkEnemies} from './populate';
import {caveChunk,CHUNK,VECTORS,tileIndex,chunkOf,localOf} from './coords';
import {saveExpeditionState,loadExpeditionState} from '../saveState';
import {syncWorldEnemies} from './worldStore';
import {worldLayout} from './worldLayout';
import {generatedAnimalLoot} from '../survivalRecipes';
const seed=1465;
test('ecology placement is deterministic, bounded, clear of loot, exclusive to procedural v2',()=>{
 const seen=new Set<EcologyKind>();
 for(let cy=-7;cy<=7;cy++)for(let cx=-7;cx<=7;cx++){
  const tiles=generateChunk(seed,2,cx,cy).tiles;
  const tileAt=(x:number,y:number)=>chunkOf(x)===cx&&chunkOf(y)===cy?tiles[tileIndex(localOf(x),localOf(y))]:{kind:'wall' as const};
  const get=(version:number)=>ecologyAnchors(seed,version,cx,cy,tileAt,()=>5);
  const a=get(2);assert.deepEqual(a,get(2));assert.equal(get(1).length,0);
  if(caveChunk(cx,cy)||['chapel','camp','forge'].includes(worldLayout(seed,cx,cy)))assert.equal(a.length,0);
  assert.ok(a.length<=30);assert.equal(new Set(a.map(e=>e.tx+','+e.ty)).size,a.length);
  for(const p of a){seen.add(p.kind);const t=tileAt(p.tx,p.ty);assert.equal(t.kind,'floor');assert.ok(!('loot' in t&&t.loot));assert.ok(!('note'in t&&t.note));assert.ok(p.x>0&&p.x<48&&p.z>0&&p.z<48);}
 }
 assert.deepEqual([...seen].sort(),['beetle','centipede','firefly','flower','frog','glow_mushroom','lichen','moss','mushroom','root','snake','spider']);
});
test('all fixed entrance chunks keep previous life only; generated scenes animate and do not mutate save or increase lights',()=>{
 const s=createInitialGameState(seed,true);s.floor=3;s.world.breached=true;s.x=7;s.y=26;
 const r=new CaveChunkRenderer(),snapshot=JSON.stringify(s);
 for(let i=0;i<9;i++)r.update(s,i/60);
 for(let cy=0;cy<=1;cy++)for(let cx=0;cx<=1;cx++){
  const n=r.root.getObjectByName('Cave '+cx+','+cy);
  if(n){assert.deepEqual(n.userData.ecology,[]);assert.ok(!n.getObjectByName('generated cave ecology'));}
 }
 assert.equal(JSON.stringify(s),snapshot);
 s.x=39;s.y=8; // Wet generated fissure
 for(let i=0;i<9;i++)r.update(s,i/60);
 const n=r.root.getObjectByName('Cave 2,0')!;
 assert.ok(n.userData.ecology.includes('frog'));assert.ok(n.userData.ecology.includes('firefly'));
 const group=n.getObjectByName('generated cave ecology')!;
 const dynamic=group.children.find(m=>m.name.startsWith('wildlife/')) as THREE.InstancedMesh;
 const before=Array.from(dynamic.instanceMatrix.array),lights=r.lights.length,state=JSON.stringify(s),built=r.diagnostics.meshBuilds;
 r.update(s,5);assert.notDeepEqual(Array.from(dynamic.instanceMatrix.array),before);
 assert.equal(r.diagnostics.meshBuilds,built);assert.equal(r.lights.length,lights);assert.equal(JSON.stringify(s),state);
 r.dispose();assert.equal(r.diagnostics.ecology,0);
});
test('ecology batches dispose and every animated instance has a finite transform',()=>{
 const r=new CaveEcologyRenderer(),g=new THREE.Group();
 const a:EcologyKind[]=['root','mushroom','glow_mushroom','flower','moss','lichen','firefly','frog','snake','spider','beetle','centipede'];
 const node=r.create(g,a.map((kind,i)=>({kind,x:i+3,y:kind==='root'?4:kind==='firefly'?1.5:.03,z:5,phase:i,angle:i,tx:i,ty:0})))!;
 assert.equal(node.count,12);
 const meshes=g.children[0].children as THREE.InstancedMesh[];
 for(const t of [0,.5,10,120]){
  node.update(t);assert.ok(meshes.every(m=>Array.from(m.instanceMatrix.array).every(Number.isFinite)));
 }
 node.dispose();assert.equal(g.children.length,0);r.dispose();
});
test('new animals avoid old guards and preserve fixed enemies, have separate IDs, no XP or money, limited fat loot and save defeats',()=>{
 const found=new Map<string,DungeonEnemy>();
 for(let cy=-8;cy<=8;cy++)for(let cx=-8;cx<=8;cx++){
  const c=generateChunk(seed,2,cx,cy);
  const e=chunkEnemies(seed,2,cx,cy,c.tiles);
  const animals=e.filter(f=>isAnimalEnemy(f.sprite)),old=e.filter(f=>!isAnimalEnemy(f.sprite)&&!f.id.startsWith('s:'));
  assert.ok(animals.length<=1);
  if(caveChunk(cx,cy)||worldLayout(seed,cx,cy)==='chapel')assert.equal(animals.length,0);
  for(const a of animals){
   assert.match(a.id,/^a:-?\d+,-?\d+:\d+$/);assert.equal(a.xpReward,0);assert.deepEqual(a.loot,generatedAnimalLoot(a.sprite));
   assert.equal(a.dnd.archetype,'beast');
   assert.ok(old.every(f=>Math.abs(f.x-a.x)+Math.abs(f.y-a.y)>=3));
   assert.ok(VECTORS.every(([dx,dy])=>c.tiles[tileIndex(localOf(a.x)+dx,localOf(a.y)+dy)].kind==='floor'));
   found.set(a.sprite,a);
  }
  assert.equal(chunkEnemies(seed,1,cx,cy,generateChunk(seed,1,cx,cy).tiles).some(f=>isAnimalEnemy(f.sprite)),false);
 }
 assert.equal(found.size,3);
 const storage=new Map<string,string>();
 (globalThis as any).window={localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)}};
 try{
  for(const a of found.values()){
   storage.clear();
   const s=createInitialGameState(seed,true);const fixed=s.enemies.filter(f=>f.floor!==3);s.floor=3;s.world.breached=true;s.x=a.x;s.y=a.y+1;s.dir=0;
   syncWorldEnemies(s);assert.deepEqual(s.enemies.filter(f=>f.floor!==3),fixed);
   const foe=s.enemies.find(f=>f.id===a.id)!;foe.hp=1;
   const engaged=moveParty(s,'forward',()=>20).state;assert.equal(engaged.activeEnemyId,a.id);
   const xp=[engaged.party.player.xp,engaged.party.havel.xp],bag=structuredClone(engaged.bag),grose=engaged.grose,containers=engaged.containers.length;
   // Choose the available attacker for this initiative.
   const killed=performCombatAction(engaged,'havel_strike',(sides:number)=>sides).state;
   assert.ok(killed.enemies.find(f=>f.id===a.id)?.defeated);
   assert.deepEqual([killed.party.player.xp,killed.party.havel.xp],xp);assert.deepEqual(killed.bag,bag);assert.equal(killed.grose,grose);assert.equal(killed.containers.length,containers+(generatedAnimalLoot(a.sprite).length?1:0));assert.ok(killed.world.defeated.includes(a.id));
   assert.ok(saveExpeditionState(killed));const reloaded=loadExpeditionState()!;assert.ok(reloaded.world.defeated.includes(a.id));assert.ok(!reloaded.enemies.some(f=>f.id===a.id&&!f.defeated));
  }
 }finally{delete (globalThis as any).window;}
});
test('three new original sprite frame sets have independent, grounded nonempty animation silhouettes',()=>{
 for(const make of [buildNativeGiantRatSprite,buildNativeGiantSnakeSprite,buildNativeGiantToadSprite]){
  const sprite=make();assert.equal(sprite.frames?.length,4);assert.ok(sprite.footBottomY>sprite.h*.7);
  for(const f of sprite.frames!){assert.equal(f.length,sprite.w*sprite.h);assert.ok(f.filter(Boolean).length>600);assert.ok(f.filter(Boolean).length<f.length*.75);}
  assert.notDeepEqual(sprite.frames![0],sprite.frames![2]);
 }
});
