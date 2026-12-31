import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFlyMotion,flyView,flySurface,flyAcoustic,stepFly,toggleFlySnap,FLY_CLEARANCE,type FlyWorld,type FlyProbe} from './muscaMotion';
import {StaticRayIndex} from './staticRayIndex';
import {MuscaRayIndex} from './muscaRayIndex';
import {createMonasteryFloor} from './monasteryData';
import {buildMonasteryLevel} from './monasteryGeometry';
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const move=(f:ReturnType<typeof createFlyMotion>,w:FlyWorld,input:Partial<{forward:number;strafe:number;vertical:number;yaw:number}>,n:number)=>{for(let i=0;i<n;i++)stepFly(f,w,{forward:0,strafe:0,vertical:0,yaw:f.yaw,...input},.05);};
// Closed 6m test volume; query the exact first plane along a ray, with inward normal.
const planeProbe:FlyProbe=(p,d,far)=>{
 const faces=[{q:0,n:V(1,0,0),i:0},{q:6,n:V(-1,0,0),i:0},{q:0,n:V(0,1,0),i:1},{q:5,n:V(0,-1,0),i:1},{q:0,n:V(0,0,1),i:2},{q:6,n:V(0,0,-1),i:2}];
 const hits=faces.flatMap(({q,n,i})=>{if(n.dot(d)>=-1e-8)return [];const t=(q-p.getComponent(i))/d.getComponent(i);if(t<0||t>far)return [];const point=p.clone().addScaledVector(d,t);return [point.x,point.y,point.z].every((v,k)=>v>=-1e-6&&v<=(k===1?5:6)+1e-6)?[{point,normal:n,distance:t}]:[];});
 return hits.sort((a,b)=>a.distance-b.distance)[0];
};
const world:FlyWorld={geometry:true,probe:planeProbe,ground:()=>0,valid:(_,p)=>p.x>=0&&p.x<=6&&p.z>=0&&p.z<=6};
test('Musca climbs to the real ceiling, snaps upside-down, walks there, detaches and descends',()=>{
 const f=createFlyMotion(3,1,3,0);move(f,world,{vertical:1},80);
 assert.ok(Math.abs(f.position.y-(5-FLY_CLEARANCE))<1e-5);
 assert.equal(toggleFlySnap(f,world,1.1),true);assert.equal(flySurface(f),'ceiling');
 assert.ok(flyView(f,0).up.y<-.99);const x=f.position.x;move(f,world,{forward:1},12);assert.ok(f.position.x>x+.5);assert.equal(flySurface(f),'ceiling');
 assert.equal(toggleFlySnap(f,world,0),true);assert.equal(flySurface(f),'air');move(f,world,{vertical:-1},80);assert.ok(f.position.y>=FLY_CLEARANCE-1e-6&&f.position.y<.2);
});
test('Musca can adhere to a wall, walk up and steer in the surface tangent; never leaves the volume',()=>{
 const f=createFlyMotion(5.55,1,3,0);assert.ok(toggleFlySnap(f,world,0));assert.equal(flySurface(f),'wall');
 move(f,world,{forward:1},20);assert.ok(f.position.y>3);assert.ok(Math.abs(f.position.x-(6-FLY_CLEARANCE))<1e-6);
 move(f,world,{forward:1},40);assert.ok(f.position.y<=5&&f.position.x<=6);assert.ok(f.normal);
 assert.equal(toggleFlySnap(f,world,0),true);assert.equal(f.normal,null);
 const legacy={...world,geometry:false,probe:()=>undefined};const safe=createFlyMotion(3,1,3,0);move(safe,legacy,{vertical:1},60);assert.equal(safe.position.y,1.65);assert.equal(toggleFlySnap(safe,legacy,0),false);
});
test('Musca acoustic loop parameters follow movement, ascent, descent and attachment',()=>{
 const idle=flyAcoustic(0,0,false),up=flyAcoustic(2,2,false),down=flyAcoustic(2,-2,false),crawl=flyAcoustic(0,0,true);
 assert.ok(up.gain>idle.gain&&up.rate>down.rate&&up.lowpass>down.lowpass&&crawl.gain<idle.gain&&crawl.lowpass<idle.lowpass);
});
test('Musca reaches the REAL rendered Cella vault above her home tile, not a hardcoded ceiling',()=>{
 const map=createMonasteryFloor(),group=new THREE.Group(),visual=buildMonasteryLevel(group,map,null,()=>null);
 try{
  const root=group.getObjectByName('monastery-static')!;root.updateWorldMatrix(true,true);const meshes:THREE.Mesh[]=[];
  root.traverseVisible(o=>{if((o as THREE.Mesh).isMesh){const m=o as THREE.Mesh,materials=Array.isArray(m.material)?m.material:[m.material];if(materials.some(v=>!v.transparent&&v.visible))meshes.push(m);}});
  const index=new MuscaRayIndex(meshes),reference=new StaticRayIndex(meshes),ray=new THREE.Raycaster(),probe:FlyProbe=(p,d,len)=>{
   ray.set(p,d);ray.near=.001;ray.far=len;const h=index.intersect(ray).find(h=>h.face);if(!h?.face)return;
   const normal=h.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();if(normal.dot(d)>0)normal.negate();return {point:h.point,normal,distance:h.distance};
  };
  assert.ok(index.partitionCount>0,'Cella must actually use the accelerated triangle index');
  // Compare actual Cella surfaces with the former index, including its material/triangle tie ordering.
  for(let k=0;k<36;k++){
   const p=V(97.5+Math.sin(k*2.1)*1.1,1.04+(k%5)*.51,7.5+Math.cos(k*1.7)*1.1);
   const d=V(Math.cos(k),Math.sin(k*2),Math.sin(k)).normalize();
   ray.set(p,d);ray.near=.001;ray.far=k%3===0?8:.82;
   const hit=(h:THREE.Intersection[])=>h.map(x=>[x.object.id,x.faceIndex,x.distance,x.point.toArray(),x.face?.normal.toArray()]);
   assert.deepEqual(hit(index.intersect(ray)),hit(reference.intersect(ray)));
  }
  const w:FlyWorld={geometry:true,probe,ground:()=>0,valid:(_,p)=>map.tiles[Math.floor(p.z/3)]?.[Math.floor(p.x/3)]?.kind==='floor'};
  const f=createFlyMotion(32.5*3,1.04,2.5*3,0),roof=probe(f.position,V(0,1,0),8);assert.ok(roof&&roof.point.y>3.1&&roof.point.y<6);
  move(f,w,{vertical:1},90);assert.ok(f.position.y>3&&f.position.y<roof.point.y);assert.ok(roof.point.y-f.position.y<.25);
  assert.ok(toggleFlySnap(f,w,1.15));assert.ok(f.normal&&f.normal.y<-.20);assert.ok(flyView(f,0).up.y<0);
 }finally{visual.dispose();}
});
