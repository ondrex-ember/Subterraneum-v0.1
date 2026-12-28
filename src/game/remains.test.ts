import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInitialGameState,grantEnemyResolutionRewards} from './engine';
import {leaveRemains,remainsHere,REMAINS_LIMIT} from './remains';
import {readExpedition,serializeExpedition} from './saveState';
import {createDeath,disposeDeath,updateDeath,SETTLED,type FallingModel} from './remainsView';
import {deathFade,deathKind,DEATH_TIMING} from './deathTiming';
import {CaveCreatureModel} from './caveCreatureModel';
import {SmugglerVitModel} from './smugglerVitModel';
import {WolfModel} from './wolfModel';
import {WraithModel} from './wraithModel';
import {SpiderModel} from './spiderModel';
import type {DungeonEnemy,GameState} from './types';

const start=()=>{const s=createInitialGameState(1465,true);s.mode='playing';return s;};
function caveState():{s:GameState;foe:DungeonEnemy}{
 const s=start();s.floor=3;s.x=2;s.y=3;s.world.breached=true;s.expeditionStarted=true;
 const foe:DungeonEnemy={...structuredClone(s.enemies.find(e=>e.sprite==='wolf')!),id:'w:0,0:0',floor:3,x:2,y:1,defeated:false,training:undefined};
 s.enemies.push(foe);return{s,foe};
}

test('the killed leave a body facing the party; those who yield or flee leave none',()=>{
 const s=start(),[a,b,c]=s.enemies.filter(e=>e.floor!==3&&!e.training);
 s.floor=a.floor;b.floor=a.floor;c.floor=a.floor;s.x=a.x+2;s.y=a.y;
 assert.deepEqual(remainsHere(s),[]);
 grantEnemyResolutionRewards(s,a,'killed');grantEnemyResolutionRewards(s,b,'spared');grantEnemyResolutionRewards(s,c,'fled');
 assert.deepEqual(remainsHere(s).map(r=>r.id),[a.id]);
 assert.equal(a.fallYaw,1.57);assert.equal(s.world.remains,undefined,'static floors keep their dead in enemies');
 // An older game has no record of how he fell; the body still lies, always the same way.
 delete a.fallYaw;const once=remainsHere(s)[0].yaw;
 assert.ok(Number.isFinite(once));assert.equal(remainsHere(s)[0].yaw,once);
});

test('a body in the cave survives saving, although the defeated enemy does not',()=>{
 const {s,foe}=caveState();
 grantEnemyResolutionRewards(s,foe,'killed');
 assert.equal(s.world.remains?.length,1);
 const loaded=readExpedition(serializeExpedition(s));
 assert.ok(!loaded.enemies.some(e=>e.id===foe.id));
 assert.deepEqual(remainsHere(loaded).map(r=>[r.id,r.sprite,r.x,r.y,r.floor]),[[foe.id,'wolf',2,1,3]]);
 loaded.floor=1;assert.ok(!remainsHere(loaded).some(r=>r.id===foe.id),'only on its own floor');
});

test('a damaged note of remains is passed over and never spoils a save; spiders and old ones are dropped',()=>{
 const {s}=caveState();
 s.world.remains=[null,{id:7},{id:'w:1,1:0',sprite:'dragon',x:1,y:1},{id:'w:1,1:1',sprite:'wolf',x:1.5,y:1}] as any;
 assert.deepEqual(remainsHere(s),[]);
 assert.deepEqual(remainsHere(readExpedition(serializeExpedition(s))),[]);
 s.world.remains=undefined;
 const spider={...structuredClone(s.enemies[0]),id:'s:0,0:0',floor:3 as const,sprite:'spiderling' as const};
 leaveRemains(s,spider);assert.equal(s.world.remains,undefined);
 for(let i=0;i<REMAINS_LIMIT+5;i++)leaveRemains(s,{...spider,id:`w:${i},0:0`,sprite:'wolf'});
 assert.equal(s.world.remains!.length,REMAINS_LIMIT);assert.equal(s.world.remains![0].id,'w:5,0:0');
});

