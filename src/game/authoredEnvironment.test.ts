import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {waterOffsets, faceFoliage, buildFoliageBatches, type FoliageSet} from './authoredEnvironment';
import {createPuddleGeometry,createCrescentGeometry} from './environmentGeometry';
test('authored water motion is finite, subtle and continuous',()=>{
  let prev=waterOffsets(0);
  for(let i=1;i<200;i++){
    const n=waterOffsets(i/60);
    assert.ok(Object.values(n).every(v=>Number.isFinite(v)&&Math.abs(v)<.03));
    assert.ok(Math.abs(n.x-prev.x)<.001);prev=n;
  }
});
test('puddle has feathered vertex alpha and upward-facing normals',()=>{
  const g=createPuddleGeometry(1.4,.8,.42);
  const c=g.getAttribute('color'),n=g.getAttribute('normal');
  assert.equal(c.itemSize,4);
  assert.ok(c.getW(0)>.7);
  assert.equal(c.getW(c.count-1),0);
  assert.ok(n.getY(0)>.99);
  g.dispose();
});
test('crescent mesh has a concave finite silhouette',()=>{
  const g=createCrescentGeometry();g.computeBoundingBox();
  assert.ok(g.getAttribute('position').count>20);
  assert.ok(g.boundingBox&&g.boundingBox.max.x-g.boundingBox.min.x>1);
  assert.ok(Array.from(g.getAttribute('position').array).every(Number.isFinite));
  g.dispose();
});
test('foliage instancing keeps plants at their fixed world position when the camera turns',()=>{
  const material=new THREE.MeshBasicMaterial();
  const art={oak:{aspect:1.2,bottomRatio:.01,material}} as FoliageSet;
  const root=new THREE.Group();
  const [b]=buildFoliageBatches(root,art,[{kind:'oak',x:3,z:8,height:5,seed:1}]);
  faceFoliage([b],0,0,0);
  const m=new THREE.Matrix4(),v=new THREE.Vector3();
  b.mesh.getMatrixAt(0,m);
  v.setFromMatrixPosition(m);assert.ok(Math.abs(v.x-3)<1e-6&&Math.abs(v.z-8)<1e-6);
  faceFoliage([b],10,10,1);
  b.mesh.getMatrixAt(0,m);v.setFromMatrixPosition(m);assert.ok(Math.abs(v.x-3)<1e-6&&Math.abs(v.z-8)<1e-6);
  b.mesh.geometry.dispose();material.dispose();
});
