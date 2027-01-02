// Every body of the Admin Cella (docs/VTELENI.md): only the author, only in the room, free and harmless to the body left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {atDesk} from './admin';
import {ADMIN_BODIES,bodyBlocker} from './adminBodies';
import {CELLA_HOSTS,enterFree,flightFree,freeOffer} from './adminFlight';
import {showCellaMap} from './cellaLayout';
import {createInitialGameState} from './engine';
import {HOSTS,enterHost,type HostSpell} from './musca';
import {MONASTERY_FLOOR} from './monasteryData';
import type {GameState} from './types';

const cella=():GameState=>{const s=atDesk(createInitialGameState(1465,true));s.calm=0;return s;};
const spells=Object.keys(HOSTS) as HostSpell[];
const body=(s:GameState)=>JSON.stringify({party:s.party,calm:s.calm,at:[s.floor,s.x,s.y,s.dir],mode:s.mode});

test('every formula that takes a body has its friend in the Cella and its button in the list',()=>{
 for(const spell of spells){
  assert.ok(ADMIN_BODIES.some(b=>b.spell===spell),spell);
  const host=CELLA_HOSTS[spell],e=cella().enemies.find(e=>e.id===host.id)!;
  assert.deepEqual([e.sprite,e.floor,e.x,e.y],[HOSTS[spell].sprite,MONASTERY_FLOOR,host.x,host.y],spell);
 }
 assert.deepEqual(ADMIN_BODIES.map(b=>b.id),['musca','aranea','mater','vespertilio','monedula','felis']);
});
test('the author may take any of them from his room; nobody else may',()=>{
 const s=cella();
 for(const b of ADMIN_BODIES){
  assert.equal(bodyBlocker(s,b.id,true),null,b.id);
  assert.equal(bodyBlocker(s,b.id,false),'Jen v admin Celle');
  assert.equal(bodyBlocker(s,b.id),'Jen v admin Celle','outside the pocket the gate is shut');
  assert.equal(bodyBlocker({...s,x:2,y:2},b.id,true),'Jen z místnosti admin Celly');
  assert.equal(bodyBlocker({...s,mode:'title'},b.id,true),'Teď to nejde');
 }
});
test('what the preview of the public hides cannot be taken on; the cat has no formula to hide',()=>{
 const s=cella();showCellaMap(s.floors[MONASTERY_FLOOR]!,['aranea','monedula']);
 for(const b of ADMIN_BODIES)
  assert.equal(bodyBlocker(s,b.id,true)!==null,b.spell==='aranea'||b.spell==='monedula',b.id);
});
test('each friend is taken with no Calm, the body stays, and a lost friend comes back',()=>{
 for(const spell of spells){
  const s=cella(),before=body(s),whole=JSON.stringify(s),id=CELLA_HOSTS[spell].id;
  assert.equal(flightFree(s,true,spell),true,spell);
  const there=enterFree(s,true,spell);
  assert.notEqual(there,s,spell);
  assert.equal(body(there),before,spell);
  assert.equal(JSON.stringify(s),whole);
  const lost=cella();lost.enemies=lost.enemies.filter(e=>e.id!==id);
  assert.equal(enterFree(lost,true,spell).enemies.filter(e=>e.id===id&&e.hp>0).length,1,spell);
  assert.equal(freeOffer({enemies:new Map()},spell).id,id);
 }
});
test('without the pocket the rules of the game stay: no Calm, no body, and nothing is given free',()=>{
 for(const spell of spells){
  const s=cella();
  assert.equal(enterFree(s,false,spell),s,spell);
  assert.equal(enterHost(s,CELLA_HOSTS[spell].id,spell),s,spell);
 }
});
