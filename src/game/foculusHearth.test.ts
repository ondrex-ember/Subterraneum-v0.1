import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {FOCULUS_HEARTH as F,createFoculusHearth,createFoculusChimneyTop,createHearthToolFallback,foculusRoofOpening,foculusRoofY,hearthOpening} from './foculusHearth';
import {buildMonasteryLevel} from './monasteryGeometry';
import {createMonasteryFloor,createMonasteryState,FACILITIES} from './monasteryData';

const m=new THREE.MeshStandardMaterial(),stone={wall:m,carved:m,trim:m,soot:m,relief:m};
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
const cast=(g:THREE.Object3D,origin:THREE.Vector3,dir:THREE.Vector3)=>{
 g.updateMatrixWorld(true);const meshes:THREE.Mesh[]=[];g.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o);});return new THREE.Raycaster(origin,dir).intersectObjects(meshes,false);
};
const close=(a:number,b:number,t=.015)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);

test('Foculus Maior: true hearth aperture, floor-level stone slab, recessed masonry and dimensions',()=>{
 const h=createFoculusHearth(stone);
 const outline=hearthOpening();close(Math.max(...outline.map(p=>p[1])),F.crown,.001);
 close(Math.max(...outline.map(p=>p[0]))-Math.min(...outline.map(p=>p[0])),F.opening,.001);
 for(const x of [F.x-.65,F.x,F.x+.65]){
  const hits=cast(h,v(x,.75,4.50),v(0,0,-1));
  assert.ok(hits.length,`solid fireback at ${x}`);assert.ok(hits[0].point.z<F.wallZ-.65,`blocked aperture at ${hits[0].point.z}`);
  const lintel=cast(h,v(x,1.94,4.50),v(0,0,-1));
  assert.ok(lintel[0].point.z>F.wallZ,'stone lintel in front of the opening');
 }
 const slab=cast(h,v(F.x,.65,3.43),v(0,-1,0));close(slab[0].point.y,.08,.04);
 const box=new THREE.Box3().setFromObject(h);assert.ok(box.max.z<=F.hearthFront+.015);
 assert.ok(h.children.filter(o=>o.name.startsWith('voussoir-')).length===13);
 assert.equal(h.children.filter(o=>o.name==='rib-corbel').length,2);
});
test('Foculus Maior: flue and roof chimney share their axis, hollow crown and cut-out fit',()=>{
 const s=F.shaft,h=createFoculusHearth(stone),top=createFoculusChimneyTop(m,m,m,m);
 const opening=foculusRoofOpening();
 close((opening.x0+opening.x1)/2,F.x,.001);close((opening.z0+opening.z1)/2,s.z,.001);
 close(opening.x1-opening.x0,s.width,.001);close(opening.z1-opening.z0,s.depth,.001);
 close(foculusRoofY(s.z),6.97183,.001);
 const bound=new THREE.Box3().setFromObject(top);close(bound.max.y,s.top,.001);assert.ok(s.top-foculusRoofY(s.z)>1.7);
 assert.equal(cast(top,v(s.x,9.5,s.z),v(0,-1,0)).length,0,'open crown, no cap across the flue');
 const thru=cast(h,v(s.x,5.70,s.z),v(0,-1,0));
 assert.ok(thru.length&&thru[0].point.y<.10,'vertical flue runs through the hollow firebox');
 const edge=cast(top,v(s.x+.55,9.5,s.z),v(0,-1,0));close(edge[0].point.y,s.top,.001);
});
test('Foculus Maior: golden asset fits between the 2.70 m fireplace and existing tea table, four separately named implements',async()=>{
 const b=readFileSync(new URL('../assets/subterraneum/monastery/props/foculus-hearth-tools.glb',import.meta.url));
 assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);
 assert.ok(b.length<900_000);
 const length=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+length).toString()),binary=b.subarray(20+length);
 assert.ok(j.images.length>=2,'embedded iron and wood surface textures');
 const triangles=j.meshes.flatMap((m:any)=>m.primitives).reduce((n:number,p:any)=>n+j.accessors[p.indices].count/3,0);
 assert.ok(triangles<15_000);assert.ok(j.meshes.length<=20);
 // Browser decodes the texture images; test the real geometry/transforms without the images.
 delete j.images;delete j.textures;delete j.samplers;
 for(const mat of j.materials){delete mat.normalTexture;delete mat.pbrMetallicRoughness?.baseColorTexture;}
 let text=JSON.stringify(j);while(Buffer.byteLength(text)%4)text+=' ';
 const head=Buffer.alloc(20);head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+Buffer.byteLength(text)+binary.length,8);head.writeUInt32LE(Buffer.byteLength(text),12);head.write('JSON',16);
 const out=Buffer.concat([head,Buffer.from(text),binary]);
 const gltf=await new GLTFLoader().parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 for(const name of ['stand','poker','ash_shovel','fire_tongs','birch_besom'])assert.ok(gltf.scene.getObjectByName(name),name);
 gltf.scene.position.set(F.tools.x,0,F.tools.z);
 const box=new THREE.Box3().setFromObject(gltf.scene),size=box.getSize(v(0,0,0));
 close(size.x,F.tools.width,.006);close(size.z,F.tools.depth,.006);close(box.max.y,F.tools.height,.006);
 assert.ok(box.min.x>F.x+F.width/2);assert.ok(box.max.x<13.5-2.07/2);
 assert.ok(box.min.z>=F.wallZ);assert.ok(box.max.z<3.6);
 const fallback=createHearthToolFallback(m,m),fb=new THREE.Box3().setFromObject(fallback);
 assert.ok(fb.max.x-fb.min.x<=.43&&fb.max.y<=F.tools.height);
});
test('Foculus Maior: original map station, shutters, fuel and candle state preserved; full room wall is open behind arch',()=>{
 const map=createMonasteryFloor(),root=new THREE.Group(),visual=buildMonasteryLevel(root,map,null,()=>null);
 assert.equal(map.tiles[1][3].facility,'hearth');assert.equal(map.tiles[1][2].facility,'window');assert.equal(map.tiles[1][4].facility,'tea');
 assert.match(FACILITIES.hearth.description,/Vestavěný kamenný krb/);
 const chamber=cast(root,v(F.x,.88,4.44),v(0,0,-1));assert.ok(chamber.length);
 assert.ok(chamber[0].point.z<2.8,`original flat wall must not block aperture: ${chamber[0].point.z}`);
 const fire=root.getObjectByName('foculus-maior-fire')!,tools=root.getObjectByName('foculus-maior-utensilia');
 assert.ok(fire&&tools);assert.equal(tools!.position.x,F.tools.x);assert.equal(tools!.position.z,F.tools.z);
 const s=createMonasteryState(),hearthLight=visual.lights.find(l=>l.x===F.x&&l.color===0xffbf7c)!;
 const candle=visual.lights.find(l=>l.x===F.x-1.10&&l.color===0xffc28a)!;
 visual.update(s,1);assert.ok(fire.visible&&hearthLight.baseIntensity>0&&candle.baseIntensity>0);
 visual.update({...s,fuel:0,candleLit:false},2);assert.equal(fire.visible,false);assert.equal(hearthLight.baseIntensity,0);assert.equal(candle.baseIntensity,0);
 visual.dispose();
});
