import test from 'node:test';
import assert from 'node:assert/strict';
import {BEAK_REACH,BEAK_THINGS,HAND_REACH,beakInReachOfBird,beakInReachOfHand,beakPlace,beakThingsOn,canLetGo,letGo,readBeak} from './beakThings';
import {createBeakModel,disposeBeakModel} from './beakModels';
import {CELLA_WALL} from './cellaLayout';
import {ITEM_CATALOG} from './itemCatalog';
import {createInitialGameState,getContextualInteractLabel,getFrontCoords,interactDungeon} from './engine';
import {bagCount} from './inventory';
import {MONASTERY_FLOOR} from './monasteryData';
import {readExpedition,serializeExpedition} from './saveState';
import type {Direction,GameState} from './types';

const thing=BEAK_THINGS[0];
const inCella=():GameState=>({...createInitialGameState(),floor:MONASTERY_FLOOR,x:33,y:4,dir:3 as Direction,mode:'playing'});

test('every thing within the beak\'s reach names a known item and a free square under it',()=>{
 const state=inCella();
 assert.equal(new Set(BEAK_THINGS.map(t=>t.id)).size,BEAK_THINGS.length);
 for(const t of BEAK_THINGS){
  assert.ok(ITEM_CATALOG[t.item],t.id);
  assert.ok(canLetGo(state,t.floor,t.x,t.y),`${t.id} lies over a plain floor square`);
  if(t.on)assert.ok(CELLA_WALL[t.on],t.id);
 }
});

test('the first thing lies on the tool cabinet: too high for a hand, in reach of the bird',()=>{
 const state=inCella(),place=beakPlace(state,thing)!;
 assert.ok(place.h>HAND_REACH);
 assert.equal(beakInReachOfHand({...state,x:34,y:4},{x:34,y:4}),null);
 assert.equal(beakInReachOfBird(state,MONASTERY_FLOOR,place.x,place.y,place.h+.2)?.thing.id,thing.id);
 assert.equal(beakInReachOfBird(state,MONASTERY_FLOOR,place.x,place.y,place.h+BEAK_REACH+.1),null);
 assert.equal(beakInReachOfBird(state,MONASTERY_FLOOR+1,place.x,place.y,place.h),null);
});

test('what stands on a piece of the Cella goes with it',()=>{
 const state=inCella(),floor=state.floors[MONASTERY_FLOOR];
 const moved={...state,floors:{...state.floors,[MONASTERY_FLOOR]:{...floor,cellaLayout:{schemaVersion:1 as const,room:'cella' as const,wall:{toolCabinet:{x:31,y:1,face:0 as Direction}},free:{},props:[]}}}};
 const before=beakPlace(state,thing)!,after=beakPlace(moved,thing)!;
 assert.equal(Math.floor(after.x),31);assert.equal(Math.floor(after.y),1);assert.equal(after.h,before.h);
 const gone={...state,floors:{...state.floors,[MONASTERY_FLOOR]:{...floor,cellaHidden:['toolCabinet']}}};
 assert.equal(beakPlace(gone,thing),null,'no cabinet, nothing hanging in the air');
});

test('let go it comes down, is picked up by hand once and is then gone for good',()=>{
 let state=inCella();
 const dropped=letGo(state,thing.id,32.5,3.5,0);
 assert.notEqual(dropped,state);
 const place=beakPlace(dropped,thing)!;
 assert.deepEqual([Math.floor(place.x),Math.floor(place.y)],[32,3]);assert.ok(place.h<.1);
 state={...dropped,x:32,y:3};
 const had=bagCount(state,thing.item);
 assert.equal(getContextualInteractLabel(state),'Sebrat: Paklíč');
 const taken=interactDungeon(state);
 assert.equal(taken.sound,'loot');
 assert.equal(bagCount(taken.state,thing.item),had+1);
 assert.equal(beakPlace(taken.state,thing),null);
 assert.deepEqual(beakThingsOn(taken.state,MONASTERY_FLOOR),[]);
 assert.equal(letGo(taken.state,thing.id,32.5,3.5),taken.state,'a collected thing cannot be dropped again');
 assert.notEqual(getContextualInteractLabel(taken.state),'Sebrat: Paklíč');
});

test('a thing on the square ahead is in reach too, one on a table top is not lost',()=>{
 const state=inCella(),front=getFrontCoords(state);
 const ahead=letGo(state,thing.id,front.x+.5,front.y+.5,.8);
 assert.equal(beakInReachOfHand(ahead,front)?.thing.id,thing.id);
 const high=letGo(state,thing.id,state.x+.5,state.y+.5,2.3);
 assert.equal(beakInReachOfHand(high,front),null);
});

test('nothing is let go into a wall or off the map',()=>{
 const state=inCella();
 for(const [x,y] of [[-1,3],[200,3],[0,0]])assert.equal(letGo(state,thing.id,x,y),state);
 assert.equal(letGo(state,'nobody',32.5,3.5),state);
});

test('the save keeps where a thing was let go or that it was collected; nonsense is dropped',()=>{
 const dropped=letGo(inCella(),thing.id,32.5,3.5,.8);
 const loaded=readExpedition(serializeExpedition(dropped));
 assert.deepEqual(beakPlace(loaded,thing),beakPlace(dropped,thing));
 const taken={...dropped,beak:{[thing.id]:null}};
 assert.equal(beakPlace(readExpedition(serializeExpedition(taken)),thing),null);
 assert.deepEqual(readBeak({x:{floor:1,x:1,y:1,h:1},[thing.id]:{floor:'a'}}),{});
 assert.deepEqual(readBeak('nic'),{});
});

test('each thing has a small model with its spark',()=>{
 for(const item of ['lockpick','bread'] as const){
  const model=createBeakModel(item);
  assert.ok(model.getObjectByName('beak_spark'),item);
  assert.ok(model.children.length>=3);
  disposeBeakModel(model);
 }
});
