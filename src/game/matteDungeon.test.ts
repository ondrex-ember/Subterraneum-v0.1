import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeMatte,suppressSpecular,allowSubtleMetalReflection,matteTree} from './matteMaterial';
import {DungeonSpriteAtlas,DUNGEON_SPRITES,DUNGEON_ATLAS_LAYOUT,dungeonSpritePixels,spriteCell} from './dungeonSprites';
import {gothicFloorAO,gothicWallAO} from './gothicPolish';
import {caveStonePixels,createCaveSurface} from './world/caveStoneArt';

test('diffuse-only material disables the direct and indirect reflection terms, retains authored hooks and skips the one permitted metal material',()=>{
 const std=new THREE.MeshStandardMaterial({roughness:.2,metalness:.8});
 std.onBeforeCompile=shader=>{shader.fragmentShader+='\n// retained asset hook';};std.customProgramCacheKey=()=> 'asset';
 makeMatte(std);const hook=std.onBeforeCompile;makeMatte(std);assert.equal(std.onBeforeCompile,hook);
 assert.equal(std.roughness,1);assert.equal(std.roughnessMap,null);assert.equal(std.metalness,0);assert.equal(std.envMap,null);
 const shader={fragmentShader:'#include <lights_fragment_end>'};
 std.onBeforeCompile(shader as never,{} as THREE.WebGLRenderer);
 assert.match(shader.fragmentShader,/directSpecular = vec3\(0\.0\)/);
 assert.match(shader.fragmentShader,/indirectSpecular = vec3\(0\.0\)/);
 assert.match(shader.fragmentShader,/retained asset hook/);assert.match(std.customProgramCacheKey(),/asset\|diffuse-only/);
 assert.equal(suppressSpecular(suppressSpecular('no lights')),'no lights');
 const blade=allowSubtleMetalReflection(new THREE.MeshStandardMaterial({roughness:.72,metalness:.22}));const g=new THREE.Group(),geo=new THREE.BoxGeometry(1,1,1);
 g.add(new THREE.Mesh(geo,blade),new THREE.Mesh(geo,std));matteTree(g);assert.equal(blade.metalness,.22);assert.equal(blade.roughness,.72);std.dispose();blade.dispose();geo.dispose();
});
test('three distinct tileable cave surface swatches have baked colour relief, independent normals and nearest sampling',()=>{
 const wall=caveStonePixels('wall'),floor=caveStonePixels('floor'),roof=caveStonePixels('roof');
 assert.equal(wall.size,256);assert.deepEqual(wall,caveStonePixels('wall'));assert.notDeepEqual(wall.color,floor.color);assert.notDeepEqual(wall.color,roof.color);
 assert.notDeepEqual(wall.normal,wall.color);assert.ok(new Set(wall.color).size>40);
 const {map,normalMap}=createCaveSurface('wall');
 assert.equal(map.magFilter,THREE.NearestFilter);assert.equal(map.wrapS,THREE.RepeatWrapping);assert.equal(normalMap.colorSpace,THREE.NoColorSpace);map.dispose();normalMap.dispose();
});
test('baked tile edge shadows preserve precisely the tile bounds and leave open edges unshaded',()=>{
 const open=gothicFloorAO(0,3),closed=gothicFloorAO(1,3),wall=gothicWallAO(3,2.7);
 for(const g of [open,closed,wall]){g.computeBoundingBox();assert.ok(g.getAttribute('color').array.every(n=>n>0&&n<=1));}
 assert.ok(open.getAttribute('color').array.every(n=>n===1));
 assert.ok(closed.getAttribute('color').array.some(n=>n<.9));assert.deepEqual(open.boundingBox,closed.boundingBox);
 for(const g of [open,closed,wall])g.dispose();
});
test('pixel atlas includes genuine transparent silhouettes for every prop, with a single batched alpha-cutout shader',()=>{
 const pixels=dungeonSpritePixels(),{width:w,cell:s,cols}=DUNGEON_ATLAS_LAYOUT;
 for(let i=0;i<DUNGEON_SPRITES.length;i++){
  const x=i%cols*s,y=Math.floor(i/cols)*s;let filled=0;
  for(let yy=0;yy<s;yy++)for(let xx=0;xx<s;xx++)if(pixels[((y+yy)*w+x+xx)*4+3])filled++;
  assert.ok(filled>2&&filled<s*s*.94,DUNGEON_SPRITES[i]);
 }
 const a=new DungeonSpriteAtlas(),m=a.batch(['mushroom','broken_jar','web'],true);
 assert.equal(m.count,3);assert.equal((m.material as THREE.MeshLambertMaterial).isMeshLambertMaterial,true);
 assert.equal((m.material as THREE.Material).alphaTest,.5);assert.equal(a.texture.magFilter,THREE.NearestFilter);
 assert.deepEqual(Array.from(m.geometry.getAttribute('atlasCell').array),['mushroom','broken_jar','web'].flatMap(k=>spriteCell(k as never)));
 m.geometry.dispose();m.dispose();a.dispose();
});
