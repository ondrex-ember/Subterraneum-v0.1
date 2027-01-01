// The fly of the Admin Cella (docs/ADMIN.md): no price, no reach, no harm to the body; the game itself is not changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {atDesk} from './admin';
import {enterFree,flightFree,freeOffer} from './adminFlight';
import {CELLA_FLY_HOME,CELLA_FLY_ID} from './cellaFly';
import {createInitialGameState} from './engine';
import {endMusca,enterHost} from './musca';
import type {GameState} from './types';

const cella=():GameState=>{const s=atDesk(createInitialGameState(1465,true));s.calm=0;return s;};
const fly=(s:GameState)=>s.enemies.find(e=>e.id===CELLA_FLY_ID)!;
const body=(s:GameState)=>JSON.stringify({party:s.party,calm:s.calm,at:[s.floor,s.x,s.y,s.dir],mode:s.mode});

test('only the author, only in the room, only while nothing else is going on',()=>{
 const s=cella();
 assert.equal(flightFree(s,true),true);
 assert.equal(flightFree(s,false),false);
 assert.equal(flightFree(s),false,'outside the pocket the gate is shut');
 assert.equal(flightFree({...s,x:2,y:2},true),false);
 assert.equal(flightFree({...s,activeInscription:{title:'a',latin:'b',body:'c'}},true),false);
 assert.equal(flightFree({...s,mode:'title'},true),false);
});
test('with no Calm at all she takes him in, the body stays as it was, and so it does on the way back',()=>{
 const s=cella(),before=body(s),whole=JSON.stringify(s),there=enterFree(s,true);
 assert.notEqual(there,s);
 assert.equal(body(there),before);
 assert.equal(JSON.stringify(s),whole);
 assert.match(there.logs[0]!.text,/Musca/);
 assert.equal(body(endMusca(there,false)),before);
});
test('a copy that has lost the fly gets her back, alive',()=>{
 const dead=cella();Object.assign(fly(dead),{hp:0,defeated:true,x:31,y:4});
 const gone=cella();gone.enemies=gone.enemies.filter(e=>e.id!==CELLA_FLY_ID);
 for(const s of [dead,gone]){
  const there=enterFree(s,true);
  assert.equal(there.enemies.filter(e=>e.id===CELLA_FLY_ID).length,1);
  assert.ok(fly(there).hp>0&&!fly(there).defeated);
  assert.deepEqual([fly(there).x,fly(there).y],[CELLA_FLY_HOME.x,CELLA_FLY_HOME.y]);
 }
});
test('the fly is taken where she is; with no word of her, at her own place',()=>{
 assert.deepEqual(freeOffer({enemies:new Map([[CELLA_FLY_ID,{wx:31.2,wz:3.7}]])}),{id:CELLA_FLY_ID,x:31.2,y:3.7});
 assert.deepEqual(freeOffer({enemies:new Map()}),{id:CELLA_FLY_ID,x:CELLA_FLY_HOME.x+.5,y:CELLA_FLY_HOME.y+.5});
});
test('the rule of the game stays: without the pocket she costs Calm and nothing is given free',()=>{
 const s=cella();
 assert.equal(enterFree(s),s);
 assert.equal(enterHost(s,CELLA_FLY_ID,'musca'),s,'no Calm, no fly');
 s.calm=50;
 assert.equal(enterHost(s,CELLA_FLY_ID,'musca').calm,38);
});
