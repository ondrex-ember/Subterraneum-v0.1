import React,{useEffect,useRef,useState} from 'react';
import {Download,Upload} from 'lucide-react';
import {SAVE_FILE_LIMIT,applySaveFile,downloadSaveFile,hasSavedGame,readSaveFile,type SaveFile} from '../game/saveFile';
import type {GameState} from '../game/types';
import './SaveFilePanel.css';

/** The saved game into a file on this disk or phone, and back. Loading always shows first what is in the file. */
export function SaveFilePanel({place,state,canLoad,onLoaded}:{place:'title'|'pause';state?:GameState;canLoad:boolean;onLoaded:()=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [ready,setReady]=useState<SaveFile|null>(null);
 const [note,setNote]=useState<{text:string;bad?:true}|null>(null);
 // On a low screen the question and the answer would open below its edge
 const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(ready||note)box.current?.scrollIntoView({block:'nearest'});},[ready,note]);
 const canSave=!!state||hasSavedGame();
 if(!canSave&&!canLoad)return null;
 const fail=(e:unknown)=>{setReady(null);setNote({text:'Hru nejde načíst. '+(e instanceof Error?e.message:''),bad:true});};
 const save=()=>{setReady(null);try{const name=downloadSaveFile(state);setNote(name?{text:`Stahuje se ${name}. Najdeš ho mezi staženými soubory.`}:{text:'Není co stáhnout.',bad:true});}catch{setNote({text:'Soubor se nepodařilo vytvořit.',bad:true});}};
 const pick=async(file:File|undefined)=>{
  if(!file)return;setNote(null);
  try{if(file.size>SAVE_FILE_LIMIT)throw new Error('Tohle není uložená hra ze Subterry.');setReady(readSaveFile(await file.text()));}catch(e){fail(e);}
 };
 const load=()=>{if(!ready)return;try{applySaveFile(ready);setReady(null);onLoaded();}catch(e){fail(e);}};
 return <div ref={box} className="save-file" data-place={place} data-testid="save-file">
  {ready?<>
   <p className="save-file-note" role="status"><b>{ready.place}</b> · kroků: {ready.state.steps}{ready.savedAt&&<> · {ready.savedAt.toLocaleString('cs-CZ',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})}</>}. {canSave?'Nahradí rozehranou výpravu':'Načte výpravu'}{ready.home?(canSave?', pouto s kočkou i truhlu.':' i s poutem s kočkou a truhlou.'):'.'}{ready.notes.length>0&&' Poznámky ze souboru se přidají k tvým.'}</p>
   <div className="save-file-row"><button type="button" data-go="true" onClick={load}>Načíst a hrát</button><button type="button" onClick={()=>setReady(null)}>Zrušit</button></div>
  </>:<>
   <div className="save-file-row" data-one={!(canSave&&canLoad)||undefined}>
    {canSave&&<button type="button" onClick={save}><Download size={15} strokeWidth={1.7} aria-hidden="true"/>Stáhnout hru</button>}
    {canLoad&&<button type="button" onClick={()=>input.current?.click()}><Upload size={15} strokeWidth={1.7} aria-hidden="true"/>Načíst ze souboru</button>}
   </div>
   {note&&<p className="save-file-note" data-bad={note.bad} role="status">{note.text}</p>}
  </>}
  {canLoad&&<input ref={input} type="file" hidden aria-label="Soubor s uloženou hrou" accept=".json,.txt,application/json,text/plain,application/octet-stream" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void pick(f);}}/>}
 </div>;
}
