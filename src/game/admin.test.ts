/** The pocket seen from the own game: what opens it, what it takes and what it must never touch. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

const box=()=>{const m=new Map<string,string>();return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,String(v));},removeItem:(k:string)=>{m.delete(k);}};};
const local=box(),session=box(),fake:any={localStorage:local,sessionStorage:session,location:{search:''}};
fake.parent=fake;(globalThis as any).window=fake;

const {ADMIN,ADMIN_HERE_KEY,ADMIN_KNOWN_KEY,SLOT}=await import('./edition');
const {ADMIN_DOOR,atDesk,closePocket,holdAdmin,inAdminRoom,openPocket,pocketKnown,takeStraight}=await import('./admin');
const {createInitialGameState}=await import('./engine');
const {readExpedition,saveExpeditionState,STORAGE_KEY}=await import('./saveState');
const {HOME_KEY}=await import('./homeKeep');
const {NOTES_KEY}=await import('./notes');

const below=()=>({...createInitialGameState(1465,true),expeditionId:'own-1'});

test('outside the pocket nothing changes: the usual keys, and the gate lets everything pass',()=>{
 assert.equal(ADMIN,false);assert.equal(SLOT,'');assert.equal(pocketKnown(),false);
 const own=below(),moved={...own,x:own.x+1};
 assert.equal(holdAdmin(own,moved),moved);
});
test('the desk of the pocket is in the room, and the game given stays as it was',()=>{
 const own=below(),before=JSON.stringify(own),there=atDesk(own);
 assert.ok(inAdminRoom(there));assert.equal(there.mode,'playing');assert.equal(there.activeEnemyId,null);
 assert.equal(JSON.stringify(own),before);
});
test('opening the pocket copies the game, the cat with the chest and the notes, and writes nothing of the own game',()=>{
 const own=below();
 assert.ok(saveExpeditionState(own));
 local.setItem(HOME_KEY,'{"home":1}');local.setItem(NOTES_KEY,'[]');
 const kept=new Map(local.m);
 assert.ok(openPocket(own));
 for(const [key,value] of kept)assert.equal(local.getItem(key),value,key);
 const added=[...local.m.keys()].filter(k=>!kept.has(k)).sort();
 assert.deepEqual(added,[ADMIN_KNOWN_KEY,STORAGE_KEY+'_admin',HOME_KEY+'_admin',NOTES_KEY+'_admin'].sort());
 const copy=readExpedition(local.getItem(STORAGE_KEY+'_admin')!);
 assert.ok(inAdminRoom(copy));assert.equal(copy.party.player.hp,own.party.player.hp);
 assert.equal(session.getItem(ADMIN_HERE_KEY),'1');assert.equal(takeStraight(),true);assert.equal(takeStraight(),false);
 assert.equal(pocketKnown(),true);
});
test('the copy is taken once: a later entry keeps what the pocket has, an unreadable one is taken again',()=>{
 const held=local.getItem(STORAGE_KEY+'_admin');
 assert.ok(openPocket({...below(),steps:999}));
 assert.equal(local.getItem(STORAGE_KEY+'_admin'),held);
 local.setItem(STORAGE_KEY+'_admin','{broken');
 assert.ok(openPocket(below()));
 assert.ok(inAdminRoom(readExpedition(local.getItem(STORAGE_KEY+'_admin')!)));
});
test('without a saved game the pocket opens on a visit, and leaving drops only the tab flag',()=>{
 local.m.clear();session.m.clear();
 assert.ok(openPocket(null));
 assert.ok(inAdminRoom(readExpedition(local.getItem(STORAGE_KEY+'_admin')!)));
 assert.equal(local.getItem(STORAGE_KEY),null);
 closePocket();
 assert.equal(session.getItem(ADMIN_HERE_KEY),null);assert.equal(takeStraight(),true);assert.equal(local.getItem(ADMIN_KNOWN_KEY),'1');
});
test('inside, every way out of the room is held with a reason; moves in the room pass',()=>{
 const home=atDesk(below());
 for(const away of [{floor:-1,x:35,y:2},{floor:-1,x:3,y:4},{floor:3,x:8,y:25},{floor:-2,x:1,y:1}]){
  const held=holdAdmin(home,{...home,...away},true);
  assert.deepEqual([held.floor,held.x,held.y],[home.floor,home.x,home.y]);assert.deepEqual(held.activeInscription,ADMIN_DOOR);
 }
 const step={...home,x:home.x+1};
 assert.equal(holdAdmin(home,step,true),step);
});
test('every key of the game progress has a slot, so a new one cannot write across the pocket',()=>{
 // settings, editor drafts and the flags of the pocket are meant to be one for all
 const shared=['subterraneum_editor_draft_static_v1','subterraneum_editor_draft_precinct_v1','subterraneum_editor_draft_cella_v1','subterraneum_editor_cella_playtest_v1',
  'subterraneum.uw2fork.controls.v1','subterraneum.olomouc.weather.v1','subterraneum.title.timeMode.v1',ADMIN_KNOWN_KEY,ADMIN_HERE_KEY,'subterraneum_admin_rovnou'];
 const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):/\.tsx?$/.test(e.name)&&!e.name.includes('.test.')?[join(dir,e.name)]:[]);
 let checked=0;
 for(const file of files('src'))for(const found of readFileSync(file,'utf8').matchAll(/['"`](subterraneum[_.][\w.]+)['"`](\+SLOT)?/g)){
  checked++;
  assert.ok(found[2]||shared.includes(found[1]),`${file}: ${found[1]} needs +SLOT or a place in the shared list`);
 }
 assert.ok(checked>=12);
});
