import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {generateChunk} from './world/generateChunk';
import {chunkEnemies} from './world/populate';
import {getChunk,syncWorldEnemies,generatedEnemyOrigin} from './world/worldStore';
import {nestEnemies,planSpiderNest,isSpider,inSpiderNest,spiderEnemy,sameBrood,linkStaticSpiders} from './spiderNest';
import {advanceEnemyExploration,provokeSpiderBrood,spiderRound,campThreats,approachCamp,markEnemyEngaged} from './enemyRoaming';
import {createInitialGameState,moveParty,performCombatAction} from './engine';
import {combatSoundTrace} from './audio/combatTrace';
import {actorContactCues,deriveAudioCues} from './audio/events';
import {saveExpeditionState,loadExpeditionState} from './saveState';
import {SpiderModel,SpiderLocomotion,spiderStanding} from './spiderModel';
import {createSpiderWeb} from './spiderWeb';
import {createEnemyPreset} from './enemyCatalog';
import {validateCaveRoom,type CaveRoomBlueprint} from './mapBlueprints';
import type {DungeonEnemy,DungeonTile,GameState,SpiderBrood} from './types';
const dry=Array.from({length:256},(_,i):DungeonTile=>({kind:i%16===0||i%16===15||i<16||i>=240?'wall':'floor'}));
test('Aranea: first dome has 2–6 young, deterministic IDs, dry cells, no collisions, no alteration of v1',()=>{
 for(let seed=1;seed<=80;seed++){
  const c=generateChunk(seed,2,0,-1),all=chunkEnemies(seed,2,0,-1,c.tiles);
  const spider=all.filter(e=>isSpider(e.sprite)),mother=spider.find(e=>e.sprite==='spider_mother')!;
  assert.ok(mother);assert.ok(spider.length>=3&&spider.length<=7);assert.equal(spider.filter(e=>e.sprite==='spider_mother').length,1);
  assert.deepEqual(all,chunkEnemies(seed,2,0,-1,c.tiles));assert.equal(new Set(all.map(e=>e.x+','+e.y)).size,all.length);
  for(const s of spider){assert.ok(inSpiderNest(s,mother.spiderBrood!));assert.equal(s.spiderBrood?.id,mother.id);assert.equal(s.xpReward,0);assert.deepEqual(s.loot,[]);assert.deepEqual(generatedEnemyOrigin(s.id),{x:s.x,y:s.y});assert.equal(c.tiles[(s.y+16)*16+s.x].kind,'floor');}
  assert.ok(!chunkEnemies(seed,1,0,-1,generateChunk(seed,1,0,-1).tiles).some(e=>isSpider(e.sprite)));
 }
});
test('Aranea: editor anchor, requested brood, invalid placement and static presets',()=>{
 const plan=planSpiderNest(1465,dry,[],{x:3,y:3,young:6})!;
 assert.equal(plan.young.length,6);assert.deepEqual(plan.mother,{x:3,y:3});
 assert.equal(planSpiderNest(1465,dry,[],{x:0,y:0,young:6}),undefined);
 const es=nestEnemies(1465,0,0,dry,[],{x:3,y:3,young:4},2);assert.equal(es.length,5);
 const m=createEnemyPreset('spider_mother',2,5,5,'1'),a=createEnemyPreset('spiderling',2,6,5,'2');
 assert.equal(linkStaticSpiders([m,a])[1].spiderBrood?.id,m.id);
 const room:CaveRoomBlueprint={id:'test',name:'test',anchor:[8,8],note:{title:'test',body:''},rows:Array.from({length:16},(_,y)=>dry.slice(y*16,y*16+16).map(t=>t.kind==='wall'?'#':'.').join('')),spiderNest:{x:3,y:3,young:5}};
 assert.ok(!validateCaveRoom(room).issues.some(i=>i.severity==='error'));room.spiderNest={x:0,y:0,young:5};assert.ok(validateCaveRoom(room).issues.some(i=>i.severity==='error'));
});
function fixture():{s:GameState;mother:DungeonEnemy;young:DungeonEnemy[]}{
 const s=createInitialGameState(1465,true);s.floor=1;s.x=5;s.y=5;s.dir=0;
 const f=s.floors[1];f.tiles=f.tiles.map((row,y)=>row.map((_,x)=>({kind:x===0||y===0||x===f.width-1||y===f.height-1?'wall':'floor'})));
 const b:SpiderBrood={id:'mother',homeX:5,homeY:7,x0:2,y0:2};
 const mother=spiderEnemy('spider_mother','mother',1,5,7,b);
 const young=[spiderEnemy('spiderling','a',1,5,4,b),spiderEnemy('spiderling','b',1,4,5,b),spiderEnemy('spiderling','c',1,7,5,b),spiderEnemy('spiderling','d',1,6,6,b)];
 s.enemies=[mother,...young];s.containers=[];return {s,mother,young};
}
test('Aranea: mother stays anchored under brood alarm, ranged provocation and camp routes; young flank without overlap',()=>{
 const {s,mother,young}=fixture();
 assert.equal(provokeSpiderBrood(s,young[0]),true);assert.equal(mother.roam?.spiderAngry,true);assert.equal(provokeSpiderBrood(s,young[0]),false);
 for(let i=0;i<12;i++){s.steps++;advanceEnemyExploration(s,i%2?'step':'shot',mother.id);assert.deepEqual([mother.x,mother.y],[5,7]);assert.equal(new Set(s.enemies.map(e=>e.x+','+e.y)).size,s.enemies.length);}
 assert.ok(!campThreats(s).some(e=>e.enemyId===mother.id));assert.equal(approachCamp(s,{enemyId:mother.id,path:[{x:5,y:6}]}),undefined);
 assert.ok(young.some(e=>Math.abs(e.x-s.x)+Math.abs(e.y-s.y)===1));
});
test('Aranea: actual combat uses additional nearby attackers, new arrivals wait, and support audio is real',()=>{
 const {s,mother,young}=fixture();young[0].hp=young[0].maxHp=40;
 const active=moveParty(s,'forward',()=>20).state;assert.equal(active.activeEnemyId,'a');
 // Set safe, deterministic test party and active round; actual combat action triggers the engine.
 active.party.player.hp=50;active.party.havel.hp=50;
 const a=active.enemies.find(e=>e.id==='a')!;markEnemyEngaged(active,a);
 active.actedThisRound={player:true,havel:false};
 const result=performCombatAction(active,'havel_strike',(sides:number)=>sides===20?12:1).state;
 const trace=combatSoundTrace(result);
 assert.ok(trace.enemyAttack);assert.ok(trace.spiderSupport?.some(t=>t.enemy.id==='b'));assert.ok(!trace.spiderSupport?.some(t=>t.enemy.id==='c'));
 assert.ok(trace.spiderSupport!.length<=2);assert.ok(result.enemies.find(e=>e.id===mother.id)?.roam?.spiderAngry);
 const cues=deriveAudioCues(active,result,{kind:'combat',action:'havel_strike',result:'hit'},new Set(['a','b','c','d','mother']));
 assert.ok(cues.some(c=>c.id==='spiderStrike'));assert.ok(cues.some(c=>c.position?.x===4&&c.position?.y===5&&c.id==='spiderStrike'));
 assert.deepEqual([result.enemies.find(e=>e.id==='mother')!.x,result.enemies.find(e=>e.id==='mother')!.y],[5,7]);
});
test('Aranea: sparse anger, HP and dead IDs survive reload and chunk streaming',()=>{
 const storage=new Map<string,string>();(globalThis as any).window={localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)}};
 try{
  const s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.x=8;s.y=-8;syncWorldEnemies(s);
  const m=s.enemies.find(e=>e.sprite==='spider_mother'&&e.id.startsWith('s:0,-1:'))!;
  const a=s.enemies.find(e=>e.sprite==='spiderling'&&sameBrood(e,m))!;
  a.hp=3;provokeSpiderBrood(s,a);
  const killed=s.enemies.find(e=>e.sprite==='spiderling'&&sameBrood(e,m)&&e.id!==a.id)!;killed.defeated=true;s.world.defeated.push(killed.id);
  s.x=160;s.y=160;syncWorldEnemies(s);s.x=8;s.y=-8;syncWorldEnemies(s);
  assert.equal(s.enemies.find(e=>e.id===m.id)?.roam?.spiderAngry,true);assert.equal(s.enemies.find(e=>e.id===a.id)?.hp,3);assert.ok(!s.enemies.some(e=>e.id===killed.id&&!e.defeated));
  assert.equal(saveExpeditionState(s),true);const loaded=loadExpeditionState()!;assert.ok(loaded);assert.equal(loaded.enemies.find(e=>e.id===m.id)?.roam?.spiderAngry,true);assert.equal(loaded.enemies.find(e=>e.id===a.id)?.hp,3);
 }finally{delete (globalThis as any).window;}
});
test('Aranea: genuine instanced 3D legs, body, pixel textures and planted gait, stable turn and strike',()=>{
 for(const mother of [true,false]){
  const m=new SpiderModel(mother,mother?'queen':'baby'),scale=m.scale,geo=new THREE.Box3().setFromObject(m.root),size=geo.getSize(new THREE.Vector3());
  assert.ok(size.x>2.3*scale&&size.x<3*scale);assert.ok(size.y>.7*scale&&size.z>1.8*scale);
  let batches=0,tri=0;m.root.traverse(o=>{if(o instanceof THREE.InstancedMesh){batches++;assert.equal(o.count,8);}if(o instanceof THREE.Mesh){tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof THREE.InstancedMesh?o.count:1);}});
  assert.equal(batches,6);assert.ok(tri>1000&&tri<16000);
  const gait=new SpiderLocomotion('test',scale);gait.update(0,0,0,0);let last=gait.update(.01,0,3,0);
  let events=0;
  for(let i=1;i<200;i++){const g=gait.update(.01+i*.02,0,3,0);if(g.motion!=='idle'&&last.motion===g.motion&&last.pair===g.pair){const planted=g.feet.filter((q,j)=>q.lift===0&&last.feet[j].lift===0&&q.x===last.feet[j].x&&q.z===last.feet[j].z);assert.ok(planted.length>=4);}
   events+=gait.drainContacts().length;last=g;}
  assert.equal(last.motion,'idle');assert.equal(last.z,3);assert.ok(events>=18);
  const a=spiderStanding(0,0,0,scale);m.pose({ground:a,time:0,attackElapsed:-1,windup:0,blocked:false,unbalanced:false,wounded:false,hit:0});
  const idle=new THREE.Box3().setFromObject(m.root);m.pose({ground:a,time:.38,attackElapsed:.38,attackKind:'heavy',windup:0,blocked:false,unbalanced:false,wounded:false,hit:0});assert.ok(new THREE.Box3().setFromObject(m.root).max.z>idle.max.z+.1*scale);
  m.dispose();
 }
});
test('Aranea: visible woven 8x8 silk, egg sacs and bounded spatial leg clips',()=>{
 const [m]=nestEnemies(1465,0,0,dry,[],{x:3,y:3,young:4});
 const web=createSpiderWeb(m.spiderBrood!,(x,y)=>dry[y*16+x]);assert.equal(web.group.userData.size,8);assert.ok(web.group.userData.webPatches>8);assert.ok(web.group.children.length>8);web.dispose();
 const {s,young}=fixture(),c=actorContactCues(s,[{enemyId:young[0].id,x:(young[0].x+.5)*3,z:(young[0].y+.5)*3,kind:'spider',motion:'walk'}]);assert.equal(c[0].id,'spiderTarsus');
});

