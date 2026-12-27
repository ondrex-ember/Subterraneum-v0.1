import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Arm,FINE,SCRIBE,SOLDIER,fistVoxels,forearmVoxels} from './voxelHands';
import {FirstPersonWeapons} from './firstPersonWeapons';
import {FLAME_H,FLAME_W,HandTorch,STILL_AIR,flamePace,paintFlame,torchVoxels} from './handTorch';
import {torchAppearance} from './torchAppearance';

test('a fist closes round its bar and never fills it; the left hand mirrors the right',()=>{
 for(const bar of [2.4,3,4]){
  const right=fistVoxels(SOLDIER,bar),left=fistVoxels(SOLDIER,bar,true);assert.equal(right.size,left.size);
  for(let y=-6;y<=6;y++)assert.ok(!right.has(0,y,0),`the bar is free at ${y}`);
  // Something of the hand on every side of the bar: palm, thumb in front, fingers behind, fingertips on the left
  const round=(dx:number,dz:number)=>[...Array(14).keys()].some(r=>[...Array(20).keys()].some(y=>right.has(dx*r,y-9,dz*r)));
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])assert.ok(round(dx,dz),`${dx},${dz}`);
  for(let x=4;x<12;x++)assert.equal(right.has(x,0,0),left.has(-x,0,0));
 }
 for(const v of [fistVoxels(SCRIBE,3),forearmVoxels(SCRIBE),torchVoxels()]){const g=v.geometry(FINE);assert.ok(g.index!.count/3<30000);for(const n of ['position','normal','color'])assert.ok(Array.from(g.getAttribute(n).array).every(Number.isFinite),n);}
});
test('the forearm reaches from the wrist towards the elbow wherever the weapon swings',()=>{
 const rig=new THREE.Group(),held=new THREE.Group(),m=new THREE.MeshBasicMaterial(),elbow=new THREE.Vector3(.8,-.6,.3);rig.add(held);
 const arm=new Arm(rig,held,SOLDIER,m,3,new THREE.Vector3(0,-.1,0),elbow);
 for(let i=0;i<20;i++){
  held.position.set(Math.sin(i)*.4,Math.cos(i)*.3,-.2);held.rotation.set(i*.3,i*.7,i);arm.follow();rig.updateMatrixWorld(true);
  const along=new THREE.Vector3(0,-1,0).applyQuaternion(arm.forearm.quaternion),want=elbow.clone().sub(arm.forearm.position).normalize();
  assert.ok(along.dot(want)>.999);assert.ok(arm.forearm.position.distanceTo(arm.fist.getWorldPosition(new THREE.Vector3()))<.13);
 }
 held.visible=false;arm.follow();assert.equal(arm.forearm.visible,false);arm.dispose();assert.ok(!rig.children.includes(arm.forearm));
});
test('every weapon has its hand; what is put away takes its arm along',()=>{
 const parent=new THREE.Group(),w=new FirstPersonWeapons(parent),eye=new THREE.Vector3(),arms=()=>parent.children.filter(c=>c instanceof THREE.Mesh&&c.visible).length;
 for(const o of [w.sword,w.dagger,w.staff,w.shield]){w.hide();o.visible=true;w.swing(.016,false,eye,0);assert.equal(arms(),2);}
 w.hide();w.flail.visible=true;w.swing(.016,false,eye,0);assert.equal(arms(),1);
 w.hide();w.swing(.016,false,eye,0);assert.equal(arms(),0);w.dispose();
});
test('the flame: calm in still air, hasty in a draught, smaller with less pitch, blue in gas, and it never leaves its picture',()=>{
 assert.equal(flamePace(),STILL_AIR);assert.equal(flamePace(1),1);assert.ok(STILL_AIR<.5);
 const p=new Uint8Array(FLAME_W*FLAME_H*4),lit=()=>{let n=0;for(let i=3;i<p.length;i+=4)if(p[i])n++;return n;},sum=(k:number)=>{let n=0;for(let i=k;i<p.length;i+=4)n+=p[i];return n;};
 const mean=(w:number,h:number)=>{let n=0;for(let t=0;t<40;t++){paintFlame(p,t*.13,w,h,0,false);n+=lit();}return n/40;};
 assert.ok(mean(26,64)>mean(18,40)&&mean(18,40)>mean(8,12)&&mean(8,12)>0);
 for(let t=0;t<60;t++){paintFlame(p,t*.21,30,76,Math.sin(t),false);assert.ok(sum(0)>sum(2));let edge=0;for(let x=0;x<FLAME_W;x++)edge+=p[((FLAME_H-1)*FLAME_W+x)*4+3];assert.equal(edge,0,'cut off at the top');}
 paintFlame(p,1,26,64,0,true);assert.ok(sum(2)>sum(0));
 const camera=new THREE.Group(),m=new THREE.MeshBasicMaterial(),t=new HandTorch(camera,m),at=new THREE.Vector3(.2,.1,-.9),full=torchAppearance(100,false,false);
 t.update(.5,true,at,.9,full,new THREE.Vector3(),0);const calm=t.clock;t.draught=1;t.update(.5,true,at,.9,full,new THREE.Vector3(),0);assert.ok(Math.abs(calm-.5*STILL_AIR)<1e-9&&Math.abs(t.clock-calm-.5)<1e-9);
 t.update(.1,false,at,.9,full,new THREE.Vector3(),0);assert.equal(t.root.visible,false);t.dispose();assert.equal(camera.children.length,0);
});
