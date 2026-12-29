import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createInitialGameState,createMonasteryVisit,isPassable} from './engine';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {CAMP_LOG_SEATS,campStool,HOUSE_SEATS,SIT_SECONDS,seatsInReach,seatsOn,stepSitting} from './seats';
import {CAVE_CAMP} from './world/caveRelief';
import {TILE_METERS as S,VECTORS} from './world/coords';
import type {Direction,GameState} from './types';

const house=(x:number,y:number,dir:Direction=0):GameState=>({...createMonasteryVisit(),x,y,dir});

test('every seat in the house can be taken: from its own square or from one beside it',()=>{
 const floor=createMonasteryFloor();
 for(const seat of HOUSE_SEATS){
  const tx=Math.floor(seat.x/S),ty=Math.floor(seat.z/S);
  const from=VECTORS.map(([dx,dy],dir)=>({x:tx-dx,y:ty-dy,dir:dir as Direction}))
   // one who stands on another seat's square is offered that one first
   .filter(f=>floor.tiles[f.y]?.[f.x]&&isPassable(floor.tiles[f.y][f.x])&&!HOUSE_SEATS.some(o=>o!==seat&&Math.floor(o.x/S)===f.x&&Math.floor(o.z/S)===f.y));
  assert.ok(from.length,`no place to stand by the seat on ${tx},${ty}`);
  for(const f of from)assert.ok(seatsInReach(house(f.x,f.y,f.dir)).includes(seat),`seat ${tx},${ty} from ${f.x},${f.y}`);
 }
});

test('a seat is where something to sit on is drawn, at that height',()=>{
 const root=new THREE.Group();buildMonasteryLevel(root,createMonasteryFloor(),null,()=>null);root.updateMatrixWorld(true);
 root.getObjectByName('refectory-figures')!.removeFromParent();
 const meshes:THREE.Mesh[]=[];root.traverse(o=>{if((o as THREE.Mesh).isMesh)meshes.push(o as THREE.Mesh);});
 for(const seat of HOUSE_SEATS){
  const hit=new THREE.Raycaster(new THREE.Vector3(seat.x,seat.top+.3,seat.z),new THREE.Vector3(0,-1,0)).intersectObjects(meshes,false)[0];
  const y=hit?.point.y??0;
  assert.ok(Math.abs(y-seat.top)<.05,`seat at ${seat.x.toFixed(2)},${seat.z.toFixed(2)}: drawn ${y.toFixed(3)}, sat on ${seat.top.toFixed(3)}`);
 }
});

test('the camp by the pool and a pitched camp have their logs and stool',()=>{
 const game=createInitialGameState(1465,true);
 const cave:GameState={...game,floor:3,x:CAVE_CAMP.x,y:CAVE_CAMP.y,dir:0,enemies:[],relief:undefined};
 assert.equal(seatsInReach(cave).length,2);
 for(const s of CAMP_LOG_SEATS)assert.deepEqual([Math.floor(s.x/S),Math.floor(s.z/S)],[CAVE_CAMP.x,CAVE_CAMP.y]);
 assert.deepEqual(seatsOn(cave,6,24),[campStool(6,24)]);
});

test('nobody sits down with an enemy near, or dead',()=>{
 const s=house(2,4,3);
 assert.equal(seatsInReach(s).length,1,'the bench by the hearth');
 const near={id:'x',floor:-1,x:4,y:4,defeated:false} as GameState['enemies'][number];
 assert.equal(seatsInReach({...s,enemies:[near]}).length,0);
 assert.equal(seatsInReach({...s,enemies:[{...near,defeated:true}]}).length,1);
 assert.equal(seatsInReach({...s,mode:'gameover'}).length,0);
});

test('one sits down on the nearer seat, and gets up again',()=>{
 const two=[HOUSE_SEATS[0],HOUSE_SEATS[1]];
 let sitting=stepSitting(null,two,-1,two[1].x+.4,two[1].z,SIT_SECONDS/2);
 assert.equal(sitting!.seat,two[1]);assert.ok(Math.abs(sitting!.k-.5)<1e-9);
 sitting=stepSitting(sitting,two,-1,0,0,SIT_SECONDS);
 assert.equal(sitting!.seat,two[1],'the seat stays once chosen');assert.equal(sitting!.k,1);
 sitting=stepSitting(sitting,null,-1,0,0,SIT_SECONDS/2);
 assert.ok(sitting!.k>0&&sitting!.k<1);
 assert.equal(stepSitting(sitting,null,-1,0,0,SIT_SECONDS),null);
 assert.equal(stepSitting(sitting,null,3,0,0,.01),null,'taken to another floor there is nothing to glide back from');
});
