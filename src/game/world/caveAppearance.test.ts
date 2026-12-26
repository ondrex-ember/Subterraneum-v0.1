import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeRoofSampler,visualProfile,visualStyle,authoredHallLift} from './caveAppearance';
import {createInitialGameState} from '../engine';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {generateChunk} from './generateChunk';
import {patchTile,getTile} from './worldStore';
import {CHUNK,caveChunk} from './coords';

const stateAt=(x:number,y:number)=>{
 const s=createInitialGameState(1465,true);s.floor=3;s.world.generatorVersion=1;s.world.breached=true;s.x=x;s.y=y;return s;
};
test('deterministic visual sectors and different authored exits; no new generation version',()=>{
 const seen=new Set<string>();
 for(let cy=-10;cy<=10;cy++)for(let cx=-10;cx<=10;cx++){
  const first=visualStyle(1465,cx,cy);
  if(!caveChunk(cx,cy))seen.add(first);
  assert.equal(visualStyle(1465,cx,cy),first);
 }
 assert.deepEqual([...seen].sort(),['limestone','mine','ochre','wet']);
 assert.deepEqual([visualStyle(1465,0,0),visualStyle(1465,0,1),visualStyle(1465,1,0),visualStyle(1465,1,1)],['hall','entry','wet','mine']);
 assert.deepEqual([visualStyle(1465,0,-1),visualStyle(1465,2,0),visualStyle(1465,1,2)],['limestone','wet','ochre']);
 assert.equal(generateChunk(1465,1,2,0).tiles.length,256);
});
test('geology blends continuously at signed chunk boundaries and corners',()=>{
 for(const bx of [-32,-16,0,16,32,48])for(const by of [-16,0,16,32]){
  const m=visualProfile(981,bx,by),a=visualProfile(981,bx-0.00001,by-0.00001),b=visualProfile(981,bx+0.00001,by+0.00001);
  for(const field of ['floor','wall','roof'] as const)for(let c=0;c<3;c++){
   assert.ok(Math.abs(m[field][c]-a[field][c])<.01);
   assert.ok(Math.abs(m[field][c]-b[field][c])<.01);
  }
  assert.ok(Math.abs(a.ceiling-b.ceiling)<.01);
 }
});
test('tight passages compress the roof; open authored halls are genuinely high',()=>{
 const tight=makeRoofSampler(1,(x,y)=>x===102||x===103),wide=makeRoofSampler(1,()=>true);
 assert.ok(wide(103*3,104*3)-tight(103*3,104*3)>1.25);
 const entrance=makeRoofSampler(1,()=>true);
 assert.ok(entrance(7.5*3,24.5*3)>8.5);
 assert.equal(authoredHallLift(16,12),0);
 // Independently created neighboring samplers agree exactly on every shared edge.
 const f=(x:number,y:number)=>((x*31+y*11)%7)!==0;
 const a=makeRoofSampler(1,f),b=makeRoofSampler(1,f);
 for(const x of [-48,0,48,96])for(let i=-16;i<=32;i++)assert.equal(a(x,i*1.5),b(x,i*1.5));
});
test('entry contains a bridge, deck supports and upper rails with no change to world state',()=>{
 const s=stateAt(7,26),snapshot=JSON.stringify(s),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s);
 assert.equal(r.count,9);
 assert.equal(JSON.stringify(s),snapshot);
 const node=r.root.getObjectByName('Cave 0,1')!;
 assert.ok(node);assert.equal(node.userData.gallery,true);
 const rock=node.getObjectByName('merged cave rock') as THREE.Mesh;
 rock.geometry.computeBoundingBox();assert.ok(rock.geometry.boundingBox!.max.y>8.5);
 const timber=node.getObjectByName('timber & gallery') as THREE.InstancedMesh;
 assert.ok(timber.count>55);
 let deck=0,rail=0,support=0;const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
 for(let i=0;i<timber.count;i++){
  timber.getMatrixAt(i,m);m.decompose(p,q,sc);
  if(Math.abs(p.y-3.47)<.04)deck++;
  if(p.y>4.35&&p.y<4.5)rail++;
  if(p.y<1.85&&sc.y>4)support++;
 }
 assert.ok(deck>=10&&rail>=10&&support>=4);
 assert.ok(r.lights.some(l=>l.y>4&&l.baseIntensity>=12));
 r.dispose();
});
test('wet lake uses a separate material group on the same cave mesh; generated content stays unchanged',()=>{
 const s=stateAt(24,8),snapshot=JSON.stringify(s),renderer=new CaveChunkRenderer();
 for(let i=0;i<9;i++)renderer.update(s);
 const node=renderer.root.getObjectByName('Cave 1,0')!;
 assert.equal(node.userData.visualStyle,'wet');assert.ok(node.userData.waterVertices>0);
 const mesh=node.getObjectByName('merged cave rock') as THREE.Mesh;
 assert.equal(mesh.geometry.groups.length,4);
 assert.deepEqual(mesh.geometry.groups.map(g=>g.materialIndex),[0,1,2,3]);
 assert.ok(Array.isArray(mesh.material));assert.equal(mesh.material.length,4);
 assert.equal(JSON.stringify(s),snapshot);renderer.dispose();
});
test('a change in the two-tile diagonal halo invalidates the dependent roof mesh and disposes it',()=>{
 const s=stateAt(15,15),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s);
 const old=r.root.getObjectByName('Cave 1,1')!;
 const g=(old.getObjectByName('merged cave rock') as THREE.Mesh).geometry;
 let freed=false;g.addEventListener('dispose',()=>freed=true);
 const x=CHUNK-2,y=CHUNK-2;
 patchTile(s,x,y,{kind:getTile(s,x,y)?.kind==='wall'?'floor':'wall'});
 for(let i=0;i<9;i++)r.update(s);
 assert.equal(r.count,9);assert.equal(freed,true);assert.notEqual(r.root.getObjectByName('Cave 1,1'),old);
 r.dispose();
});
test('distant visual chunk windows stay bounded with one new chunk per frame',()=>{
 const s=stateAt(-40,-20),r=new CaveChunkRenderer();
 for(const [x,y] of [[-40,-20],[80,40],[-180,192],[640,-64],[7,26]]){
  s.x=x;s.y=y;
  const before=r.diagnostics.meshBuilds;
  for(let i=0;i<9;i++){r.update(s);assert.ok(r.count<=9);assert.ok(r.diagnostics.meshBuilds-before<=i+1);}
  assert.equal(r.count,9);
 }
 r.dispose();assert.equal(r.count,0);
});

test('generated mine offers grounded timber and iron scenery without changing map tiles or rewards',()=>{
 const s=stateAt(72,34),r=new CaveChunkRenderer(),snapshot=JSON.stringify(s);
 const original=JSON.stringify(generateChunk(s.world.seed,s.world.generatorVersion,4,2));
 assert.equal(visualStyle(s.world.seed,4,2),'mine');
 r.update(s);
 const node=r.root.getObjectByName('Cave 4,2')!;
 const timber=node.getObjectByName('timber & gallery') as THREE.InstancedMesh;
 const iron=node.getObjectByName('iron fittings') as THREE.InstancedMesh;
 assert.ok(timber?.count>12);assert.ok(iron?.count>4);
 assert.equal(JSON.stringify(s),snapshot);
 assert.equal(JSON.stringify(generateChunk(s.world.seed,s.world.generatorVersion,4,2)),original);
 r.dispose();
});
