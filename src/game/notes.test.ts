import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialGameState} from './engine';
import {NOTES_BROKEN_KEY,NOTES_KEY,NOTE_LENGTH,NOTE_LIMIT,addNote,mergeNotes,readNotes,removeNote} from './notes';
import {applySaveFile,readSaveFile,saveFileText} from './saveFile';
import {STORAGE_KEY,saveExpeditionState,serializeExpedition} from './saveState';

const browser=(fn:(m:Map<string,string>)=>void)=>{
 const m=new Map<string,string>(),g=globalThis as any,old=g.window;
 g.window={localStorage:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k)}};
 try{fn(m);}finally{if(old===undefined)delete g.window;else g.window=old;}
};
const at=(n:number)=>new Date(Date.UTC(2026,11,31,12,0,n));

test('notes are written newest first, deleted one by one, and empty ones are not kept',()=>browser(()=>{
 assert.equal(addNote('  ','Krypta',1,at(0)),'empty');
 assert.equal(addNote(' první ','Krypta',1,at(1)),'saved');assert.equal(addNote('druhá','Jeskyně',9,at(2)),'saved');
 assert.deepEqual(readNotes().map(n=>[n.text,n.place,n.steps]),[['druhá','Jeskyně',9],['první','Krypta',1]]);
 assert.ok(removeNote(readNotes()[0].id));assert.deepEqual(readNotes().map(n=>n.text),['první']);
 addNote('x'.repeat(NOTE_LENGTH+50),'Krypta',2,at(3));assert.equal(readNotes()[0].text.length,NOTE_LENGTH);
 for(let i=readNotes().length;i<NOTE_LIMIT;i++)addNote('n'+i,'Krypta',i,at(10+i));
 assert.equal(addNote('navíc','Krypta',0),'full');assert.equal(readNotes().length,NOTE_LIMIT);
}));
test('what cannot be read is set aside before anything is written, and the save is left alone',()=>browser(m=>{
 m.set(STORAGE_KEY,'hra');m.set(NOTES_KEY,'{rozbité');assert.deepEqual(readNotes(),[]);
 assert.equal(addNote('nová','Krypta',1),'saved');assert.equal(m.get(NOTES_BROKEN_KEY),'{rozbité');
 assert.equal(readNotes().length,1);assert.equal(m.get(STORAGE_KEY),'hra');
}));
test('notes travel in the saved file and join the ones already there',()=>{
 let file='';
 browser(()=>{addNote('ze souboru','Krypta',5,at(1));const s=createInitialGameState(1,true);assert.ok(saveExpeditionState(s));file=saveFileText()!;});
 browser(()=>{
  addNote('tady napsaná','Cella',2,at(2));
  applySaveFile(readSaveFile(file));applySaveFile(readSaveFile(file));
  assert.deepEqual(readNotes().map(n=>n.text),['tady napsaná','ze souboru']);
  assert.ok(mergeNotes([]));
 });
 browser(()=>{
  const bare=readSaveFile(serializeExpedition(createInitialGameState(2,true)));assert.deepEqual(bare.notes,[]);
  const bad=JSON.parse(file);bad.notes=[{id:'a'},'nic',null];assert.deepEqual(readSaveFile(JSON.stringify(bad)).notes,[]);
  delete bad.notes;assert.deepEqual(readSaveFile(JSON.stringify(bad)).notes,[]);
 });
});
