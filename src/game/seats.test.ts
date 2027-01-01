import test from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import * as THREE from 'three';
import {createInitialGameState,createMonasteryVisit,isPassable} from './engine';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {CAMP_LOG_SEATS,campStool,CHURCH_SEATS,HOUSE_FURNITURE,HOUSE_SEATS,houseFurniture,placesOf,SIT_SECONDS,seatsInReach,seatsOn,stepSitting} from './seats';
import {SHIPPED_CELLA_LAYOUT} from './cellaLayout';
import {isGothicFurniture} from './gothicFurnitureData';
import {churchSquare} from './churchData';
import {CHURCH_AT} from './churchSolids';
import {createAugustin,onHisSeat,SEAT as PRIOR_SEAT} from './augustinRound';
import {PRECINCT} from './precinctData';
import {CAVE_CAMP} from './world/caveRelief';
import {TILE_METERS as S,VECTORS} from './world/coords';
import type {Direction,GameState} from './types';

const house=(x:number,y:number,dir:Direction=0):GameState=>({...createMonasteryVisit(),x,y,dir});

test('every seat in the house can be taken: from its own square or from one beside it',()=>{
 // the house as the game has it, with what the Cella editor has saved into the map
 const floor=createMonasteryFloor(),seats=houseFurniture(floor.cellaLayout).flatMap(placesOf);
 for(const seat of seats){
  const tx=Math.floor(seat.x/S),ty=Math.floor(seat.z/S);
  const from=[{x:tx,y:ty,dir:0 as Direction},...VECTORS.map(([dx,dy],dir)=>({x:tx-dx,y:ty-dy,dir:dir as Direction}))
   // one who stands on another seat's square is offered that one first
   .filter(f=>!seats.some(o=>o!==seat&&Math.floor(o.x/S)===f.x&&Math.floor(o.z/S)===f.y))]
   .filter(f=>floor.tiles[f.y]?.[f.x]&&isPassable(floor.tiles[f.y][f.x]));
  assert.ok(from.length,`no place to stand by the seat on ${tx},${ty}`);
  for(const f of from)assert.ok(seatsInReach(house(f.x,f.y,f.dir)).some(s=>isDeepStrictEqual(s,seat)),`seat ${tx},${ty} from ${f.x},${f.y}`);
 }
});

test('a seat is where something to sit on is drawn, at that height',()=>{
 // the editor's Gothic chairs may stand anywhere, even under a table: gothicFurniture and seats.guard hold them
 const layout={...SHIPPED_CELLA_LAYOUT,props:SHIPPED_CELLA_LAYOUT.props.filter(p=>!isGothicFurniture(p.asset))};
 const root=new THREE.Group();buildMonasteryLevel(root,createMonasteryFloor(layout),null,()=>null);root.updateMatrixWorld(true);
 root.getObjectByName('refectory-figures')!.removeFromParent();
 const meshes:THREE.Mesh[]=[];root.traverse(o=>{if((o as THREE.Mesh).isMesh)meshes.push(o as THREE.Mesh);});
 for(const seat of houseFurniture(layout).flatMap(placesOf)){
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

const COL=CHURCH_AT.x/S,ROW=CHURCH_AT.z/S;
const atChurch=(col:number,row:number,dir:Direction):GameState=>({...createInitialGameState(1465,true),floor:PRECINCT,x:col+COL,y:row+ROW,dir,enemies:[],relief:undefined});

test('every bench and choir stall of the church can be sat on by one who stands inside',()=>{
 assert.equal(CHURCH_SEATS.length,36,'two places on each of the six wall benches, one in each of the 24 stalls');
 for(const seat of CHURCH_SEATS){
  const col=Math.floor(seat.x/S)-COL,row=Math.floor(seat.z/S)-ROW;
  // from the seat's own square when one can stand there, else facing it from beside
  const from=[{col,row,dir:0 as Direction},...VECTORS.map(([dx,dy],dir)=>({col:col-dx,row:row-dy,dir:dir as Direction}))]
   .filter(f=>churchSquare(f.col,f.row)==='floor');
  assert.ok(from.some(f=>seatsInReach(atChurch(f.col,f.row,f.dir),[]).some(o=>o.x===seat.x&&o.z===seat.z)),`seat at church square ${col},${row}`);
 }
});

test('no church seat is taken through the wall from outside',()=>{
 // south of the south wall, facing the bench that stands behind it
 assert.equal(churchSquare(5,11),null);
 assert.equal(seatsInReach(atChurch(5,11,0),[]).length,0);
 assert.equal(seatsInReach(atChurch(5,9,2),[]).length,2,'from inside the same bench is offered, both its places');
});

test('where the prior sits nobody else does; beside him one may',()=>{
 const prior=createAugustin();
 assert.equal(onHisSeat(prior),false,'he reads');
 assert.equal(onHisSeat({...prior,phase:'going'}),false,'he is on his way');
 assert.equal(onHisSeat({...prior,phase:'settling',timer:0}),false,'he waits for his place');
 assert.equal(onHisSeat({...prior,phase:'settling',timer:.4}),true);
 assert.equal(onHisSeat({...prior,phase:'sitting'}),true);
 assert.equal(onHisSeat({...prior,phase:'rising'}),true);
 // the east bench, seen from the aisle before it
 const s=house(15,5,1);
 assert.equal(seatsInReach(s,[]).length,1);
 assert.equal(seatsInReach(s,[PRIOR_SEAT]).length,0);
 assert.equal(seatsInReach(house(15,6,1),[PRIOR_SEAT]).length,1,'the next square of the same bench');
});

test('a closed piece is offered to nobody; a long one has a place for each sitter',()=>{
 const abbots=HOUSE_FURNITURE.filter(f=>f.closed);
 assert.deepEqual(abbots.map(f=>f.closed),['opatovo křeslo']);
 assert.deepEqual(abbots.flatMap(placesOf),[]);
 assert.equal(placesOf({family:'bench',x:0,z:0,top:.6,yaw:0,length:3.3}).length,3);
 assert.equal(placesOf({family:'bench',x:0,z:0,top:.6,yaw:0}).length,1);
});
