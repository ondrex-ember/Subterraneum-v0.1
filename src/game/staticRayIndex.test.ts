import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {StaticRayIndex} from './staticRayIndex';

test('static ray broad phase matches every Three intersection, including transformed, instanced and grid-boundary meshes',()=>{
 const group=new THREE.Group(),mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),geo=new THREE.BoxGeometry(1,1,1);
 for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){
  const m=new THREE.Mesh(geo,mat);m.position.set(3*x,.3*x,3*z);m.rotation.set(.1*z,.3*x,.2);group.add(m);
 }
 const huge=new THREE.Mesh(new THREE.BoxGeometry(100,1,100),mat);huge.position.y=-3;group.add(huge);
 const instances=new THREE.InstancedMesh(geo,mat,2);instances.setMatrixAt(0,new THREE.Matrix4().makeTranslation(4,4,0));instances.setMatrixAt(1,new THREE.Matrix4().makeTranslation(-4,4,0));group.add(instances);
 group.updateMatrixWorld(true);const meshes=group.children as THREE.Mesh[],index=new StaticRayIndex(meshes),ray=new THREE.Raycaster();
 for(let k=0;k<256;k++){
  const p=new THREE.Vector3(9*Math.sin(k*2.7),2*Math.cos(k*.7),9*Math.cos(k*1.9)),d=new THREE.Vector3(Math.cos(k),Math.sin(k*2),Math.sin(k)).normalize();
  ray.set(p,d);ray.near=k%4*.1;ray.far=k%7+1;
  assert.deepEqual(index.intersect(ray).map(h=>[h.object.id,h.distance,h.instanceId]),ray.intersectObjects(meshes,false).map(h=>[h.object.id,h.distance,h.instanceId]));
 }
 ray.set(new THREE.Vector3(4,5,0),new THREE.Vector3(0,-1,0));ray.near=0;ray.far=2;
 assert.deepEqual(index.intersect(ray).map(h=>h.instanceId),ray.intersectObjects(meshes,false).map(h=>h.instanceId));
});
