import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mergeStatic} from './mergeStatic';

/** Every triangle as text: corners rounded, turned to start with the smallest, so that order and grouping do not matter. */
const triangles=(root:THREE.Object3D)=>{
 const out:string[]=[],v=new THREE.Vector3(),n=new THREE.Vector3();root.updateMatrixWorld(true);
 root.traverseVisible(o=>{const m=o as THREE.Mesh;if(!m.isMesh)return;
  const g=m.geometry,p=g.attributes.position,N=new THREE.Matrix3().getNormalMatrix(m.matrixWorld),c=g.index?.count??p.count,flip=m.matrixWorld.determinant()<0;
  for(let i=0;i<c;i+=3){
   const at=[0,1,2].map(k=>{const j=g.index?g.index.getX(i+k):i+k;v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld);n.fromBufferAttribute(g.attributes.normal,j).applyMatrix3(N).normalize();return [...v.toArray(),...n.toArray()].map(x=>(Math.round(x*1000)/1000+0).toFixed(3)).join(',');});
   if(flip)at.reverse();const s=at.indexOf([...at].sort()[0]);out.push([at[s],at[(s+1)%3],at[(s+2)%3]].join(' ')+(m.material as THREE.Material).uuid);
  }});
 return out.sort();
};
test('merged map has exactly the same triangles; flames and transparent things stay apart',()=>{
 const root=new THREE.Group(),a=new THREE.MeshBasicMaterial(),b=new THREE.MeshBasicMaterial(),glass=new THREE.MeshBasicMaterial({transparent:true}),box=new THREE.BoxGeometry(1,2,.5),cone=new THREE.ConeGeometry(.4,1,5).toNonIndexed();
 for(let i=0;i<40;i++){
  const g=new THREE.Group();g.position.set(i%8,0,Math.floor(i/8));g.rotation.y=i;if(i%7===0)g.scale.x=-1;
  const m=new THREE.Mesh(i%3?box:cone,i%2?a:b);m.rotation.set(i,.3,0);m.scale.setScalar(1+i*.02);m.castShadow=i%5===0;g.add(m);root.add(g);
 }
 const flame=new THREE.Mesh(box,a);flame.name='animated_flame';root.add(flame);root.add(new THREE.Mesh(box,glass));const off=new THREE.Mesh(box,a);off.visible=false;root.add(off);
 const before=triangles(root),r=mergeStatic(root,4);
 assert.deepEqual(triangles(root),before);assert.ok(r.before===40&&r.after<25,JSON.stringify(r));
 assert.ok(root.children.includes(flame)&&root.children.includes(off));
});
