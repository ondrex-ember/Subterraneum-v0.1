import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {torchAppearance,torchFlicker} from './torchAppearance';
import {TorchWetReflection,wetRockMask} from './torchWetReflection';
import {makeMatte} from './matteMaterial';
import {CaveChunkRenderer} from './world/caveChunkRenderer';
import {createInitialGameState} from './engine';
test('torch range, flux, flame scale and sparks follow fuel without changing mechanics',()=>{
 const full=torchAppearance(100,false,false),half=torchAppearance(50,false,false),dim=torchAppearance(10,false,false),dead=torchAppearance(0,false,false);
 assert.ok(full.range>12&&full.range<14);
 assert.ok(half.range>8&&half.range<10);
 assert.ok(dim.range>3&&dim.range<4);
 assert.equal(dead.range,0);assert.equal(dead.light,0);assert.equal(dead.sparks,0);assert.equal(dead.flameHeight,0);
 for(let f=1;f<=100;f++){
  const a=torchAppearance(f,false,false),previous=torchAppearance(f-1,false,false);
  for(const key of ['range','light','heat','flameHeight','flameWidth','sparks'] as const)assert.ok(a[key]>=previous[key]);
  for(let t=0;t<3;t+=.1){const flicker=torchFlicker(a,t);assert.ok(flicker.intensity>0&&flicker.intensity<1.3);assert.ok(Object.values(flicker).every(Number.isFinite));}
 }
 assert.equal(torchFlicker(dead,1).intensity,0);
 assert.equal(torchAppearance(100,true,true).sparks,0);assert.ok(torchAppearance(100,true,true).range<full.range);
 assert.equal(torchAppearance(NaN,false,false).lit,false);
});
test('only actual moisture accepts reflection, keeping dry rock and roof matte',()=>{
 assert.equal(wetRockMask(.12,'floor',0),0);
 assert.equal(wetRockMask(.24,'wall',.1),0);
 assert.equal(wetRockMask(.95,'roof',5),0);
 assert.ok(wetRockMask(.95,'floor',0)>0);
 assert.ok(wetRockMask(.95,'wall',0)>wetRockMask(.95,'wall',2));
 assert.ok(wetRockMask(.95,'wall',0)<.3);
 const reflection=new TorchWetReflection(),mat=new THREE.MeshStandardMaterial();
 reflection.bind(mat,'water');const hook=mat.onBeforeCompile;makeMatte(mat);reflection.bind(mat,'water');assert.equal(mat.onBeforeCompile,hook);
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
 hook.call(mat,shader as never,{} as THREE.WebGLRenderer);
 assert.ok(shader.fragmentShader.includes('directSpecular = vec3(0.0)'));
 assert.ok(shader.fragmentShader.includes('torchWetGlints'));
 assert.equal((shader.fragmentShader.match(/uniform vec4 torchWetLightPos/g)||[]).length,1);
 assert.ok(shader.vertexShader.includes('vTorchWetWorld=(modelMatrix*vec4(transformed,1.0)).xyz'));
 assert.equal(mat.roughness,1);assert.equal(mat.metalness,0);assert.equal(mat.envMap,null);
 mat.dispose();
});
test('reflection follows exact live light uniforms and clears extinguished/absent lights',()=>{
 const rig=new TorchWetReflection(),parent=new THREE.Group(),light=new THREE.PointLight(0xff9a42,8,13);
 parent.position.set(1,2,3);light.position.set(4,5,6);parent.add(light);
 rig.beginFrame(1);rig.setLight(0,light);
 assert.deepEqual(rig.positions.value[0].toArray(),[5,7,9,8]);assert.equal(rig.colors.value[0].w,13);
 light.intensity=0;rig.beginFrame(2);rig.setLight(0,light);assert.equal(rig.positions.value[0].w,0);
 light.intensity=6;rig.setLight(1,light);assert.equal(rig.positions.value[1].w,6);
 rig.beginFrame(3);assert.ok(rig.positions.value.every(p=>p.w===0));
});
test('cave wetness is packed in existing mesh without extra material groups or state changes',()=>{
 const r=new CaveChunkRenderer(),s=createInitialGameState(1465,true);s.floor=3;s.world.breached=true;s.x=55;s.y=11;
 const snap=JSON.stringify(s);r.update(s,1);const g=r.root.getObjectByName('Cave 3,0')!;
 const m=g.getObjectByName('merged cave rock') as THREE.Mesh;
 const a=m.geometry.getAttribute('torchWetness');
 assert.equal(a.count,m.geometry.getAttribute('position').count);
 assert.ok(Array.from(a.array).some(v=>v===1));assert.ok(Array.from(a.array).some(v=>v===0));
 assert.ok(m.geometry.groups.length<=4);assert.equal(JSON.stringify(s),snap);
 const builds=r.diagnostics.meshBuilds;for(let i=0;i<8;i++)r.update(s,i);const n=r.diagnostics.meshBuilds;r.update(s,10);assert.ok(n>=builds);assert.equal(r.diagnostics.meshBuilds,n);
 r.dispose();
});
