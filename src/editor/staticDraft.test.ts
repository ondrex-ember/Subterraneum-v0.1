// Guard: a draft kept in the browser must never hide a newer map of the game.
import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {EDITOR_DRAFT_STORAGE_KEY,readEditorDraftStaticPack} from '../game/dungeonData';
import type {StaticFloorsPack} from '../game/mapBlueprints';
import {dropOldStaticDraft,dropStaticDraft,openStaticDraft,writeStaticDraft} from './staticDraft';

const held=new Map<string,string>();
(globalThis as {window?:unknown}).window={localStorage:{
 getItem:(k:string)=>held.get(k)??null,setItem:(k:string,v:string)=>{held.set(k,v);},removeItem:(k:string)=>{held.delete(k);},
}};
beforeEach(()=>held.clear());

const pack=(name:string)=>({schemaVersion:1,floors:[{id:1,name}],enemies:[]}) as unknown as StaticFloorsPack;
const shipped=pack('v mapě'),mine=pack('moje úprava'),newer=pack('novější mapa');

test('unsaved work comes back while the map of the game is the same',()=>{
 writeStaticDraft(mine,shipped);
 assert.deepEqual(openStaticDraft(shipped),{current:mine,old:null});
 assert.deepEqual(readEditorDraftStaticPack(),mine,'the test run reads the same draft');
});

test('after the map of the game changes the draft is only offered, and new edits do not write over it',()=>{
 writeStaticDraft(mine,shipped);
 assert.deepEqual(openStaticDraft(newer),{current:null,old:mine});
 writeStaticDraft(pack('další úprava'),newer);
 assert.deepEqual(openStaticDraft(newer).old,mine);
 dropOldStaticDraft();dropStaticDraft();
 assert.deepEqual(openStaticDraft(newer),{current:null,old:null});
});

test('a draft from before the mark was kept counts as old',()=>{
 held.set(EDITOR_DRAFT_STORAGE_KEY,JSON.stringify(mine));
 assert.deepEqual(openStaticDraft(shipped),{current:null,old:mine});
});

test('a copy nobody edited is neither kept nor offered',()=>{
 writeStaticDraft(mine,shipped);writeStaticDraft(shipped,shipped);
 assert.equal(held.size,0);
 held.set(EDITOR_DRAFT_STORAGE_KEY,JSON.stringify(shipped));
 assert.deepEqual(openStaticDraft(newer),{current:null,old:shipped},'without the mark nobody can tell, so it is offered');
});
