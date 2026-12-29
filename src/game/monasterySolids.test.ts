import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMonasteryVisit,getContextualInteractLabel,moveParty} from './engine';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {DAIS,monasterySolids,openOnFoot,PULPIT} from './monasterySolids';
import {BODY_R,settle,standing,stops} from './body';
import {isPartyTileWalkable,stepFree3DPosition} from './freeLook';
import {TILE_METERS as S} from './world/coords';
import type {GameState} from './types';

const house=(x:number,y:number,dir:0|1|2|3=0):GameState=>({...createMonasteryVisit(),x,y,dir});
/** The free view's own walk towards a point in metres: the body steps up, is stopped, and the squares follow. */
function walk(state:GameState,from:[number,number],way:[number,number][]){
 const solids=monasterySolids(state),body=standing(),pose={x:from[0]/S,y:from[1]/S};
 let s:GameState={...state,x:Math.floor(pose.x),y:Math.floor(pose.y)};
 for(const [tx,tz] of way){
  for(let i=0;i<600&&Math.hypot(tx/S-pose.x,tz/S-pose.y)>.04;i++){
   const yaw=Math.atan2(tz/S-pose.y,tx/S-pose.x);
   const moved=stepFree3DPosition(pose.x,pose.y,yaw,{forward:1,strafe:0,sprint:false},1/60,(a,b)=>isPartyTileWalkable(s,a,b),BODY_R/S,
    (fx,fy,nx,ny)=>stops(body,solids,fx*S,fy*S,nx*S,ny*S));
   pose.x=moved.x;pose.y=moved.y;
   settle(body,solids,pose.x*S,pose.y*S,1/60);
   const cx=Math.floor(pose.x),cy=Math.floor(pose.y);
   while(s.x!==cx||s.y!==cy){
    const dx=Math.sign(cx-s.x),dy=dx?0:Math.sign(cy-s.y),d=dx>0?1:dx<0?3:dy>0?2:0;
    const kind=(['forward','strafe_right','backward','strafe_left'] as const)[(d-s.dir+4)%4];
    const res=moveParty(s,kind,undefined,undefined,true,false,true);
    assert.ok(res.moved,`the party follows onto ${cx},${cy}`);s=res.state;
   }
  }
 }
 return {x:pose.x*S,z:pose.y*S,y:body.y,state:s};
}

test('the stairs lead up into the pulpit, and the pulpit is reached from nowhere else',()=>{
 const top=walk(house(16,4),[50.45,13.4],[[50.45,10.2]]);
 assert.ok(Math.abs(top.z-10.2)<.1,`got to ${top.z.toFixed(2)}`);
 assert.equal(top.y,PULPIT.top);
 assert.deepEqual([top.state.x,top.state.y],[16,3]);
 assert.equal(getContextualInteractLabel({...top.state,dir:3},true),'Pult předčitatele');
 const hall=walk(house(15,3),[46.5,10.2],[[50.4,10.2]]);
 assert.equal(hall.y,0);assert.ok(hall.x<PULPIT.x-PULPIT.front,'the front of the pulpit is a wall of wood');
 const down=walk(top.state,[top.x,top.z],[[50.45,13.4]]);
 assert.ok(down.y<=.01,'and one walks down again');
});

test('there is a way behind the abbot’s chair, and none through his table',()=>{
 const behind=walk(house(13,1),[40.5,4.5],[[41.6,3.7],[47,3.7],[49.5,4.5]]);
 assert.ok(Math.abs(behind.x-49.5)<.1&&Math.abs(behind.z-4.5)<.1,`got to ${behind.x.toFixed(2)},${behind.z.toFixed(2)}`);
 const half=walk(house(13,1),[40.5,4.5],[[41.6,3.7],[45.6,3.7]]);
 assert.equal(half.y,DAIS.top);assert.deepEqual([half.state.x,half.state.y],[15,1]);
 assert.equal(getContextualInteractLabel({...half.state,dir:2},true),'Opatův stůl');
 const front=walk(house(14,2),[44,7.5],[[44,3.7]]);
 assert.ok(front.z>DAIS.z+2.29,`stopped at ${front.z.toFixed(2)}`);
});

test('on the grid the pulpit and the table stay solid',()=>{
 const s=house(14,2);
 assert.equal(moveParty(s,'forward').moved,false);
 assert.equal(moveParty(s,'forward',undefined,undefined,false,false,true).moved,true);
 assert.equal(openOnFoot(createMonasteryFloor().tiles[4][13]),false,'the brothers’ tables stay as they were');
});

test('what one stands on is what is drawn',()=>{
 const root=new THREE.Group();buildMonasteryLevel(root,createMonasteryFloor(),null,()=>null);root.updateMatrixWorld(true);
 root.getObjectByName('refectory-figures')!.removeFromParent();
 const meshes:THREE.Mesh[]=[];root.traverse(o=>{if((o as THREE.Mesh).isMesh)meshes.push(o as THREE.Mesh);});
 const under=(x:number,z:number,from:number)=>new THREE.Raycaster(new THREE.Vector3(x,from,z),new THREE.Vector3(0,-1,0)).intersectObjects(meshes,false)[0]?.point.y??0;
 for(const s of PULPIT.stairs){
  const z=PULPIT.z+(s.x0+s.x1)/2+.05,y=under(50.4,z,s.top+.3);
  assert.ok(Math.abs(y-s.top)<.02,`stair at ${z.toFixed(2)}: drawn ${y.toFixed(2)}, stood on ${s.top}`);
 }
 assert.ok(Math.abs(under(50.4,10.2,1.6)-PULPIT.top)<.02,'floor of the pulpit');
 assert.ok(Math.abs(under(43.9,3.9,1)-DAIS.top)<.02,'the abbot’s step');
});
