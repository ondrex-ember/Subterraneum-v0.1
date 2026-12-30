import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCellaBookcase,createCellaBookcaseMaterials} from './cellaBookcase';

test('Cella bookcases: stable envelope, shared materials, diverse contents, valid batch UVs',()=>{
 const materials:THREE.Material[]=[],textures:THREE.Texture[]=[];
 const m=createCellaBookcaseMaterials(materials,textures);
 assert.equal(new Set(materials).size,materials.length);
 const counts:number[][]=[];
 for(let variant=0;variant<3;variant++){
  const group=createCellaBookcase(m,variant);
  const a=new THREE.Box3().setFromObject(group);
  assert.ok(a.min.x>=-.951&&a.max.x<=.951,'preserved cabinet width');
  assert.ok(a.min.y>=-.001&&a.max.y<=2.571,'preserved floor and height');
  assert.ok(a.min.z>=-.031&&a.max.z<=.551,'preserved depth');
  let books=0,rolls=0,spines=0;
  group.traverse(o=>{
   if(o.name==='codex')books++;
   if(o.name==='parchment-roll')rolls++;
   if(o instanceof THREE.Mesh){
    assert.ok(materials.includes(o.material as THREE.Material));
    const g=o.geometry;
    for(const n of ['position','normal','uv'])assert.ok(g.hasAttribute(n));
    const uv=g.getAttribute('uv');
    for(let i=0;i<uv.count;i++)assert.ok(Number.isFinite(uv.getX(i))&&Number.isFinite(uv.getY(i)));
    if(o.material===m.spine){
     spines++;
     for(let i=0;i<uv.count;i++)assert.ok(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1);
    }
    g.dispose();
   }
  });
  assert.ok(books>12&&rolls>=4);assert.equal(spines,books);
  counts.push([books,rolls]);
 }
 assert.ok(new Set(counts.map(c=>c.join(','))).size>=2,'different collections');
 materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
});
