import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTAINERS,LIBRARY,containerItems} from './library';
import {createInitialGameState,performHomeAction} from './engine';
import {CELLA_BOOKSHELVES,MONASTERY_FLOOR,facilityNote} from './monasteryData';
import {readExpedition,serializeExpedition} from './saveState';

const atShelf=()=>{
 const s=createInitialGameState(1465,true),shelf=CELLA_BOOKSHELVES[0];
 s.floor=MONASTERY_FLOOR;s.x=shelf.x;s.y=shelf.y;s.dir=shelf.dir;s.activeInscription=facilityNote('bookshelf');
 return s;
};

test('every id in a container stands in the library and every item can be opened',()=>{
 assert.equal(new Set(LIBRARY.map(i=>i.id)).size,LIBRARY.length);
 for(const ids of Object.values(CONTAINERS))for(const id of ids)assert.ok(LIBRARY.some(i=>i.id===id),id);
 for(const i of LIBRARY)assert.ok(i.pages?.length||i.map,i.id);
 assert.deepEqual(containerItems('cella').map(i=>i.kind),['book','map']);
});

test('studying the tome at the shelf gives the second step, once, and nothing goes to the bag',()=>{
 const s=atShelf(),next=performHomeAction(s,{kind:'study',item:'tractatus_araneis'});
 assert.equal(s.aranea,undefined);assert.equal(next.aranea,2);assert.deepEqual(next.bag,s.bag);
 assert.equal(performHomeAction(next,{kind:'study',item:'tractatus_araneis'}),next);
 assert.equal(performHomeAction(s,{kind:'study',item:'mappa_monasterii'}),s,'a map is only looked at');
 const away={...s,activeInscription:null};
 assert.equal(performHomeAction(away,{kind:'study',item:'tractatus_araneis'}),away);
});

test('the second step survives a save',()=>{
 const next=performHomeAction(atShelf(),{kind:'study',item:'tractatus_araneis'});
 const loaded=readExpedition(serializeExpedition(next));
 assert.equal(loaded.aranea,2);
});
