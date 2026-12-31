import {SLOT} from './edition';
import {HOME_KEY,validHome,type HomeKeep} from './homeKeep';
import {cleanNotes,mergeNotes,readNotes,type Note} from './notes';
import {STORAGE_KEY,getSaveIssue,readExpedition,saveExpeditionState,serializeExpedition} from './saveState';
import {getLocationInfo} from './world/worldStore';
import type {GameState} from './types';

/** The saved game as a file: the expedition being played, the cat's memory with the chest that wait at home, and the player's notes. */
export const SAVE_FILE_SCHEMA='subterra-save/1';
/** The expedition that was replaced by a file, in case it was a mistake. */
export const REPLACED_KEY='subterraneum_expedition_pred_nactenim'+SLOT;
export const SAVE_FILE_LIMIT=8_000_000;

const stored=(key:string):string|null=>{try{return window.localStorage.getItem(key);}catch{return null;}};
export const hasSavedGame=():boolean=>typeof window!=='undefined'&&stored(STORAGE_KEY)!==null;
/** `state` is the game being played; without it, what the browser holds, even if this version cannot read it. */
export function saveFileText(state?:GameState,now=new Date()):string|null{
 const raw=state?serializeExpedition(state):stored(STORAGE_KEY);if(!raw)return null;
 const parse=(text:string|null):unknown=>{try{return text===null?null:JSON.parse(text);}catch{return text;}};
 return JSON.stringify({schema:SAVE_FILE_SCHEMA,savedAt:now.toISOString(),expedition:parse(raw),home:parse(stored(HOME_KEY)),notes:typeof window==='undefined'?[]:readNotes()});
}
export function saveFileName(now=new Date()):string{
 const p=(n:number)=>String(n).padStart(2,'0');
 return `subterra-ulozena-hra-${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`;
}
export interface SaveFile {state:GameState;home:HomeKeep|null;savedAt:Date|null;place:string;notes:Note[]}
/** Reads a file and changes nothing yet. A bare expedition copied out of the browser's storage works too. */
export function readSaveFile(text:string):SaveFile{
 let v:any;
 try{v=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw new Error('Tohle není uložená hra ze Subterry.');}
 const wrapped=v?.schema===SAVE_FILE_SCHEMA;
 if(!wrapped&&(typeof v!=='object'||v===null||!('stateVersion' in v)))throw new Error(String(v?.schema??'').startsWith('subterra-save/')?'Soubor je z novější verze hry.':'Tohle není uložená hra ze Subterry.');
 const state=readExpedition(JSON.stringify(wrapped?v.expedition:v)),at=wrapped?new Date(v.savedAt):null;
 return {state,home:wrapped&&validHome(v.home)?v.home:null,savedAt:at&&!Number.isNaN(+at)?at:null,place:getLocationInfo(state)?.name??'Podzemí',notes:wrapped?cleanNotes(v.notes):[]};
}
/** Puts the file in place of the saved game. Either all of it succeeds, or the browser holds what it held before. */
export function applySaveFile(file:SaveFile):void{
 const storage=window.localStorage,old=storage.getItem(STORAGE_KEY),home=storage.getItem(HOME_KEY);
 if(old)storage.setItem(REPLACED_KEY,old);
 if(!saveExpeditionState(file.state))throw new Error(getSaveIssue()??'Uložení se nezdařilo.');
 if(file.home)try{storage.setItem(HOME_KEY,JSON.stringify(file.home));}
 catch(e){
  if(old)storage.setItem(STORAGE_KEY,old);else storage.removeItem(STORAGE_KEY);
  if(home)storage.setItem(HOME_KEY,home);
  throw e;
 }
 // after the game is in: notes that do not fit must not take the load back
 mergeNotes(file.notes);
}
export function downloadSaveFile(state?:GameState):string|null{
 const text=saveFileText(state);if(!text)return null;
 const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a'),name=saveFileName();
 a.href=url;a.download=name;
 // Firefox and older mobile browsers want the link in the page; the file is read well after the click there
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60_000);
 return name;
}
