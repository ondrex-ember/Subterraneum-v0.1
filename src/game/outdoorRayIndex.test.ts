// Guard of docs/LET-VENKU.md: what is drawn stands in the way; leaves, glass and the forest do not.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {inTheWay,OutdoorRayIndex,REFRESH_MS} from './outdoorRayIndex';

const wall=(at:number,material:THREE.Material|THREE.Material[]=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))=>{
 const m=new THREE.Mesh(new THREE.PlaneGeometry(4,4),material);m.position.x=at;m.rotation.y=Math.PI/2;return m;
};
const ahead=()=>new THREE.Raycaster(new THREE.Vector3(0,0,0),new THREE.Vector3(1,0,0),0,50);
const first=(i:OutdoorRayIndex,now:number)=>i.intersect(ahead(),now)[0]?.distance;

test('cut-out leaves, glass, unseen materials and a forest of copies are air',()=>{
 assert.equal(inTheWay(wall(1)),true);
 assert.equal(inTheWay(wall(1,new THREE.MeshBasicMaterial({alphaTest:.5}))),false);
 assert.equal(inTheWay(wall(1,new THREE.MeshBasicMaterial({transparent:true,opacity:.4}))),false);
 assert.equal(inTheWay(wall(1,new THREE.MeshBasicMaterial({visible:false}))),false);
 assert.equal(inTheWay(new THREE.Group()),false);
 const copies=(n:number)=>new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),n);
 assert.equal(inTheWay(copies(4)),true);assert.equal(inTheWay(copies(500)),false);
});
test('the nearest wall counts; what is put away does not, nor the crypt under the church',()=>{
 const root=new THREE.Group(),hidden=wall(3),crypt=new THREE.Group();
 hidden.visible=false;crypt.name='crypt-below';crypt.add(wall(2));root.add(wall(9),hidden,crypt,wall(6));
 assert.ok(Math.abs(first(new OutdoorRayIndex(root),0)!-6)<1e-6);
});
test('the church comes and goes as one nears it, and the flight keeps up',()=>{
 const root=new THREE.Group(),church=new THREE.Group(),near=wall(5);church.name='church';near.visible=false;church.add(near);root.add(wall(9),church);
 const index=new OutdoorRayIndex(root);
 assert.ok(Math.abs(first(index,0)!-9)<1e-6);
 near.visible=true;
 assert.ok(Math.abs(first(index,REFRESH_MS-1)!-9)<1e-6,'not looked at again yet');
 assert.ok(Math.abs(first(index,REFRESH_MS)!-5)<1e-6);
 near.visible=false;
 assert.ok(Math.abs(first(index,2*REFRESH_MS)!-9)<1e-6);
});
