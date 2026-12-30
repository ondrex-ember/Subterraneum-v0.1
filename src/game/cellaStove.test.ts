import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCellaStove,CELLA_STOVE_TILE,CELLA_STOVE_Z_OFFSET,CELLA_STOVE_WALL_OFFSET} from './cellaStove';

test('Cella: stove fits on the square indicated by the automap, facing west',()=>{
  const materials:THREE.Material[]=[],textures:THREE.Texture[]=[];
  const stove=createCellaStove(materials,textures);
  const local=new THREE.Box3().setFromObject(stove,true);
  const size=local.getSize(new THREE.Vector3());
  assert.ok(size.x<=.952&&size.y<=1.751&&size.z<=.80);
  assert.ok(Math.abs(local.min.y)<.00001);
  assert.deepEqual(CELLA_STOVE_TILE,{x:30,y:4,dir:3});
  // Same placement as monasteryGeometry.ts, where C0 = 30*CELL_SIZE and CELL_SIZE = 3.
  stove.position.set(30*3+CELLA_STOVE_WALL_OFFSET,0,(CELLA_STOVE_TILE.y+.5)*3+CELLA_STOVE_Z_OFFSET);
  stove.rotation.y=Math.PI/2;
  stove.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(stove,true);
  assert.ok(bounds.min.x>=90&&bounds.max.x<91.5,'clear of grid walking centre');
  assert.ok(bounds.min.z>=12&&bounds.max.z<=15,'on the requested square');
  assert.ok(bounds.min.z>10.5+.55,'existing washstand to the north/right remains untouched');
  assert.ok(bounds.max.z<15.55-1.55-.075,'existing bed to the south/left remains untouched');
  stove.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
  materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
});
