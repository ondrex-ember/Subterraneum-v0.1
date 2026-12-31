import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MuscaRayIndex} from './muscaRayIndex';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const signature=(hits:THREE.Intersection[])=>hits.map(h=>({
 object:h.object.id,d:h.distance,face:h.faceIndex,instance:h.instanceId,
 vertices:h.face&&[h.face.a,h.face.b,h.face.c],p:h.point.toArray(),
 n:h.face?.normal.toArray(),normal:h.normal?.toArray(),uv:h.uv?.toArray()
}));
test('Musca retains exact Three intersections on split indexed/nonindexed static batches, edges, and unsplit material groups',()=>{
 const room=new THREE.Group(),source=new THREE.BoxGeometry(1,1,1,3,3,3),geometries:THREE.BufferGeometry[]=[];
 // Shared corners and coincident faces exercise stable hit order across spatial blocks.
 for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++)geometries.push(source.clone().translate(x*3,0,z*3));
 // A long thin triangle/plane crosses many centroid bins, but its complete bounds must be queried.
 geometries.push(new THREE.BoxGeometry(50,.2,.4,3,3,3).translate(0,-2,0));
 const batch=mergeGeometries(geometries)!;geometries.forEach(g=>g.dispose());
 const a=new THREE.Mesh(batch,new THREE.MeshBasicMaterial({side:THREE.FrontSide}));
 const b=new THREE.Mesh(batch.toNonIndexed(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
 b.position.y=3;b.rotation.y=.23;b.scale.set(1.1,.9,.95);
 const inst=new THREE.InstancedMesh(source,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),2);
 inst.setMatrixAt(0,new THREE.Matrix4().makeTranslation(4,5,0));inst.setMatrixAt(1,new THREE.Matrix4().makeTranslation(4,5,0));
 const grouped=new THREE.Mesh(new THREE.BoxGeometry(2,2,2,16,16,16),Array.from({length:6},()=>new THREE.MeshBasicMaterial({side:THREE.BackSide})));
 grouped.position.y=8;
 room.add(a,b,inst,grouped);room.position.set(.13,0,.24);room.updateMatrixWorld(true);
 const meshes=[a,b,inst,grouped],index=new MuscaRayIndex(meshes),ray=new THREE.Raycaster();
 assert.ok(index.partitionCount>2,'large static batches must actually be partitioned');
 const cast=(p:THREE.Vector3,d:THREE.Vector3,far:number,near=.001)=>{
  ray.set(p,d.normalize());ray.near=near;ray.far=far;
  assert.deepEqual(signature(index.intersect(ray)),signature(ray.intersectObjects(meshes,false)));
 };
 const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
 for(let k=0;k<160;k++)cast(v(13*Math.sin(k*2.7),2+7*Math.cos(k*.7),13*Math.cos(k*1.9)),v(Math.cos(k),Math.sin(k*2),Math.sin(k)),k%9+.2,k%3*.02);
 for(let x=-12;x<=12;x+=3)for(let z=-12;z<=12;z+=3)cast(v(x+.13,10,z+.24),v(0,-1,0),20);
 cast(v(18.13,0,.24),v(0,-1,0),5); // long face far from its centre
 cast(v(4.13,7,.24),v(0,-1,0),8); // coincident instance hits
 assert.deepEqual(room.children,meshes,'collision partitions never enter the render scene');
 assert.equal(a.geometry,batch,'render geometry remains intact');
});
