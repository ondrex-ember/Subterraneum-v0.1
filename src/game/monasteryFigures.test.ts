import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BERNARD_HELD,BERNARD_LAID,AUGUSTIN_POSE} from './monasteryFigures';

/** The description of a .glb file: its first chunk. */
const describe=(name:string)=>{
 const file=readFileSync(new URL(`../assets/subterraneum/monastery/figures/${name}.glb`,import.meta.url));
 return JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString()) as {
  nodes:{name:string}[];animations?:{name:string}[];skins?:unknown[];meshes:{extras?:{targetNames?:string[]}}[]};
};

test('Bernard’s file has what the refectory asks of it',()=>{
 const g=describe('bernard'),nodes=g.nodes.map(n=>n.name);
 assert.equal(g.skins?.length,1,'a skeleton');
 assert.deepEqual(g.animations?.map(a=>a.name).sort(),['Sit','Stand','Walk']);
 for(const n of [...BERNARD_HELD,...BERNARD_LAID])assert.ok(nodes.includes(n),n);
 assert.ok(g.meshes.some(m=>m.extras?.targetNames?.includes('sit')),'the habit folded over the chair');
});

test('The walking brother has a file of his own',()=>{
 assert.ok(describe('brother').meshes.length>0);
});

test('Augustin’s file has what the refectory asks of it',()=>{
 const g=describe('augustin'),nodes=g.nodes.map(n=>n.name);
 assert.equal(g.skins?.length,1,'a skeleton');
 assert.deepEqual(g.animations?.map(a=>a.name).sort(),['Augustin_Face_Idle','Augustin_Face_Talk','Augustin_Idle','Augustin_Walk']);
 // Every joint the sitting and reading poses turn is there, under the name the file gives it
 for(const name of Object.keys(AUGUSTIN_POSE))for(const n of name.endsWith('.')?[name+'L',name+'R']:[name])assert.ok(nodes.includes(n),n);
 assert.ok(g.meshes.some(m=>['Blink_L','Blink_R'].every(n=>m.extras?.targetNames?.includes(n))),'eyes that close');
});
