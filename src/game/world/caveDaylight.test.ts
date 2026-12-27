import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CAVE_SKYLIGHT,CAVE_HIGH_DOOR,skylightShape} from './caveDaylight';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {createInitialGameState} from '../engine';
import {makeRoofSampler} from './caveAppearance';
import {getTile,patchTile} from './worldStore';
import {generateChunk} from './generateChunk';

const stateAt=(x:number,y:number,version:1|2=2,seed=1465)=>{
 const s=createInitialGameState(seed,true);s.floor=3;s.world.generatorVersion=version;s.world.breached=true;s.x=x;s.y=y;return s;
};
test('authored daylight anchors exist for both generator versions and do not alter any tile contract',()=>{
 for(const seed of [0,1465,570334,0xffffffff])for(const version of [1,2] as const){
  const first=generateChunk(seed,version,CAVE_SKYLIGHT.cx,CAVE_SKYLIGHT.cy);
  const second=generateChunk(seed,version,CAVE_HIGH_DOOR.cx,CAVE_HIGH_DOOR.cy);
  assert.equal(first.tiles[(CAVE_SKYLIGHT.ty%16)*16+CAVE_SKYLIGHT.tx].kind,'floor');
  assert.equal(second.tiles[CAVE_HIGH_DOOR.ty*16+CAVE_HIGH_DOOR.tx].kind,'floor');
  assert.equal(second.tiles[(CAVE_HIGH_DOOR.ty-1)*16+CAVE_HIGH_DOOR.tx].kind,'wall');
 }
});
test('shaft mesh replaces the ceiling only at the irregular opening; sealed door is inset in the high wall',()=>{
 const s=stateAt(7,16),snapshot=JSON.stringify(s),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,1);
 r.root.updateMatrixWorld(true);
 const first=r.root.getObjectByName('Cave 0,1')!,second=r.root.getObjectByName('Cave 0,0')!;
 assert.equal(first.userData.daylight,'natural_skylight');assert.equal(second.userData.daylight,'high_door');
 assert.equal(first.getObjectByName('natural_skylight')!.userData.decorativeOnly,true);
 assert.equal(second.getObjectByName('high_door')!.userData.decorativeOnly,true);
 assert.equal(r.root.children.filter(n=>n.userData.daylight).length,2);
 const roof=makeRoofSampler(s.world.seed,(x,y)=>!['wall','fixture'].includes(getTile(s,x,y)?.kind??'wall'),2);
 const shape=skylightShape(roof),mx=shape.start[0],mz=shape.start[2];
 assert.equal(shape.outer.length,8);assert.ok(shape.crown.every(p=>p[1]>shape.start[1]+1));
 const ray=new THREE.Raycaster(new THREE.Vector3(mx,1,mz),new THREE.Vector3(0,1,0));
 const rock=first.getObjectByName('merged cave rock') as THREE.Mesh;
 const regularRoof=roof(mx,mz);
 const hits=ray.intersectObject(rock,false);
 assert.ok(!hits.length||hits[0].point.y>regularRoof+.15,'the original solid ceiling must not remain across the aperture');
 ray.set(new THREE.Vector3(mx+1.25,1,mz),new THREE.Vector3(0,1,0));
 assert.ok(Math.abs(ray.intersectObject(rock,false)[0].point.y-roof(mx+1.25,mz))<.35);
 const wall=second.getObjectByName('merged cave rock') as THREE.Mesh,x=(CAVE_HIGH_DOOR.tx+.5)*3,z=CAVE_HIGH_DOOR.ty*3;
 ray.set(new THREE.Vector3(x,CAVE_HIGH_DOOR.base+1,z+2),new THREE.Vector3(0,0,-1));
 assert.ok(ray.intersectObject(wall,false)[0].point.z<z-.60,'doorway is recessed, not a sticker in front of rock');
 ray.set(new THREE.Vector3(x,1.46,z+2),new THREE.Vector3(0,0,-1));
 assert.ok(ray.intersectObject(wall,false)[0].point.z>=z-.01,'unbroken ground-level wall');
 assert.equal(getTile(s,CAVE_HIGH_DOOR.tx,CAVE_HIGH_DOOR.ty-1)?.kind,'wall');
 assert.ok(second.getObjectByName('closed oak door'));assert.ok(second.getObjectByName('forged fittings'));
 for(const node of [first,second]){
  const l=node.getObjectByName('steady daylight') as THREE.SpotLight;
  assert.ok(l.isSpotLight&&!l.castShadow&&l.intensity>0&&l.position.y>l.target.position.y);
  const beam=node.getObjectByName('daylight volume') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  assert.ok(beam.material.transparent&&!beam.material.depthWrite&&beam.material.depthTest);
  const before=l.intensity;r.update(s,9);assert.equal(l.intensity,before);
 }
 assert.equal(JSON.stringify(s),snapshot);r.dispose();
});
test('daylight volumes are disposed on streamer eviction; blocked landmark never opens a new path',()=>{
 const s=stateAt(7,16),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,0);
 const old=r.root.getObjectByName('Cave 0,1')!.getObjectByName('daylight volume') as THREE.Mesh;
 let geo=false,mat=false;old.geometry.addEventListener('dispose',()=>geo=true);
 (old.material as THREE.Material).addEventListener('dispose',()=>mat=true);
 patchTile(s,CAVE_SKYLIGHT.tx,CAVE_SKYLIGHT.ty,{kind:'wall'});
 for(let i=0;i<9;i++)r.update(s,1);
 assert.equal(geo,true);assert.equal(mat,true);
 assert.equal(r.root.getObjectByName('Cave 0,1')!.userData.daylight,undefined);
 assert.equal(getTile(s,CAVE_SKYLIGHT.tx,CAVE_SKYLIGHT.ty)?.kind,'wall');
 s.x=160;s.y=160;
 for(let i=0;i<9;i++)r.update(s,2);
 assert.ok(r.root.children.every(n=>!n.userData.daylight));
 r.dispose();
});
