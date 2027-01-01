import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState,createMonasteryVisit,interactDungeon} from './engine';
import {PUBLIC_EDITION,SLOT,areaOf,floorOpen} from './edition';
import {CLOSED_WAY,holdBack,intoOpen} from './editionGate';
import {STORAGE_KEY} from './saveState';

test('the full game has everything open and keeps its usual saved game',()=>{
 assert.equal(PUBLIC_EDITION,false);assert.equal(SLOT,'');assert.equal(STORAGE_KEY,'subterraneum_expedition_v6');
 for(const floor of [-2,-1,0,1,2,3,4,5,6,7,8,9,10])assert.ok(floorOpen(floor));
});
test('the public edition has only what lies below ground',()=>{
 assert.deepEqual([-2,-1,0,1,2,3,4,5,6,7,8,9,10].map(areaOf),['surface','house','surface','underground','underground','underground','underground','underground','underground','surface','underground','surface','underground']);
 assert.deepEqual([-2,-1,0,1,2,3,4,5,6,7,8,9,10].filter(f=>floorOpen(f,true)),[1,2,3,4,5,6,8,10]);
});
test('every way up is held, with a reason; moves below ground pass',()=>{
 const below=createInitialGameState(1465,true);
 for(const floor of [-1,-2,0]){
  const held=holdBack(below,{...below,floor,x:1,y:1},true);
  assert.deepEqual([held.floor,held.x,held.y],[below.floor,below.x,below.y]);assert.deepEqual(held.activeInscription,CLOSED_WAY);
 }
 const deeper={...below,floor:2};assert.equal(holdBack(below,deeper,true),deeper);
 const up={...below,floor:-1};assert.equal(holdBack(below,up,false),up);
});
test('the hatch of the cellars up to the Foculus is closed in the public edition',()=>{
 const s=createInitialGameState(1465,true),floor=s.floors[1];
 const y=floor.tiles.findIndex(r=>r.some(t=>t.kind==='foculus_up')),x=floor.tiles[y].findIndex(t=>t.kind==='foculus_up');
 s.x=x;s.y=y;const next=interactDungeon(s).state;
 assert.equal(next.floor,-1,'the engine itself still knows the way');
 assert.equal(holdBack(s,next,true).floor,1);
});
test('a game brought over from the house goes on from the cellars, bag and all',()=>{
 const s=createMonasteryVisit(1465);s.grose=321;
 const moved=intoOpen(s,true);assert.deepEqual([moved.floor,moved.x,moved.y,moved.grose],[1,3,8,321]);
 assert.equal(s.floor,-1,'the loaded one is not touched');assert.equal(intoOpen(s,false),s);
});
