import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CELLA_WALL,CELLA_WALL_IDS,emptyCellaLayout,readCellaLayout,applyCellaLayout,cellaSlot,cellaPoint,cellaAnchor,cellaLayoutError,cellaLayoutKey,cellaFreePose,SHIPPED_CELLA_LAYOUT} from './cellaLayout';
import {createMonasteryFloor,createMonasteryState,wallFacilityFacing,installWinterGarden} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createInitialGameState,returnToDesk} from './engine';
import {HOUSE_SEATS,seatsOn} from './seats';
import {CELLA_PERCHES,cellaPerches} from './cellaTray';
const moved=(id:'desk'|'stove'|'tray')=>{const l=emptyCellaLayout();l.wall[id]={x:33,y:1,face:0};return l;};
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
const near=(a:readonly number[],b:readonly number[])=>a.forEach((v,i)=>close(v,b[i]));

test('Cella registry: default is unchanged, all major furniture has unique valid stable anchors',()=>{
 const l=emptyCellaLayout();
 assert.equal(CELLA_WALL_IDS.length,13);
 assert.equal(cellaLayoutError(l),null);
 assert.deepEqual(readCellaLayout(JSON.parse(JSON.stringify(l))),l);
 const map=createMonasteryFloor(l);
 assert.equal(map.cellaLayout,undefined);
 assert.equal(wallFacilityFacing(map.tiles[1][30],3),'desk');
 assert.equal(wallFacilityFacing(map.tiles[1][30],0),'bookshelf');
 assert.equal(wallFacilityFacing(map.tiles[4][31],3),'stove');
 near(cellaAnchor(l,'desk'),CELLA_WALL.desk.at);
});
test('Cella registry: imported collision, protected opening, overlapping doorway and invalid props are rejected atomically',()=>{
 const occupied=emptyCellaLayout();occupied.wall.desk=CELLA_WALL.bookshelf1.slot;
 assert.equal(readCellaLayout(occupied),null);
 const window=emptyCellaLayout();window.wall.desk={x:32,y:5,face:2};assert.equal(readCellaLayout(window),null);
 const door=emptyCellaLayout();door.wall.desk={x:34,y:2,face:1};assert.equal(readCellaLayout(door),null);
 const invalid=emptyCellaLayout();invalid.props.push({id:'prop-bad',asset:'jug',pose:{x:7,y:0,z:30,yaw:0,scale:1}});
 assert.equal(readCellaLayout(invalid),null);
 const rug=emptyCellaLayout();rug.free.rug={x:.3,z:.3,y:0,yaw:0,scale:1.8};assert.equal(readCellaLayout(rug),null);
 const same=emptyCellaLayout();same.wall.desk=CELLA_WALL.desk.slot;
 assert.equal(cellaLayoutError(same),null);assert.equal(cellaLayoutKey(readCellaLayout(same)!),cellaLayoutKey(emptyCellaLayout()));
});
test('Cella layout: relocating desk binds the new interaction and keeps the original corner bookshelf and chalk',()=>{
 const l=moved('desk'),map=createMonasteryFloor(emptyCellaLayout());
 assert.ok(readCellaLayout(l));
 map.tiles[2][31].chalkMark=true;applyCellaLayout(map,l);
 assert.equal(wallFacilityFacing(map.tiles[1][33],0),'desk');
 assert.equal(wallFacilityFacing(map.tiles[1][30],3),undefined);
 assert.equal(wallFacilityFacing(map.tiles[1][30],0),'bookshelf');
 assert.equal(map.tiles[2][31].chalkMark,true);
 assert.equal(map.tiles[2][35].kind,'monastery_down');
 applyCellaLayout(map,emptyCellaLayout());
 assert.equal(map.cellaLayout,undefined);
 assert.equal(wallFacilityFacing(map.tiles[1][30],3),'desk');
 assert.equal(wallFacilityFacing(map.tiles[1][30],0),'bookshelf');
});
test('Cella moved desk: original mesh, light, stool and return-to-desk use the same transform',()=>{
 const l=moved('desk'),map=createMonasteryFloor(l),root=new THREE.Group(),v=buildMonasteryLevel(root,map,null,()=>null);
 const desk=root.getObjectByName('cella-writing-desk')!;
 near(desk.position.toArray(),cellaAnchor(l,'desk'));close(desk.rotation.y,0);
 const [x,y,z]=cellaPoint(l,'desk',[90.55,1.60,5.35]);
 assert.ok(v.lights.some(a=>Math.abs(a.x-x)<1e-6&&Math.abs(a.y-y)<1e-6&&Math.abs(a.z-z)<1e-6&&a.color===0xffc28a));
 const state=createInitialGameState(1465,true);state.floors[-1]=map;state.floor=-1;
 const stool=HOUSE_SEATS.at(-3)!,[sx,,sz]=cellaPoint(l,'desk',[stool.x,stool.top,stool.z]);
 const seat=seatsOn(state,Math.floor(sx/3),Math.floor(sz/3)).find(s=>Math.abs(s.x-sx)<1e-6&&Math.abs(s.z-sz)<1e-6);assert.ok(seat);
 state.floor=1;state.fromDesk=true;
 const back=returnToDesk(state);assert.deepEqual([back.floor,back.x,back.y,back.dir],[-1,33,1,0]);
 root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});v.dispose();
});
test('Cella moved stove: basket, flame, light and both interaction faces rotate with it',()=>{
 const l=moved('stove');assert.ok(readCellaLayout(l));
 const map=createMonasteryFloor(l);
 assert.equal(wallFacilityFacing(map.tiles[1][33],0),'stove');
 assert.equal(wallFacilityFacing(map.tiles[2][33],0),'stove');
 assert.equal(wallFacilityFacing(map.tiles[4][30],3),undefined);
 const root=new THREE.Group(),v=buildMonasteryLevel(root,map,null,()=>null);
 const stove=root.getObjectByName('cella-stove-station')!,basket=root.getObjectByName('cella-stove-basket')!;
 near(stove.position.toArray(),cellaAnchor(l,'stove'));
 near(basket.position.toArray(),cellaPoint(l,'stove',[90.10,0,11.77]));
 const home=createMonasteryState();home.stove={lit:true,heat:1000,basket:6};v.update(home,1,1,33);
 const flame=root.getObjectByName('stove-fire')!;assert.equal(flame.visible,true);
 const [x,y,z]=cellaPoint(l,'stove',[91.4,.72,13.1]);assert.ok(v.lights.some(a=>Math.abs(a.x-x)<1e-6&&Math.abs(a.y-y)<1e-6&&Math.abs(a.z-z)<1e-6&&a.baseIntensity===7));
 root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});v.dispose();
});
test('Cella moved tray: actual floor station and fly feeding perches use transformed coordinates and normals',()=>{
 const l=moved('tray');assert.ok(readCellaLayout(l));
 const map=createMonasteryFloor(l);assert.equal(wallFacilityFacing(map.tiles[1][33],0),'tray');
 const perches=cellaPerches(l);assert.equal(perches.length,CELLA_PERCHES.length);
 for(let i=0;i<perches.length;i++){assert.equal(perches[i].id,CELLA_PERCHES[i].id);near(perches[i].at,cellaPoint(l,'tray',CELLA_PERCHES[i].at));close(Math.hypot(...perches[i].n),Math.hypot(...CELLA_PERCHES[i].n));}
});
test('Cella edit snapshots survive JSON and loading old authored maps restores published default without erasing chalk',()=>{
 const l=moved('desk');
 l.free.rug={...cellaFreePose(l,'rug'),x:7,z:7};
 l.props.push({id:'prop-jug',asset:'jug',pose:{x:8,y:0,z:8,yaw:.5,scale:.8}});
 const parsed=readCellaLayout(JSON.parse(JSON.stringify(l)));assert.ok(parsed);
 assert.equal(cellaLayoutKey(parsed),cellaLayoutKey(l));
 const state=createInitialGameState(1465,true);state.floors[-1]=createMonasteryFloor(parsed);
 state.floors[-1].tiles[2][31].chalkMark=true;
 installWinterGarden(state);
 // the published default is whatever the editor has saved into the map, nothing included
 assert.deepEqual(state.floors[-1].cellaLayout,createMonasteryFloor().cellaLayout);
 const at=cellaSlot(SHIPPED_CELLA_LAYOUT,'desk');
 assert.equal(wallFacilityFacing(state.floors[-1].tiles[at.y][at.x],at.face),'desk');
 assert.equal(state.floors[-1].tiles[2][31].chalkMark,true);
});
