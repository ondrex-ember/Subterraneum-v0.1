import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {cloneState,interactDungeon,isPassable,moveParty,toggleChalkMark,turnParty} from './engine';
import {HOME_KEY} from './homeKeep';
import {STORAGE_KEY,getSaveIssue,loadExpeditionState,saveExpeditionState} from './saveState';
import {applySaveFile,readSaveFile} from './saveFile';
import type {GameState} from './types';

/** Games really played, one from each version put on the web. They are never edited: a version that cannot read, play and
 * save one of them again is not ready. A new one is the file from the button "Stáhnout hru". */
const dir=new URL('../../qa/ulozene-hry/',import.meta.url),files=readdirSync(dir).filter(f=>f.endsWith('.json'));
const browser=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const keep=(s:GameState)=>{const {floor,x,y,dir,steps,grose,bag,party,monastery,catBond,world}=JSON.parse(JSON.stringify(s));return {floor,x,y,dir,steps,grose,bag,party,monastery,catBond,world:{changes:world.changes,defeated:world.defeated,breached:world.breached}};};
const load=(what:string)=>{const s=loadExpeditionState();assert.ok(s,`${what}: ${getSaveIssue()}`);return s;};
const save=(s:GameState,what:string)=>assert.ok(saveExpeditionState(s),`${what}: ${getSaveIssue()}`);

test('there is at least one played game to try',()=>assert.ok(files.length));
for(const name of files){
 const text=readFileSync(new URL(name,dir),'utf8'),file=JSON.parse(text),was=file.expedition;
 test(`${name}: opens whole, can be played and saved again`,()=>browser(m=>{
  applySaveFile(readSaveFile(text));let s=load('načtení');
  assert.deepEqual(JSON.parse(m.get(HOME_KEY)!),file.home);
  assert.deepEqual([s.steps,s.grose,s.bag,s.catBond?.bond],[was.steps,was.grose,was.bag,was.catBond?.bond]);
  for(const who of ['player','havel'] as const)for(const k of ['level','xp','hp','maxHp','gear'] as const)assert.deepEqual(s.party[who][k],was.party[who][k],who+' '+k);
  assert.deepEqual(s.world.defeated,was.world.defeated);
  if(was.floor>0)assert.deepEqual([s.floor,s.x,s.y,s.dir],[was.floor,was.x,was.y,was.dir]);
  for(const e of was.enemies)if(e.defeated)assert.equal(s.enemies.find(n=>n.id===e.id)?.defeated,true,e.id);
  save(s,'uložení');const again=load('druhé načtení');assert.deepEqual(keep(again),keep(s));
  s=toggleChalkMark(again);for(let i=0;i<12;i++){s=i%4===3?turnParty(s,1):moveParty(s,'forward').state;save(s,'krok '+i);s=load('po kroku '+i);}
 }));
 test(`${name}: every floor can be entered, used and saved`,()=>browser(()=>{
  applySaveFile(readSaveFile(text));const start=load('načtení');
  for(const id of Object.keys(start.floors).map(Number)){
   const f=start.floors[id];
   for(let n=0,y=0;y<f.height;y++)for(let x=0;x<f.width;x++)if(isPassable(f.tiles[y][x])&&n++%(id===-2?97:7)===0)for(const dir of [0,1,2,3] as const){
    const s={...cloneState(start),floor:id,x,y,dir,activeEnemyId:null},what=`patro ${id} ${x},${y},${dir}`;
    save(interactDungeon(s).state,what);load(what);
   }
  }
 }));
}