const paint=(w:number,h:number)=>new THREE.DataTexture(new Uint8Array(w*h*4).fill(120),w,h);
type Figure=FallingModel&{dispose():void};
const FIGURES:[string,DungeonEnemy['sprite'],number,()=>Figure][]=[
 ['smuggler','smuggler',1,()=>new SmugglerVitModel(paint(336,390))],
 ['miner','smuggler',3,()=>new CaveCreatureModel('miner',paint(108,142),'m')],
 ['cave dog','wolf',3,()=>new CaveCreatureModel('cave_dog',paint(138,116),'d')],
 ['wolf','wolf',1,()=>new WolfModel(paint(378,264),'w')],
 ['rat','giant_rat',1,()=>new CaveCreatureModel('giant_rat',paint(132,98),'r')],
 ['toad','giant_toad',1,()=>new CaveCreatureModel('giant_toad',paint(140,96),'t')],
 ['snake','giant_snake',1,()=>new CaveCreatureModel('giant_snake',paint(128,100),'s')],
 ['spider','spider_mother',1,()=>new SpiderModel(true,'m')],
 ['wraith','wraith',1,()=>new WraithModel(paint(336,390),'g')],
 ['cave wraith','wraith',3,()=>new CaveCreatureModel('miner_wraith',paint(126,142),'h')],
 ['guardian','fire_guardian',3,()=>new CaveCreatureModel('fire_guardian',paint(156,184),'f')],
];
/** Height and floor footprint of what is still drawn. */
function outline(figure:THREE.Object3D){
 figure.updateMatrixWorld(true);const box=new THREE.Box3(),part=new THREE.Box3();
 figure.traverseVisible(o=>{const m=o as THREE.Mesh&{isInstancedMesh?:boolean;boundingBox?:THREE.Box3;computeBoundingBox?():void};
  if(!m.isMesh)return;
  if(m.isInstancedMesh){m.computeBoundingBox!();part.copy(m.boundingBox!);}else{m.geometry.computeBoundingBox();part.copy(m.geometry.boundingBox!);}
  box.union(part.applyMatrix4(m.matrixWorld));});
 return box;
}
for(const [name,sprite,floor,make] of FIGURES)test(`${name}: falls, comes to rest low, and a loaded game shows the same`,()=>{
 const r={id:'x',sprite,floor:floor as 1|3,x:0,y:0,yaw:0},from=new THREE.Vector3(1.5,0,1.5);
 const lay=(staged:boolean)=>{
  const group=new THREE.Group(),model=make(),shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({transparent:true}));
  group.add(model.root,shadow);group.position.copy(from);
  const death=createDeath(group,r,staged?10:SETTLED,from,.135);
  const end=DEATH_TIMING[death.kind].end;
  if(staged)for(let t=10;t<=10+end+.4;t+=1/30)updateDeath(death,group,model,shadow,t);
  else updateDeath(death,group,model,shadow,20);
  const box=outline(model.root);
  return{group,model,death,box,shadow};
 };
 const a=lay(true),b=lay(false);
 const kind=deathKind(r);
 if(kind==='wraith'){
  assert.equal(deathFade(kind,1),0);assert.equal(a.model.root.visible,false);assert.ok(a.death.left);
 }else{
  assert.ok(!a.box.isEmpty());
  for(const v of [...a.box.min.toArray(),...a.box.max.toArray()])assert.ok(Number.isFinite(v));
  // On the floor, not in it and not above it. (These are the built figures; no model files here.)
  assert.ok(a.box.min.y>-.35&&a.box.min.y<.15,`rests at ${a.box.min.y.toFixed(2)}`);
  if(kind==='smuggler'||kind==='miner'||kind==='guardian')assert.ok(a.box.max.y<.95,`still ${a.box.max.y.toFixed(2)} high`);
  assert.ok(a.box.min.distanceTo(b.box.min)<.08&&a.box.max.distanceTo(b.box.max)<.08,
   `staged ${a.box.min.toArray().map(v=>v.toFixed(2))}/${a.box.max.toArray().map(v=>v.toFixed(2))} loaded ${b.box.min.toArray().map(v=>v.toFixed(2))}/${b.box.max.toArray().map(v=>v.toFixed(2))}`);
 }
 assert.equal(a.death.left!==undefined,kind==='guardian'||kind==='wraith');
 assert.ok(a.group.position.distanceTo(new THREE.Vector3(1.5,0,1.5))<1e-6,'he lies on his own tile');
 for(const x of [a,b]){disposeDeath(x.death);x.model.dispose();}
});
