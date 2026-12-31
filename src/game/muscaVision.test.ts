import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MuscaVision,muscaFacetGrid,muscaVerticalFov} from './muscaVision';

test('Musca optics: one wide playable view, with additional width in portrait and a bounded vertical FOV',()=>{
  assert.equal(muscaVerticalFov(16/9),94);
  assert.ok(muscaVerticalFov(9/16)>94);
  assert.equal(muscaVerticalFov(.2),118);
  const h=(a:number)=>2*Math.atan(Math.tan(muscaVerticalFov(a)*Math.PI/360)*a)*180/Math.PI;
  assert.ok(h(16/9)>120);assert.ok(h(9/16)>80);
});

test('Musca optics: isotropic hex cells with bounded density in desktop and portrait buffers',()=>{
  for(const [w,h,a] of [[470,264,16/9],[130,230,9/16],[640,480,4/3],[120,120,1]]){
    const grid=muscaFacetGrid(w,h,a);
    assert.ok(Math.abs(grid.x/grid.y-a)<1e-8,'no stretched hexes');
    const short=Math.min(grid.x,grid.y);assert.ok(short>=28&&short<=58);
    assert.ok(Math.min(w,h)/short>=4.05,'multiple framebuffer pixels per cell');
  }
});

test('Musca optics: one fresh framebuffer copy and one lightweight draw per frame; resize and dispose release GPU resources',()=>{
  let width=470,height=264;
  const copies:THREE.FramebufferTexture[]=[],draws:{scene:THREE.Scene;camera:THREE.Camera}[]=[];
  const renderer={
    getDrawingBufferSize:(v:THREE.Vector2)=>v.set(width,height),
    copyFramebufferToTexture:(t:THREE.FramebufferTexture)=>copies.push(t),
    render:(scene:THREE.Scene,camera:THREE.Camera)=>draws.push({scene,camera}),
  } as unknown as THREE.WebGLRenderer;
  const pass=new MuscaVision();
  assert.equal(copies.length,0);assert.equal(draws.length,0);
  pass.paint(renderer,16/9,false);
  const tex=copies[0],quad=draws[0].scene.children[0] as THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  assert.equal(tex.image.width,470);assert.equal(tex.image.height,264);
  assert.equal(quad.material.uniforms.uFrame.value,tex);
  assert.equal(quad.material.uniforms.uDaylight.value,0);
  assert.equal(quad.material.depthTest,false);assert.equal(quad.material.toneMapped,false);
  assert.equal(tex.colorSpace,THREE.NoColorSpace);assert.equal(tex.minFilter,THREE.LinearFilter);
  pass.paint(renderer,16/9,true);
  assert.equal(copies[1],tex);assert.equal(draws.length,2);
  assert.equal(quad.material.uniforms.uDaylight.value,1);
  assert.equal(draws[1].scene,draws[0].scene);
  let disposed=0;tex.addEventListener('dispose',()=>disposed++);
  width=130;height=230;
  pass.paint(renderer,9/16,false);
  assert.equal(disposed,1);assert.notEqual(copies[2],tex);assert.equal(copies[2].image.width,130);
  copies[2].addEventListener('dispose',()=>disposed++);
  let geometry=0,material=0;
  quad.geometry.addEventListener('dispose',()=>geometry++);quad.material.addEventListener('dispose',()=>material++);
  pass.dispose();assert.equal(disposed,2);assert.equal(geometry,1);assert.equal(material,1);
  assert.equal(copies.length,3);assert.equal(draws.length,3);
});