test('Aranea Lux: calibrated reflective albedo, readable joints and no self-light in darkness',()=>{
 for(const mother of [true,false]){
  const m=new SpiderModel(mother,'lux');const mats=new Set<THREE.MeshStandardMaterial>();
  m.root.traverse(o=>{
   assert.ok(!(o instanceof THREE.Light),'spider must not illuminate the cave');
   if(o instanceof THREE.Mesh)for(const mat of Array.isArray(o.material)?o.material:[o.material]){
    assert.ok(mat instanceof THREE.MeshStandardMaterial);mats.add(mat);
   }
  });
  assert.ok(mats.size>=8);let mapped=0;
  for(const mat of mats){
   assert.equal(mat.emissiveIntensity,0);assert.equal(mat.emissive.getHex(),0);
   assert.equal(mat.metalness,0);assert.equal(mat.roughness,1);
   const shader={fragmentShader:'#include <lights_fragment_end>'};
   mat.onBeforeCompile(shader as Parameters<typeof mat.onBeforeCompile>[0],null as unknown as THREE.WebGLRenderer);
   assert.equal(shader.fragmentShader.match(/directDiffuse \*= /g)?.length,1);
   assert.ok(shader.fragmentShader.includes(mother?'directDiffuse *= 1.32':'directDiffuse *= 1.75'));
   assert.ok(shader.fragmentShader.includes('directSpecular = vec3(0.0)'));
   if(mat.map){
    mapped++;
    assert.equal(mat.map.colorSpace,THREE.SRGBColorSpace);assert.equal(mat.map.magFilter,THREE.NearestFilter);
    // Linear color tints must not multiply away the already-dark albedo.
    assert.ok(Math.min(mat.color.r,mat.color.g,mat.color.b)>.27);
    const data=(mat.map.image as {data:Uint8Array}).data;
    let sum=0;for(let i=0;i<data.length;i+=4)sum+=data[i];
    assert.ok(sum/(data.length/4)>70&&sum/(data.length/4)<130);
   }
  }
  assert.equal(mapped,3);
  m.appearance(new THREE.Color(0xffffff),new THREE.Color(0xffffff),3);
  assert.ok([...mats].every(mat=>mat.emissiveIntensity===0));m.dispose();
 }
});
