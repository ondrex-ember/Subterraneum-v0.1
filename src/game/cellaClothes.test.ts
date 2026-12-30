import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCellaHangingClothes} from './cellaClothes';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createMonasteryFloor,CELLA} from './monasteryData';
import {CELL_SIZE} from './gothicVaultGeo';

test('Cella clothes: three garments, four actual sleeves, valid UVs and depth against the original wall',()=>{
 const mats:THREE.Material[]=[],tex:THREE.Texture[]=[];
 const group=createCellaHangingClothes(mats,tex);
 for(const name of ['cella-wool-tunic','cella-quilted-jacket','cella-soft-wool-cap']){
  const g=group.getObjectByName(name);assert.ok(g,name);
  const a=new THREE.Box3().setFromObject(g);
  assert.ok(a.min.y>.60&&a.max.y<2.10&&a.min.z>=.0&&a.max.z<.49,'within rack space');
  assert.ok(a.min.x>-.82&&a.max.x<.88);
 }
 let sleeves=0,garments=0;
 group.traverse(o=>{
  if(o.name==='sleeve')sleeves++;
  if(o.name==='garment-body')garments++;
  if(o instanceof THREE.Mesh){
   assert.ok(mats.includes(o.material as THREE.Material));
   for(const n of ['position','normal','uv'])assert.ok(o.geometry.hasAttribute(n));
   const p=o.geometry.getAttribute('position'),u=o.geometry.getAttribute('uv');
   for(let i=0;i<p.count;i++)assert.ok([p.getX(i),p.getY(i),p.getZ(i),u.getX(i),u.getY(i)].every(Number.isFinite));
   o.geometry.dispose();
  }
 });
 assert.equal(sleeves,4);assert.equal(garments,2);
 mats.forEach(m=>m.dispose());tex.forEach(t=>t.dispose());
});
test('Cella clothes: original south wall station and orientation preserved',()=>{
 const group=new THREE.Group(),visual=buildMonasteryLevel(group,createMonasteryFloor(),null,()=>null);
 const rack=group.getObjectByName('cella-clothes-rack');
 assert.ok(rack);
 const near=(a:number,b:number)=>Math.abs(a-b)<.00001;
 assert.ok(near(rack.position.x,(CELLA.x0+4.5)*CELL_SIZE));
 assert.ok(near(rack.position.z,17.96)&&near(rack.rotation.y,Math.PI));
 assert.ok(rack.getObjectByName('cella-hanging-clothes'));
 group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});visual.dispose();
});
