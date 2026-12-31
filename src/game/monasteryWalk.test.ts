import {StaticRayIndex} from './staticRayIndex';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {strideOffset} from './monasteryFigures';
import {createWalk,stepWalk,walkPoint,WALK_LENGTH,WALK_SPEED,WALK_STOPS,type WalkState} from './monasteryWalk';

const run=(w:WalkState,seconds:number,eye:{x:number;z:number}|null,each?:()=>void)=>{for(let t=0;t<seconds;t+=.05){stepWalk(w,.05,eye);each?.();}};

test('The walking brother goes round the hall without a jump and stops to think at every place',()=>{
 const w=createWalk(),stops=new Set<number>();let x=w.x,z=w.z,far=0;
 run(w,WALK_LENGTH/WALK_SPEED+40,null,()=>{
  assert.ok(Math.hypot(w.x-x,w.z-z)<=WALK_SPEED*.05+1e-6,'no jump');
  far+=Math.hypot(w.x-x,w.z-z);x=w.x;z=w.z;
  if(w.rest>0)stops.add(w.stop);
 });
 assert.equal(stops.size,WALK_STOPS.length);
 assert.ok(far>WALK_LENGTH,`walked ${far.toFixed(1)} of ${WALK_LENGTH.toFixed(1)} m`);
});

test('His way crosses only free floor and keeps clear of columns, tables and walls',()=>{
 const map=createMonasteryFloor(),root=new THREE.Group();buildMonasteryLevel(root,map,null,()=>null);
 root.updateMatrixWorld(true);
 const meshes:THREE.Mesh[]=[];
 const figures=root.getObjectByName('refectory-figures')!;assert.ok(figures);figures.removeFromParent();
 root.traverse(o=>{if((o as THREE.Mesh).isMesh)meshes.push(o as THREE.Mesh);});
 const index=new StaticRayIndex(meshes);
 const ray=new THREE.Raycaster(),from=new THREE.Vector3(),to=new THREE.Vector3();ray.far=.65;
 for(let s=0;s<WALK_LENGTH;s+=.3){
  const p=walkPoint(s);
  assert.equal(map.tiles[Math.floor(p.z/3)][Math.floor(p.x/3)].kind,'floor',`square under ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  for(const y of [.3,.9,1.5])for(let n=0;n<12;n++){
   const a=n*Math.PI/6;ray.set(from.set(p.x,y,p.z),to.set(Math.sin(a),0,Math.cos(a)));
   assert.equal(index.intersect(ray).length,0,`something at ${p.x.toFixed(1)}, ${y}, ${p.z.toFixed(1)}`);
  }
 }
});

test('He waits for whoever stands in his way, then turns and goes the other way',()=>{
 const w=createWalk(),eye={x:43.5,z:19.5};let nearest=Infinity,waitedAt=0;
 run(w,60,eye,()=>{nearest=Math.min(nearest,Math.hypot(w.x-eye.x,w.z-eye.z));if(w.waited>2.9)waitedAt++;});
 assert.ok(waitedAt>0,'he waited');
 assert.ok(nearest>1.5,`came within ${nearest.toFixed(2)} m`);
 assert.equal(w.way,-1);
});

test('Somebody behind him does not hold him up',()=>{
 const w=createWalk(),z=w.z;run(w,4,{x:43.5,z:w.z-1.4});
 assert.ok(w.z>z+1.2);assert.equal(w.way,1);
});

test('A long pause of the game is one small step',()=>{
 const w=createWalk();run(w,3,null);const z=w.z;stepWalk(w,600,null);
 assert.ok(w.z-z<=WALK_SPEED*.1+1e-6);
});

test('The pace moves only the folds and shoes, left against right',()=>{
 assert.deepEqual(strideOffset(.3,1.2,1,1),{dy:0,dz:0});
 const left=strideOffset(.3,.05,Math.PI/2,1),right=strideOffset(-.3,.05,Math.PI/2,1);
 assert.ok(left.dz>.1);assert.equal(right.dz,-left.dz);
 assert.equal(strideOffset(.3,.05,Math.PI/2,0).dz,0);
 assert.ok(strideOffset(.3,.02,0,1).dy>.03);assert.equal(strideOffset(-.3,.02,0,1).dy,0);
});
