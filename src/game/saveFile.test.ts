import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState} from './engine';
import {HOME_KEY} from './homeKeep';
import {STORAGE_KEY,loadExpeditionState,saveExpeditionState,serializeExpedition} from './saveState';
import {REPLACED_KEY,applySaveFile,readSaveFile,saveFileName,saveFileText} from './saveFile';

const browser=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const HOME=JSON.stringify({cat:{bond:120,level:2,scrolls:['isidorus'],lore:['bertold'],gifts:[]},chest:{bandage:2}});
const game=(seed:number,steps:number)=>{const s=createInitialGameState(seed,true);s.expeditionId='vyprava-'+seed;s.steps=steps;s.grose=77;return s;};

test('a saved game goes to another browser whole, with the cat and the chest',()=>{
 let file='';
 browser(m=>{m.set(HOME_KEY,HOME);assert.equal(saveFileText(),null);const s=game(1465,214);assert.ok(saveExpeditionState(s));file=saveFileText()!;assert.deepEqual(JSON.parse(file).expedition,JSON.parse(m.get(STORAGE_KEY)!));assert.deepEqual(JSON.parse(saveFileText(s)!).expedition,JSON.parse(file).expedition,'the same from the pause and from the title');});
 browser(m=>{
  const f=readSaveFile(file);assert.equal(f.state.steps,214);assert.ok(f.place&&f.savedAt);assert.equal(m.size,0,'reading changes nothing');
  assert.ok(saveExpeditionState(game(9,3)));const before=m.get(STORAGE_KEY);
  applySaveFile(f);const s=loadExpeditionState()!;assert.deepEqual([s.expeditionId,s.steps,s.grose],['vyprava-1465',214,77]);
  assert.deepEqual(JSON.parse(m.get(HOME_KEY)!),JSON.parse(HOME));assert.equal(m.get(REPLACED_KEY),before);
 });
});
test('a bare copy of the storage works, home stays; strange files are refused with a reason and change nothing',()=>browser(m=>{
 m.set(HOME_KEY,HOME);const raw=serializeExpedition(game(7,12));applySaveFile(readSaveFile('\uFEFF'+raw));
 assert.equal(loadExpeditionState()!.steps,12);assert.equal(m.get(HOME_KEY),HOME);
 const was=[...m];
 assert.throws(()=>readSaveFile('ahoj'),/není uložená hra/);assert.throws(()=>readSaveFile('null'),/není uložená hra/);assert.throws(()=>readSaveFile('{"schema":"subterra-expedition-result/1"}'),/není uložená hra/);
 assert.throws(()=>readSaveFile('{"schema":"subterra-save/9"}'),/novější verze/);assert.throws(()=>readSaveFile(raw.replace(/"torchFuel":\d+/,'"torchFuel":900')),/louč/);
 assert.deepEqual([...m],was);assert.equal(saveFileName(new Date(2026,11,27,20,5)),'subterra-ulozena-hra-2026-12-27-2005.json');
}));
test('when the storage is full, nothing of the old game is lost',()=>browser(m=>{
 m.set(HOME_KEY,HOME);assert.ok(saveExpeditionState(game(1,5)));const f=readSaveFile(saveFileText(game(2,50))!),old=m.get(STORAGE_KEY);
 const ls=(globalThis as any).window.localStorage,set=ls.setItem;let full=false;
 ls.setItem=(k:string,v:string)=>{if(k===HOME_KEY&&!full){full=true;throw new Error('plno');}return set(k,v);};
 assert.throws(()=>applySaveFile(f));assert.equal(m.get(STORAGE_KEY),old);assert.equal(m.get(HOME_KEY),HOME);
}));
