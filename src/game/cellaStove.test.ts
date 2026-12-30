import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCellaStove,createCellaFirewoodBasket,CELLA_STOVE_TILE,CELLA_STOVE_SIZE,CELLA_STOVE_Z_OFFSET,CELLA_STOVE_WALL_OFFSET,CELLA_FIREWOOD} from './cellaStove';

function dispose(o:THREE.Object3D,materials:THREE.Material[],textures:THREE.Texture[]=[]){
  o.traverse(m=>{if(m instanceof THREE.Mesh)m.geometry.dispose();});
  materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
function stoveAtWall(stove:THREE.Group){
  stove.position.set(30*3+CELLA_STOVE_WALL_OFFSET,0,(CELLA_STOVE_TILE.y+.5)*3+CELLA_STOVE_Z_OFFSET);
  stove.rotation.y=Math.PI/2;stove.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(stove,true);
}
test('Cella: enlarged stove retains requested tile, west-facing orientation and bed clearance',()=>{
  const materials:THREE.Material[]=[],textures:THREE.Texture[]=[];
  const stove=createCellaStove(materials,textures);
  const local=new THREE.Box3().setFromObject(stove,true);
  const size=local.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x-CELLA_STOVE_SIZE.width)<.003);
  assert.ok(Math.abs(size.y-CELLA_STOVE_SIZE.height)<.003);
  assert.ok(Math.abs(size.z-CELLA_STOVE_SIZE.depth)<.003);
  assert.ok(Math.abs(local.min.y)<.00001);
  assert.deepEqual(CELLA_STOVE_TILE,{x:30,y:4,dir:3});
  const bounds=stoveAtWall(stove);
  assert.ok(bounds.min.x>=90&&bounds.max.x<91.5,'clear of grid walking centre');
  assert.ok(bounds.min.z>=12&&bounds.max.z<=15,'on the requested square');
  assert.ok(bounds.max.z<15.55-1.55-.075-.10,'existing bed remains untouched');
  dispose(stove,materials,textures);
});

test('Cella: firewood basket fits to the right of the stove without moving the washstand',()=>{
  const materials:THREE.Material[]=[],textures:THREE.Texture[]=[];
  const stove=createCellaStove(materials,textures);
  const basket=createCellaFirewoodBasket(materials);
  basket.updateMatrixWorld(true);
  // No log vertex beneath the basket rim may pierce its woven wall.
  const logs=basket.children.filter(o=>o.name.startsWith('cella-firewood-log-'));
  assert.equal(logs.length,9);
  let aboveRim=0;
  const point=new THREE.Vector3();
  for(const log of logs)log.traverse(o=>{if(o instanceof THREE.Mesh){
    const positions=o.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld);
      if(point.y>=.421){aboveRim++;continue;}
      const t=THREE.MathUtils.clamp((point.y-.035)/(.42-.035),0,1);
      const ratio=Math.hypot(point.x/(.315+.085*t),(point.z-.335)/(.215+.080*t));
      assert.ok(ratio<.96,'firewood below rim stays inside wicker');
    }
  }});
  assert.ok(aboveRim>0,'top logs are visible above the rim');
  const sb=stoveAtWall(stove);
  basket.position.set(30*3+CELLA_FIREWOOD.wallOffset,0,CELLA_FIREWOOD.centerZ);
  basket.rotation.y=Math.PI/2;basket.updateMatrixWorld(true);
  const bb=new THREE.Box3().setFromObject(basket,true);
  const size=bb.getSize(new THREE.Vector3());
  assert.ok(size.x>.55&&size.x<.75&&size.z>.80&&size.z<.90&&size.y>.5&&size.y<.65);
  assert.ok(bb.min.x>=90&&bb.max.x<91.5,'clear of the west wall and walking centre');
  assert.ok(bb.max.z<sb.min.z-.10,'basket clear of the stove, on its right');
  assert.ok(bb.min.z>10.5+.55+.10,'the existing washstand stays clear');
  assert.ok(Math.abs(bb.min.y)<.00001);
  let count=0;basket.traverse(m=>{if(m instanceof THREE.Mesh){
    count++;
    assert.ok(m.geometry.hasAttribute('position')&&m.geometry.hasAttribute('normal')&&m.geometry.hasAttribute('uv'),'compatible with the monastery mesh batcher');
  }});
  assert.ok(count>100,'woven wicker and separate split logs');
  const all=new THREE.Group();all.add(stove,basket);dispose(all,materials,textures);
});
