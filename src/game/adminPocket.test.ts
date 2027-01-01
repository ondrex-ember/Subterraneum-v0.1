/** The game loaded inside the pocket: the flags are set before anything is imported, as after the reload. */
import test from 'node:test';
import assert from 'node:assert/strict';

const box=()=>{const m=new Map<string,string>();return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);}};};
const local=box(),session=box(),fake:any={localStorage:local,sessionStorage:session,location:{search:''}};
fake.parent=fake;(globalThis as any).window=fake;
local.setItem('subterraneum_admin_znam','1');session.setItem('subterraneum_admin_tady','1');
local.setItem('subterraneum_expedition_v6','own game, must stay');

const {ADMIN,SLOT}=await import('./edition');
const {atDesk}=await import('./admin');
const {createInitialGameState}=await import('./engine');
const {loadExpeditionState,saveExpeditionState,STORAGE_KEY}=await import('./saveState');
const {HOME_KEY,rememberHome,moveIn}=await import('./homeKeep');
const {addNote}=await import('./notes');
const {saveFileText}=await import('./saveFile');

test('in the pocket every write of the game goes to its own keys',()=>{
 assert.equal(ADMIN,true);assert.equal(SLOT,'_admin');
 const own=new Map(local.m);
 const state=atDesk(moveIn({...createInitialGameState(1465,true),expeditionId:'pocket-1'}));
 assert.ok(saveExpeditionState(state));
 assert.equal(addNote('zkouška','Cella',1),'saved');
 rememberHome({...state,mode:'gameover'});
 assert.ok(saveExpeditionState({...state,mode:'gameover',outcome:'retreat'}));
 assert.ok(saveExpeditionState({...state,expeditionId:'pocket-2'}));
 for(const [key,value] of own)assert.equal(local.getItem(key),value,key);
 for(const key of local.m.keys())if(!own.has(key))assert.ok(key.endsWith('_admin'),key);
 assert.ok(local.getItem(STORAGE_KEY));assert.ok(local.getItem(HOME_KEY));
 assert.equal(loadExpeditionState()?.expeditionId,'pocket-2');
 assert.ok(saveFileText());
});
