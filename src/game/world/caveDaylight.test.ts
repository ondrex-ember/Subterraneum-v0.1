import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CAVE_SKYLIGHT,CAVE_HIGH_DOOR,skylightShape,caveSkyProfile} from './caveDaylight';
import {getPresetAtmosphere} from '../titleAtmosphere';
import {CaveChunkRenderer} from './caveChunkRenderer';
import {createInitialGameState} from '../engine';
import {makeRoofSampler} from './caveAppearance';
import {getTile,patchTile} from './worldStore';
import {generateChunk} from './generateChunk';

const stateAt=(x:number,y:number,version:1|2=2,seed=1465)=>{
 const s=createInitialGameState(seed,true);s.floor=3;s.world.generatorVersion=version;s.world.breached=true;s.x=x;s.y=y;return s;
};
test('authored daylight anchors exist for both generator versions and do not alter any tile contract',()=>{
 for(const seed of [0,1465,570334,0xffffffff])for(const version of [1,2] as const){
  const first=generateChunk(seed,version,CAVE_SKYLIGHT.cx,CAVE_SKYLIGHT.cy);
  const second=generateChunk(seed,version,CAVE_HIGH_DOOR.cx,CAVE_HIGH_DOOR.cy);
  assert.equal(first.tiles[(CAVE_SKYLIGHT.ty%16)*16+CAVE_SKYLIGHT.tx].kind,'floor');
  assert.equal(second.tiles[CAVE_HIGH_DOOR.ty*16+CAVE_HIGH_DOOR.tx].kind,'floor');
  assert.equal(second.tiles[(CAVE_HIGH_DOOR.ty-1)*16+CAVE_HIGH_DOOR.tx].kind,'wall');
 }
});
test('shaft mesh replaces the ceiling only at the irregular opening; sealed door is inset in the high wall',()=>{
 const s=stateAt(7,16),snapshot=JSON.stringify(s),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,1);
 r.root.updateMatrixWorld(true);
 const first=r.root.getObjectByName('Cave 0,1')!,second=r.root.getObjectByName('Cave 0,0')!;
 assert.equal(first.userData.daylight,'natural_skylight');assert.equal(second.userData.daylight,'high_door');
 assert.equal(first.getObjectByName('natural_skylight')!.userData.decorativeOnly,true);
 assert.equal(second.getObjectByName('high_door')!.userData.decorativeOnly,true);
 assert.equal(r.root.children.filter(n=>n.userData.daylight).length,2);
 const roof=makeRoofSampler(s.world.seed,(x,y)=>!['wall','fixture'].includes(getTile(s,x,y)?.kind??'wall'),2);
 const shape=skylightShape(roof),mx=shape.start[0],mz=shape.start[2];
 assert.equal(shape.outer.length,8);assert.ok(shape.crown.every(p=>p[1]>shape.start[1]+1));
 const ray=new THREE.Raycaster(new THREE.Vector3(mx,1,mz),new THREE.Vector3(0,1,0));
 const rock=first.getObjectByName('merged cave rock') as THREE.Mesh;
 const regularRoof=roof(mx,mz);
 const hits=ray.intersectObject(rock,false);
 assert.ok(!hits.length||hits[0].point.y>regularRoof+.15,'the original solid ceiling must not remain across the aperture');
 ray.set(new THREE.Vector3(mx+1.25,1,mz),new THREE.Vector3(0,1,0));
 assert.ok(Math.abs(ray.intersectObject(rock,false)[0].point.y-roof(mx+1.25,mz))<.35);
 const wall=second.getObjectByName('merged cave rock') as THREE.Mesh,x=(CAVE_HIGH_DOOR.tx+.5)*3,z=CAVE_HIGH_DOOR.ty*3;
 ray.set(new THREE.Vector3(x,CAVE_HIGH_DOOR.base+1,z+2),new THREE.Vector3(0,0,-1));
 assert.ok(ray.intersectObject(wall,false)[0].point.z<z-.60,'doorway is recessed, not a sticker in front of rock');
 ray.set(new THREE.Vector3(x,1.46,z+2),new THREE.Vector3(0,0,-1));
 assert.ok(ray.intersectObject(wall,false)[0].point.z>=z-.01,'unbroken ground-level wall');
 assert.equal(getTile(s,CAVE_HIGH_DOOR.tx,CAVE_HIGH_DOOR.ty-1)?.kind,'wall');
 assert.ok(second.getObjectByName('closed oak door'));assert.ok(second.getObjectByName('forged fittings'));
 const light=r.root.getObjectByName('steady daylight') as THREE.SpotLight;
 assert.ok(light.isSpotLight&&!light.castShadow&&light.intensity>0&&light.position.y>light.target.position.y);
 for(const node of [first,second]){
  assert.equal(node.getObjectByName('steady daylight'),undefined,'no light allocation in a streamed chunk');
  const beam=node.getObjectByName('daylight volume') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  assert.ok(beam.material.transparent&&!beam.material.depthWrite&&beam.material.depthTest);
 }
 assert.ok(second.getObjectByName('oil lamp in transom'));
 const lampBeam=second.getObjectByName('daylight volume') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
 assert.ok(lampBeam.material.uniforms.shaftColor.value.r>lampBeam.material.uniforms.shaftColor.value.b);
 assert.equal(JSON.stringify(s),snapshot);r.dispose();
});
test('daylight volumes are disposed on streamer eviction; blocked landmark never opens a new path',()=>{
 const s=stateAt(7,16),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,0);
 const old=r.root.getObjectByName('Cave 0,1')!.getObjectByName('daylight volume') as THREE.Mesh;
 let geo=false,mat=false;old.geometry.addEventListener('dispose',()=>geo=true);
 (old.material as THREE.Material).addEventListener('dispose',()=>mat=true);
 patchTile(s,CAVE_SKYLIGHT.tx,CAVE_SKYLIGHT.ty,{kind:'wall'});
 for(let i=0;i<9;i++)r.update(s,1);
 assert.equal(geo,true);assert.equal(mat,true);
 assert.equal(r.root.getObjectByName('Cave 0,1')!.userData.daylight,undefined);
 assert.equal(getTile(s,CAVE_SKYLIGHT.tx,CAVE_SKYLIGHT.ty)?.kind,'wall');
 s.x=160;s.y=160;
 for(let i=0;i<9;i++)r.update(s,2);
 assert.ok(r.root.children.every(n=>!n.userData.daylight));
 r.dispose();
});


