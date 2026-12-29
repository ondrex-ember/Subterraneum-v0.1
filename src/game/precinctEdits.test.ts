import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,isPassable} from './engine';
import {editsKey,noEdits,readPrecinctEdits,type PrecinctEdits} from './precinctEdits';
import {PRECINCT,SHIPPED_EDITS,createPrecinct,foldPrecinct,onMap,setPrecinctEdits,unfoldPrecinct} from './precinctData';

const painted=(squares:PrecinctEdits['squares']):PrecinctEdits=>({schemaVersion:1,squares});
const tile=(m:ReturnType<typeof createPrecinct>,x:number,y:number)=>{const p=onMap(x,y);return m.tiles[p.y][p.x];};

test('Painted ground: the way to the ponds that was cut by hand now lives in the file',()=>{
 const map=createPrecinct(),bare=createPrecinct(undefined,noEdits());
 for(const [x,y] of [[-5,-6],[-6,-6],[-6,-5]]){assert.equal(SHIPPED_EDITS.squares[x+','+y],'way');assert.ok(isPassable(tile(map,x,y)));}
 assert.ok(!isPassable(tile(bare,-5,-6)),'without the file the thorns stand there');
});
test('Painted ground: a brush plants and clears open ground, in the garden and in the woods',()=>{
 const map=createPrecinct(undefined,painted({'-9,11':'bush','-9,12':'tree','-9,13':'way','13,14':'way','14,11':'tree'}));
 assert.equal(tile(map,-9,11).yard,'hedge');assert.equal(tile(map,-9,12).yard,'tree');assert.equal(tile(map,-9,13).yard,'path');
 assert.equal(tile(map,13,14).silva?.ground,'path');assert.ok(isPassable(tile(map,13,14)));assert.ok(!isPassable(tile(map,14,11)));
 assert.notEqual(map.revision,createPrecinct(undefined,noEdits()).revision);
});
test('Painted ground: houses, walls, water, graves and the ways in stay as built',()=>{
 const bare=createPrecinct(undefined,noEdits());
 // the Cella, the wall, a fish pond, the churchyard, the ambit, a garden bed; then a door step, the ladder and a sluice
 for(const k of ['-2,2','-10,-2','-30,-8','-3,60','8,29','-7,8','3,7','-1,-4','-9,-7']){
  const [x,y]=k.split(',').map(Number);
  assert.deepEqual(tile(createPrecinct(undefined,painted({[k]:'tree'})),x,y),tile(bare,x,y),k);
 }
});
test('Painted ground: the file is read carefully and its mark does not depend on order',()=>{
 assert.equal(readPrecinctEdits({schemaVersion:2,squares:{}}),null);assert.equal(readPrecinctEdits(null),null);
 assert.deepEqual(readPrecinctEdits({schemaVersion:1,squares:{'1,2':'way','x':'way','3,4':'lava'}}),painted({'1,2':'way'}));
 assert.equal(editsKey(painted({'1,2':'way','3,4':'tree'})),editsKey(painted({'3,4':'tree','1,2':'way'})));
 assert.notEqual(editsKey(painted({'1,2':'way'})),editsKey(noEdits()));
});
test('Painted ground: whoever was saved where a tree has since grown stands beside it',()=>{
 const s=createInitialGameState(1465,true),at=onMap(-9,11);
 const saved=JSON.parse(JSON.stringify(foldPrecinct({...s,floor:PRECINCT,x:at.x,y:at.y})));
 const same=unfoldPrecinct(saved) as typeof s;assert.deepEqual([same.x,same.y],[at.x,at.y]);
 try{
  setPrecinctEdits(painted({'-9,11':'tree'}));
  const moved=unfoldPrecinct(saved) as typeof s;
  assert.ok(moved.x!==at.x||moved.y!==at.y);assert.ok(isPassable(moved.floors[PRECINCT].tiles[moved.y][moved.x]));
 }finally{setPrecinctEdits(null);}
});
