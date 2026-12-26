import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {gothicStonePixels,createGothicStoneTextures} from './gothicPolish';
import {createWallSconceGroup,type SharedPropMaterials} from './gothicVaultGeo';
import {caveContactShade} from './world/caveAppearance';

test('polished masonry is deterministic and each surface has independent colour, normal and roughness',()=>{
 const wall=gothicStonePixels('wall',0),floor=gothicStonePixels('floor',0),roof=gothicStonePixels('vault',0);
 assert.deepEqual(wall,gothicStonePixels('wall',0));
 assert.notDeepEqual(wall.color,gothicStonePixels('wall',1).color);
 assert.notDeepEqual(wall.color,roof.color);
 assert.notDeepEqual(floor.color,wall.color);
 let matte=0,grout=0;
 for(let i=0;i<floor.rough.length;i+=4){
  const n=floor.normal[i+2];assert.ok(n>=128);
  if(floor.rough[i+1]>=238)matte++;
  if(floor.rough[i+1]>220)grout++;
 }
 assert.equal(matte,floor.rough.length/4);assert.ok(grout>100);
 assert.notDeepEqual(wall.color,wall.normal);
 const secret=gothicStonePixels('wall',0,true);
 assert.notDeepEqual(secret.color,wall.color);
 assert.deepEqual(secret.normal,wall.normal);
 const {map,normalMap,roughnessMap}=createGothicStoneTextures('floor',0,1);
 assert.equal(map.magFilter,THREE.NearestFilter);assert.equal(map.colorSpace,THREE.SRGBColorSpace);
 assert.equal(normalMap.colorSpace,THREE.NoColorSpace);assert.equal(roughnessMap.colorSpace,THREE.NoColorSpace);
 for(const t of [map,normalMap,roughnessMap])t.dispose();
});

test('sconce has one merged iron cage with the original flame nodes and no extra light',()=>{
 const std=new THREE.MeshStandardMaterial(),flame=new THREE.MeshBasicMaterial();
 const mats={forgedIron:std,flameCore:flame,flameOuter:flame} as SharedPropMaterials;
 const s=createWallSconceGroup(mats);
 assert.equal(s.children.length,3);assert.equal(s.children.filter(c=>c.name==='animated_flame').length,2);
 const iron=s.children.find(c=>c.name!=='animated_flame') as THREE.Mesh;
 assert.ok(iron.geometry.getAttribute('position').count>80);
 s.traverse(o=>assert.ok(!(o as THREE.Light).isLight));
 s.traverse(o=>{if((o as THREE.Mesh).isMesh)(o as THREE.Mesh).geometry.dispose();});
 (iron.material as THREE.Material).dispose();std.dispose();flame.dispose();
});
test('cave contact shade darkens corners and roof, without bands or tile changes',()=>{
 assert.equal(caveContactShade('floor',0,0,0,()=>true),1);
 assert.ok(caveContactShade('floor',0,0,0,()=>false)<.6);
 assert.ok(caveContactShade('roof',0,3,0,()=>true)<1);
 assert.ok(caveContactShade('wall',1,.1,1,()=>true)<caveContactShade('wall',1,2.1,1,()=>true));
 assert.equal(caveContactShade('water',0,0,0,()=>false),1);
});