test('daylight follows real sky transmission, while the yellow oil lamp does not depend on weather or torch',()=>{
 const day=getPresetAtmosphere('sunny_day'),rain=getPresetAtmosphere('rainy_day'),night=getPresetAtmosphere('dark_rain_night');
 assert.ok(caveSkyProfile(day).strength>caveSkyProfile(rain).strength*3);
 assert.ok(caveSkyProfile(rain).strength>caveSkyProfile(night).strength*5);
 const s=stateAt(7,16),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,i/10,25,62,day);
 const sky=r.root.getObjectByName('natural_skylight')!,door=r.root.getObjectByName('high_door')!;
 const density=(g:THREE.Object3D)=>(g.getObjectByName('daylight volume') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>).material.uniforms.density.value as number;
 const clear=density(sky),oil=density(door);
 const l=r.root.getObjectByName('steady daylight') as THREE.SpotLight;
 const lights=()=>{let n=0;r.root.traverse(o=>{if(o instanceof THREE.Light)n++;});return n;};
 assert.equal(lights(),2);
 for(let i=0;i<20;i++)r.update(s,1+i*.5,25,62,night);
 assert.ok(density(sky)<clear*.08);
 assert.ok(Math.abs(density(door)-oil)<.008);
 r.update(s,12,19,7,night);
 assert.equal(r.root.getObjectByName('steady daylight'),l);
 assert.ok(l.intensity>85&&l.color.r>l.color.b*2&&l.visible);
 s.x=160;s.y=160;
 for(let i=0;i<9;i++)r.update(s,13+i*.5,480,480,night);
 assert.equal(lights(),2);assert.equal(l.intensity,0);
 r.dispose();
});


test('the transom projects forward only, with local floor bounce and preserved ground illuminance',()=>{
 const s=stateAt(6,5),r=new CaveChunkRenderer();
 for(let i=0;i<9;i++)r.update(s,0,19.5,12,getPresetAtmosphere('dark_rain_night'));
 r.root.updateMatrixWorld(true);
 const portal=r.root.getObjectByName('high_door')!;
 const spot=r.root.getObjectByName('steady daylight') as THREE.SpotLight;
 const bounce=r.root.getObjectByName('aperture bounce') as THREE.PointLight;
 const source=spot.getWorldPosition(new THREE.Vector3()),landing=spot.target.getWorldPosition(new THREE.Vector3());
 // The lamp itself is still visibly recessed behind the bars.
 assert.ok(portal.getObjectByName('oil flame')!.getWorldPosition(new THREE.Vector3()).z<source.z);
 const doorMeshes=['closed oak door','forged fittings','carved stone portal'];
 for(const name of doorMeshes){
  const bounds=new THREE.Box3().setFromObject(portal.getObjectByName(name)!);
  assert.ok(bounds.max.z<source.z,name+' is behind the exit plane, not in the direct cone');
  assert.ok(bounds.distanceToPoint(bounce.position)>bounce.distance,name+' is outside floor bounce');
 }
 const direction=landing.clone().sub(source).normalize();
 assert.ok(direction.angleTo(new THREE.Vector3(0,0,1))+spot.angle<Math.PI/2,'even the outermost light ray goes into the cave');
 assert.ok(Math.abs(Math.tan(spot.angle)*source.distanceTo(landing)-1.25)<.001,'same spot radius at ground');
 // Compare Three.js inverse-square + range falloff to the v7.16 projection
 // at the actual floor landing. The source shift must not dim the floor.
 const spec=portal.userData.beam as {start:number[];landing:number[];near:number;far:number;intensity:number};
 const length=new THREE.Vector3(...spec.start as [number,number,number]).distanceTo(landing);
 const previousDistance=length+spec.near/(spec.far-spec.near)*length;
 const irradiance=(intensity:number,d:number,range:number)=>intensity/(d*d)*Math.pow(1-Math.pow(d/range,4),2);
 const previous=irradiance(spec.intensity,previousDistance,previousDistance*1.8);
 const next=irradiance(spot.intensity,source.distanceTo(landing),spot.distance);
 assert.ok(Math.abs(previous-next)/previous<.005,'the floor receives the same central direct irradiance');
 assert.ok(bounce.intensity>0&&bounce.intensity<.1&&bounce.position.distanceTo(landing)<.5);
 assert.equal(spot.castShadow,false);
 let lights=0;r.root.traverse(o=>{if(o instanceof THREE.Light)lights++;});assert.equal(lights,2);
 r.dispose();
});
