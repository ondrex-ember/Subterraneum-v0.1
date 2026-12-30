import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createMonasteryFloor,CELLA_DESK,CELLA_DESK_ALONG_OFFSET,CELLA_BOOKSHELVES} from './monasteryData';
import {CELL_SIZE} from './gothicVaultGeo';

test('Cella: actual 3D desk, light and three bookcases match the requested layout',()=>{
 const root=new THREE.Group(),visual=buildMonasteryLevel(root,createMonasteryFloor(),null,()=>null);
 const near=(a:number,b:number)=>Math.abs(a-b)<.00001;
 const desk=root.getObjectByName('cella-writing-desk');
 assert.ok(desk,'writing desk built');
 assert.ok(near(desk.position.x,CELLA_DESK.x*CELL_SIZE+.04));
 assert.ok(near(desk.position.z,(CELLA_DESK.y+.5)*CELL_SIZE+CELLA_DESK_ALONG_OFFSET));
 assert.ok(near(desk.rotation.y,Math.PI/2)&&near(desk.scale.x,.82));
 for(const shelf of CELLA_BOOKSHELVES){
  const bookcase=root.getObjectByName('cella-bookshelf-'+shelf.x);
  assert.ok(bookcase,'bookcase '+shelf.x+' built');
  assert.ok(near(bookcase.position.x,(shelf.x+.5)*CELL_SIZE)&&near(bookcase.position.z,3.04));
  assert.ok(near(bookcase.rotation.y,0));
 }
 assert.ok(visual.lights.some(l=>l.color===0xffc28a&&near(l.x,90.55)&&near(l.z,desk.position.z+.60)),'desk candle moves with the desk');
 assert.ok(!visual.lights.some(l=>l.color===0xffc28a&&near(l.x,96.9)&&near(l.z,3.55)),'no ghost candle on the old north wall');
 root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
 visual.dispose();
});
