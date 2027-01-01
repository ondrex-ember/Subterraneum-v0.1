// Guard of docs/LET-VENKU.md: out through the bifora of the Cella and home again, and no wall on the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMonasteryVisit} from './engine';
import {FLYERS} from './flyers';
import {createFlyMotion,stepFly,type FlyMotion,type FlyWorld} from './muscaMotion';
import {atOpening,flightView,insideMap,outdoorWorld,placeFly,windLevel,INSIDE_BACK,OUTSIDE_START,WINDOW_IN,WINDOW_OUT} from './outdoorFlight';
import {OutdoorRayIndex} from './outdoorRayIndex';
import {createPrecinct,PRECINCT,PRECINCT_H,PRECINCT_W} from './precinctData';
import {buildPrecinct} from './precinctView';

const NORTH=-Math.PI/2,SOUTH=Math.PI/2;
const eyes=(x:number,y:number,z:number,yaw:number):FlyMotion=>createFlyMotion(x,y,z,yaw);
/** Flies straight on until `until` or the time is up; says whether it got there. */
const fly=(f:FlyMotion,w:FlyWorld,seconds:number,until:(f:FlyMotion)=>boolean=()=>false,forward=1)=>{
 for(let t=0;t<seconds;t+=.05){stepFly(f,w,{forward,strafe:0,vertical:0,yaw:f.yaw},.05);if(until(f))return true;}
 return false;
};

test('one passes the window only close to it, within its frame, pushing on',()=>{
 const at=eyes(WINDOW_IN.x+.4,2.1,WINDOW_IN.z-.3,SOUTH);
 assert.equal(atOpening(WINDOW_IN,at,1),true);
 assert.equal(atOpening(WINDOW_IN,at,0),false,'only hovering');
 assert.equal(atOpening(WINDOW_IN,eyes(WINDOW_IN.x,2.1,WINDOW_IN.z-.3,NORTH),1),false,'headed back into the room');
 assert.equal(atOpening(WINDOW_IN,eyes(WINDOW_IN.x,2.1,WINDOW_IN.z-1,SOUTH),1),false,'still a step short');
 assert.equal(atOpening(WINDOW_IN,eyes(WINDOW_IN.x+1.2,2.1,WINDOW_IN.z-.3,SOUTH),1),false,'beside the frame');
 assert.equal(atOpening(WINDOW_IN,eyes(WINDOW_IN.x,3.4,WINDOW_IN.z-.3,SOUTH),1),false,'over the head of it');
 const on=eyes(WINDOW_IN.x,2.1,WINDOW_IN.z-.3,SOUTH);on.normal=new THREE.Vector3(0,0,-1);
 assert.equal(atOpening(WINDOW_IN,on,1),false,'one who walks on the wall stays');
});
test('whoever has just passed is not at once passed back',()=>{
 const f=eyes(0,1,0,0);
 placeFly(f,OUTSIDE_START);assert.equal(atOpening(WINDOW_OUT,f,1),false);
 placeFly(f,INSIDE_BACK);assert.equal(atOpening(WINDOW_IN,f,1),false);
 assert.equal(f.speed,0);assert.equal(f.normal,null);
});
test('the view from outside is the same game seen from the grounds, and the game itself is left as it was',()=>{
 const s=createMonasteryVisit(),before=JSON.stringify(s),v=flightView(s);
 assert.equal(v.floor,PRECINCT);assert.notEqual(s.floor,PRECINCT);assert.equal(v.activeEnemyId,null);
 assert.equal(v.monastery,s.monastery);assert.equal(JSON.stringify(s),before);
});
test('out of doors it flies as fast as its profile says, up to its ceiling, and not off the map',()=>{
 const v=flightView(createMonasteryVisit()),open=(ready=true)=>outdoorWorld(v,()=>undefined,()=>ready),o=FLYERS.musca.outdoor;
 const low=eyes(60,1,60,0);fly(low,open(),1);assert.ok(Math.abs(low.speed-FLYERS.musca.air)<.05,'low '+low.speed);
 const high=eyes(60,30,60,0);fly(high,open(),1);assert.ok(Math.abs(high.speed-o.air)<.05,'high '+high.speed);
 const up=eyes(60,2,60,0);for(let i=0;i<400;i++)stepFly(up,open(),{forward:0,strafe:0,vertical:1,yaw:0},.05);
 assert.ok(up.position.y>o.ceiling-1&&up.position.y<=o.ceiling+1,'ceiling '+up.position.y);
 const waiting=eyes(60,30,60,0);fly(waiting,open(false),1);assert.equal(waiting.position.x,60,'nothing drawn yet, nothing moves');
 const out=eyes(8,30,60,Math.PI);fly(out,open(),4);assert.ok(insideMap(out.position));assert.ok(out.position.x<3);
 assert.equal(insideMap({x:PRECINCT_W*3,z:PRECINCT_H*3}),false);
});
test('the wind is heard more the higher and the faster, and never louder than full',()=>{
 assert.ok(windLevel(2,0)>0);assert.ok(windLevel(30,0)>windLevel(2,0));assert.ok(windLevel(2,13)>windLevel(2,0));
 assert.ok(windLevel(500,500)<=1);assert.ok(windLevel(-1,-1)>=0);
});
test('the abbey as it is drawn: the way back through the window is open, the walls are shut',()=>{
 const m=()=>new THREE.MeshStandardMaterial(),root=new THREE.Group();
 buildPrecinct(root,createPrecinct(),{wall:m(),trim:m(),base:m(),wood:m(),iron:m(),roof:m(),flame:()=>null},false);
 const index=new OutdoorRayIndex(root),ray=new THREE.Raycaster(),v=flightView(createMonasteryVisit());
 const w=outdoorWorld(v,(o,d,far)=>{
  ray.set(o,d);ray.near=.001;ray.far=far;const h=index.intersect(ray).find(h=>!!h.face);
  if(!h?.face)return;
  const normal=h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
  if(normal.dot(d)>0)normal.negate();return {point:h.point.clone(),normal,distance:h.distance};
 },()=>true);
 for(const dx of [-.6,0,.6]){
  const f=eyes(WINDOW_OUT.x+dx,2.1,WINDOW_OUT.z+3,NORTH);
  assert.ok(fly(f,w,2,g=>atOpening(WINDOW_OUT,g,1)),'home through the window at '+dx+', stopped at z '+f.position.z.toFixed(2));
 }
 // from where the eyes come out: on for a long while, and back to the very window
 const f=eyes(0,0,0,0);placeFly(f,OUTSIDE_START);fly(f,w,1);
 assert.ok(f.position.z>OUTSIDE_START.z+3,'the garden lies open before the window');
 f.yaw=NORTH;assert.ok(fly(f,w,4,g=>atOpening(WINDOW_OUT,g,1)));
 // beside the window the same front is a wall, from wherever and however fast one comes at it
 for(const [dx,y] of [[2.5,2.1],[-2.5,2.1],[2.5,1],[-2.5,3]]){
  const g=eyes(WINDOW_OUT.x+dx,y,WINDOW_OUT.z+6,NORTH);fly(g,w,3);
  assert.ok(g.position.z>WINDOW_OUT.z,'through the front of the house at '+dx+','+y+': z '+g.position.z.toFixed(2));
 }
});
