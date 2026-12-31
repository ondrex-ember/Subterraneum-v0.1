import {StaticRayIndex} from './staticRayIndex';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createWalk,stepWalk,type Point} from './monasteryWalk';
import {createBernard,stepBernard,restAfter,floorUnder,WAY_OUT,SEAT,FIRST_RISE,REST_MIN,REST_MAX,ROUND_SPEED,type BernardState,type Phase} from './bernardRound';

/** Somebody in a far corner of the refectory, in nobody's way. */
const COMPANY={x:50,z:26};
const run=(b:BernardState,seconds:number,eye:Point|null,each?:()=>void)=>{for(let t=0;t<seconds;t+=.05){stepBernard(b,.05,eye);each?.();}};

test('He sits until the player has been in the refectory for half a minute',()=>{
 const b=createBernard();
 run(b,120,null);run(b,120,{x:10,z:10});assert.equal(b.phase,'sitting');
 run(b,FIRST_RISE-1,COMPANY);assert.equal(b.phase,'sitting');
 run(b,2,COMPANY);assert.equal(b.phase,'rising');
});

test('He does not push his chair into somebody behind him',()=>{
 const b=createBernard();
 run(b,FIRST_RISE+20,{x:45,z:3.6});assert.equal(b.phase,'sitting');assert.equal(b.chair,0);
 run(b,1,COMPANY);assert.equal(b.phase,'rising');
});

test('One round: up, out, round the hall and back into his chair without a jump',()=>{
 const b=createBernard(),seen=new Set<Phase>();let x=b.x,z=b.z,up=0,t=0,left=0;
 while(!b.sits&&t<600){
  run(b,.05,COMPANY);t+=.05;seen.add(b.phase);
  assert.ok(Math.hypot(b.x-x,b.z-z)<=ROUND_SPEED*.05+2e-3,`jump at ${b.x.toFixed(2)}, ${b.z.toFixed(2)}`);
  assert.ok(Math.abs(b.up-up)<.08,'he neither pops up nor drops');
  x=b.x;z=b.z;up=b.up;
  if(b.phase==='round'){assert.ok(b.book&&b.staff,'book and staff go with him');assert.equal(b.up,1);assert.equal(b.chair,0);}
  if(b.phase==='rising'&&!left)left=t;
 }
 assert.deepEqual([...seen].sort(),['back','out','rising','round','settling','sitting']);
 assert.ok(t-left>100&&t-left<260,`away ${(t-left).toFixed(0)} s`);
 assert.deepEqual([b.x,b.z,b.yaw,b.up,b.chair,b.book,b.staff],[SEAT.x,SEAT.z,0,0,0,false,false]);
 assert.ok(b.timer>=REST_MIN&&b.timer<=REST_MAX);
 // And after his rest again, whether anyone is there or not
 run(b,b.timer+1,null);assert.equal(b.phase,'rising');
});

test('He rests between two and three minutes, not the same twice in a row',()=>{
 for(let n=1;n<80;n++){const s=restAfter(n);assert.ok(s>=REST_MIN&&s<=REST_MAX);assert.notEqual(s,restAfter(n+1));}
});

test('He waits for whoever stands in his way',()=>{
 const b=createBernard(),eye={x:42.4,z:3.7};let nearest=Infinity;
 run(b,FIRST_RISE+1,COMPANY);
 run(b,40,eye,()=>{nearest=Math.min(nearest,Math.hypot(b.x-eye.x,b.z-eye.z));});
 assert.equal(b.phase,'out');assert.ok(nearest>.9,`came within ${nearest.toFixed(2)} m`);assert.ok(b.gait<.05,'standing');
 run(b,18,COMPANY);assert.ok(b.staff&&(b.x<42.5||b.z>4),'on his way again');
});

test('The two of them never walk into each other',()=>{
 const b=createBernard(),brother=createWalk();let nearest=Infinity;
 for(let t=0;t<2400;t+=.05){
  stepBernard(b,.05,COMPANY,[brother]);
  stepWalk(brother,.05,COMPANY,{others:b.phase==='sitting'?[]:[b]});
  if(b.phase!=='sitting')nearest=Math.min(nearest,Math.hypot(b.x-brother.x,b.z-brother.z));
 }
 assert.ok(b.sits>=5,`only ${b.sits} rounds in forty minutes`);
 assert.ok(nearest>.9,`came within ${nearest.toFixed(2)} m`);
});

test('His way from the chair to the oval crosses only free floor',()=>{
 const map=createMonasteryFloor(),root=new THREE.Group();buildMonasteryLevel(root,map,null,()=>null);
 root.updateMatrixWorld(true);
 root.getObjectByName('refectory-figures')!.removeFromParent();
 assert.ok(root.getObjectByName('abbot-chair'));
 const meshes:THREE.Mesh[]=[];root.traverse(o=>{if((o as THREE.Mesh).isMesh)meshes.push(o as THREE.Mesh);});
 const index=new StaticRayIndex(meshes);
 const ray=new THREE.Raycaster(),from=new THREE.Vector3(),to=new THREE.Vector3();ray.far=.33;
 // The first step, sideways out of his chair, is taken with the chair pushed back
 for(let i=1;i<WAY_OUT.length-1;i++){
  const a=WAY_OUT[i],c=WAY_OUT[i+1],n=Math.ceil(Math.hypot(c.x-a.x,c.z-a.z)/.2);
  for(let k=0;k<=n;k++){
   const x=a.x+(c.x-a.x)*k/n,z=a.z+(c.z-a.z)*k/n;
   // The squares of the abbot's own table count as furniture: a wall there never is
   assert.notEqual(map.tiles[Math.floor(z/3)][Math.floor(x/3)].kind,'wall',`square under ${x.toFixed(1)}, ${z.toFixed(1)}`);
   for(const y of [.3,.9,1.5])for(let q=0;q<12;q++){
    const turn=q*Math.PI/6;ray.set(from.set(x,floorUnder(x,z)+y,z),to.set(Math.sin(turn),0,Math.cos(turn)));
    assert.equal(index.intersect(ray).length,0,`something at ${x.toFixed(2)}, ${y}, ${z.toFixed(2)}`);
   }
  }
 }
});
