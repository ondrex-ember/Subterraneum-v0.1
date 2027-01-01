/** GUARD of the golden on the Gothic armchair and the trestle table (docs/NABYTEK.md): they are put into the Cella,
 * kept, drawn, walked around and sat on from the same numbers. Where their seats are drawn is seats.guard.test.ts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CELLA_ORIGIN,emptyCellaLayout,fitCellaProp,readCellaLayout,cellaLayoutError,type CellaLayout,type CellaPropInstance} from './cellaLayout';
import {createGothicArmchair,createGothicMats,createTrestleTable} from './gothicFurniture';
import {GOTHIC_FURNITURE,gothicHalf} from './gothicFurnitureData';
import {createMonasteryVisit} from './engine';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {monasterySolids} from './monasterySolids';
import {standing,stops} from './body';
import {seatsInReach,seatsOn} from './seats';
import type {GameState} from './types';

const prop=(asset:'armchair'|'bigTable',x:number,z:number,more:Partial<CellaPropInstance['pose']>={}):CellaPropInstance=>
 ({id:`prop-${asset}-${Math.round(x*10)}-${Math.round(z*10)}`,asset,pose:{x,y:0,z,yaw:0,scale:1,...more}});
const cella=(...props:CellaPropInstance[]):CellaLayout=>({...emptyCellaLayout(),props});
const visit=(layout:CellaLayout):GameState=>{
 const s=createMonasteryVisit();s.floors[-1]=createMonasteryFloor(layout);return s;
};

test('both stay inside their footprint, stand on the floor and are cut from the same two woods',()=>{
 const mats=createGothicMats(undefined,new THREE.MeshStandardMaterial(),[]);
 for(const [id,make] of [['armchair',createGothicArmchair],['bigTable',createTrestleTable]] as const){
  const model=make(mats),box=new THREE.Box3().setFromObject(model),size=GOTHIC_FURNITURE[id];
  assert.ok(box.max.x<=size.width/2+.01&&box.min.x>=-size.width/2-.01,`${id} across ${box.min.x} ${box.max.x}`);
  assert.ok(box.max.z<=size.depth/2+.01&&box.min.z>=-size.depth/2-.01,`${id} deep ${box.min.z} ${box.max.z}`);
  assert.ok(Math.abs(box.min.y)<.005,`${id} stands at ${box.min.y}`);
  assert.ok(Math.abs(box.max.y-size.height)<.03,`${id} is ${box.max.y} high`);
  const used=new Set<string>();model.traverse(o=>{if(o instanceof THREE.Mesh)used.add((o.material as THREE.Material).name);});
  assert.ok(used.has('gothic-oak')&&used.has('gothic-oak-deep'),id);
 }
});

test('the editor keeps them through saving and loading, and holds them on the floor inside the room',()=>{
 const layout=cella(prop('armchair',7.5,6.55),prop('bigTable',7.5,7.5,{yaw:Math.PI/2,scale:1.1}));
 assert.deepEqual(readCellaLayout(JSON.parse(JSON.stringify(layout)))?.props,layout.props);
 for(const bad of [prop('armchair',5,5,{y:.4}),prop('bigTable',5,5,{scale:.6}),prop('bigTable',5,5,{scale:1.6}),prop('bigTable',.4,5)])
  assert.equal(readCellaLayout(cella(bad)),null,JSON.stringify(bad.pose));
 const corner=fitCellaProp('bigTable',{x:.2,y:1,z:14.8,yaw:0,scale:.5}),half=gothicHalf('bigTable',corner);
 assert.deepEqual([corner.y,corner.scale],[0,.95]);
 assert.ok(corner.x>=half.x&&corner.z+half.z<=15);
 assert.ok(readCellaLayout(cella({...prop('bigTable',5,5),pose:corner})));
 const inDoor=cella(prop('bigTable',13.6,4.5));
 assert.equal(cellaLayoutError(inDoor),'Vchod do Celly musí zůstat volný.');
 assert.equal(readCellaLayout(inDoor),null);
});

test('what is put in is drawn, and nothing of it without being put in',()=>{
 const woods=(layout:CellaLayout)=>{
  const root=new THREE.Group(),names=new Set<string>();buildMonasteryLevel(root,createMonasteryFloor(layout),null,()=>null);
  root.traverse(o=>{if(o instanceof THREE.Mesh&&!Array.isArray(o.material)&&o.material.name.startsWith('gothic'))names.add(o.material.name);});
  return [...names].sort();
 };
 assert.deepEqual(woods(emptyCellaLayout()),[]);
 assert.deepEqual(woods(cella(prop('armchair',7.5,6.55))),['gothic-oak','gothic-oak-deep']);
 assert.deepEqual(woods(cella(prop('bigTable',7.5,7.5))),['gothic-oak','gothic-oak-deep']);
});

test('the free view does not walk through them, turned any way',()=>{
 const cx=CELLA_ORIGIN.x+7.5,cz=CELLA_ORIGIN.z+7.5;
 const into=(layout:CellaLayout,from:[number,number],to:[number,number])=>
  stops(standing(),monasterySolids(visit(layout)),from[0],from[1],to[0],to[1]);
 assert.equal(into(emptyCellaLayout(),[cx,cz+1.2],[cx,cz+.4]),false);
 for(const id of ['armchair','bigTable'] as const)assert.equal(into(cella(prop(id,7.5,7.5)),[cx,cz+1.2],[cx,cz+.4]),true,id);
 // turned a quarter, the table is long from north to south
 const across=cella(prop('bigTable',7.5,7.5,{yaw:Math.PI/2}));
 assert.equal(into(across,[cx,cz+1.9],[cx,cz+1.2]),true);
 assert.equal(into(across,[cx+1.6,cz],[cx+1.0,cz]),false);
 // aslant it is cut into lengths: its ends stop one, the empty corners of the box around it do not
 const slant=cella(prop('bigTable',7.5,7.5,{yaw:Math.PI/4}));
 assert.equal(into(slant,[cx+1.4,cz-1.4],[cx+.8,cz-.8]),true);
 assert.equal(into(slant,[cx-1.9,cz-1.1],[cx-1.15,cz-1.1]),false);
 // the refectory keeps its furniture, and other floors have none of this
 assert.ok(monasterySolids(visit(slant)).length>monasterySolids(visit(emptyCellaLayout())).length);
 assert.equal(monasterySolids({floor:0}).length,0);
});

test('an armchair is offered to sit on, facing where its front faces; the table is not',()=>{
 const yaws=[[0,Math.PI/2],[Math.PI/2,0],[Math.PI,-Math.PI/2],[-Math.PI/2,Math.PI]] as const;
 for(const [turn,faces] of yaws){
  const s=visit(cella(prop('armchair',7.5,7.5,{yaw:turn}),prop('bigTable',4,11.5)));
  const seats=seatsOn(s,32,3);
  assert.equal(seats.length,1);
  assert.ok(Math.abs(Math.cos(seats[0].yaw-faces)-1)<1e-9,`turned ${turn}: faces ${seats[0].yaw}`);
  assert.equal(seats[0].top,.50);
  assert.equal(seatsOn(s,31,4).length,0,'nobody sits on the table');
  const here={...s,floor:-1,x:32,y:3,activeEnemyId:null,enemies:[]} as GameState;
  assert.equal(seatsInReach(here,[]).length,1);
 }
});
