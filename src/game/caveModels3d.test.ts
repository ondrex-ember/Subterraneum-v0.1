import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CaveCreatureModel,CAVE_MODEL_ARTS} from './caveCreatureModel';
import {WolfLocomotion,WOLF_PAWS,WraithLocomotion} from './bestiaryLocomotion';
import {VitLocomotion} from './vitLocomotion';
import {SpiderLocomotion} from './spiderModel';
import {CaveFaunaModels,type FaunaKind} from './world/caveFaunaModels';
import {deriveAudioCues,deriveEnemyRetreatCues,actorContactCues} from './audio/events';
import {enemyRetreatSound} from './audio/enemySounds';
import {createInitialGameState} from './engine';
const wh=[[138,116],[132,98],[128,100],[140,96],[108,142],[126,142],[156,184],[156,184]];
const tex=(w:number,h:number)=>{const a=new Uint8Array(w*h*4);for(let i=0;i<a.length;i+=4){a[i]=80+i%65;a[i+1]=68;a[i+2]=56;a[i+3]=255;}return new THREE.DataTexture(a,w,h);};
const idle={time:0,attackElapsed:Infinity,blocked:false,windup:0,wounded:false,unbalanced:false,hit:0};
test('all eight cave paintings produce real volumes, animated anatomy, contact events and bounded geometry',()=>{
 for(const [i,art] of CAVE_MODEL_ARTS.entries()){
  const m=new CaveCreatureModel(art,tex(...wh[i] as [number,number]),art),box=new THREE.Box3().setFromObject(m.root);
  assert.ok(box.max.z-box.min.z>.34,art);assert.ok(box.max.x-box.min.x>.28,art);
  let faces=0,meshes=0;m.root.traverse(o=>{if((o as THREE.Mesh).isMesh){const g=(o as THREE.Mesh).geometry;assert.ok(g.getAttribute('position').count>=3);faces+=(g.index?.count??g.getAttribute('position').count)/3;meshes++;}});
  assert.ok(meshes>=6&&faces<12000,art+': '+faces);
  m.advance(0,0,0,0,false,true);let n=0;
  for(let f=1;f<=120;f++){const ground=m.advance(f/60,0,f*.02,0,true,true);m.pose({...idle,time:f/60,ground});assert.ok(Number.isFinite(ground.phase));n+=m.locomotion.drainContacts().length;}
  assert.ok(n>=2,art);
  m.root.updateMatrixWorld(true);const before=m.root.getObjectByName('body / centre of mass')!.position.z;
  m.pose({...idle,attackElapsed:.26,attackKind:'heavy'});assert.ok(m.root.getObjectByName('body / centre of mass')!.position.z>before+.1);
  m.root.updateMatrixWorld(true);m.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),art));
  m.fall(.8);m.dispose();m.dispose();
 }
});
test('realtime wolf gait holds each supporting diagonal pair at a fixed world position and audibly lands',()=>{
 const m=new WolfLocomotion();let g=m.updateContinuous(0,0,0,0),contacts=0,raised=0;
 for(let f=1;f<=150;f++){const prev=g;g=m.updateContinuous(f/60,0,f*.018,0);
  if(g.motion==='walk'&&prev.motion==='walk'&&g.pair===prev.pair&&prev.phase<1){const support=g.pair===0?[1,2]:[0,3];for(const k of support)assert.deepEqual(g.paws[k],prev.paws[k]);}
  if(g.paws.some(p=>p.lift>.03))raised++;contacts+=m.drainContacts().length;
 }
 assert.ok(raised>90&&contacts>=12);
 for(let f=151;f<=270;f++)g=m.updateContinuous(f/60,0,150*.018,Math.PI/2);
 assert.equal(g.motion,'idle');assert.ok(Math.abs(g.yaw-Math.PI/2)<.01);
 WOLF_PAWS.forEach((p,i)=>{assert.ok(Math.abs(g.paws[i].x-p.z)<.06);assert.ok(Math.abs(g.paws[i].z-(g.z-p.x))<.06);});
});
test('Vít, spider and wraith animate fractional realtime positions too',()=>{
 const vit=new VitLocomotion(),spider=new SpiderLocomotion('s',.42),ghost=new WraithLocomotion('g');let n=0,legs=0,glides=0;
 for(let i=0;i<150;i++){const t=i/60,x=i*.012;vit.updateContinuous(t,x,0,Math.PI/2);spider.updateContinuous(t,x,0,Math.PI/2);ghost.updateContinuous(t,x,0,Math.PI/2);n+=vit.drainFootfalls().length;legs+=spider.drainContacts().length;glides+=ghost.drainContacts().length;}
 assert.ok(n>=3&&legs>=6&&glides>=1);
});
test('decorative fauna use bounded instanced volumes with finite animation transforms',()=>{
 const f=new CaveFaunaModels(),g=new THREE.Group(),kinds:FaunaKind[]=['rat','frog','snake','spider','beetle','centipede'];
 const node=f.create(g,kinds.map((kind,i)=>({kind,x:i+1,y:.03,z:1,phase:i})));
 assert.equal(g.children.length,kinds.length);
 const meshes=g.children as THREE.InstancedMesh[],before=meshes.map(m=>Array.from(m.instanceMatrix.array));
 node.update(.713);for(const [i,m] of meshes.entries()){assert.ok(m.isInstancedMesh&&m.count>=10);assert.ok(m.instanceMatrix.array.every(Number.isFinite));assert.notDeepEqual(Array.from(m.instanceMatrix.array),before[i]);}
 node.dispose();assert.equal(g.children.length,0);f.dispose();
});
test('retreat vocal occurs once on morale break, not death or each frame; RT miss and parry retain physical strike',()=>{
 const s=createInitialGameState(1465,true),wolf=s.enemies.find(e=>e.id==='wolf_morava')!;s.floor=wolf.floor;s.x=wolf.x;s.y=wolf.y+1;
 const next=structuredClone(s),foe=next.enemies.find(e=>e.id===wolf.id)!;foe.hp=Math.ceil(foe.maxHp*.2);foe.moraleState='fleeing';
 const cues=deriveEnemyRetreatCues(s,next);
 assert.deepEqual(cues.map(c=>c.id),['wolfWhimper']);assert.ok(cues[0].position);
 const escaped=structuredClone(next);escaped.enemies.find(e=>e.id===wolf.id)!.defeated=true;escaped.enemies.find(e=>e.id===wolf.id)!.fled=true;
 assert.equal(deriveEnemyRetreatCues(next,escaped).length,0);
 const rt=deriveAudioCues(s,next,{kind:'realtime_combat',sub:'enemy_strike',enemyId:wolf.id,result:'dodged'});
 assert.ok(rt.some(c=>c.id==='wolfLunge'));assert.ok(rt.some(c=>c.id==='nearMissClose'&&c.near));assert.ok(rt.some(c=>c.id==='wolfWhimper'));
 assert.equal(enemyRetreatSound({floor:3,sprite:'wolf'}),'dogWhimper');assert.equal(enemyRetreatSound({floor:3,sprite:'giant_snake'}),'snakeDistress');
});
