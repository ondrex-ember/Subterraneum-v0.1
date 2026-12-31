/** The player's own notes in the Journal. They outlive an expedition and live apart from the saved game,
 * so a new expedition keeps them and a broken note can never cost anyone the save. */
import {SLOT} from './edition';
export const NOTES_KEY='subterraneum_notes_v1'+SLOT;
/** What could not be read is copied here before anything is written over it. */
export const NOTES_BROKEN_KEY='subterraneum_notes_v1_necitelne'+SLOT;
export const NOTE_LENGTH=2000;
export const NOTE_LIMIT=200;
export interface Note {id:string;at:string;place:string;steps:number;text:string}

const valid=(v:unknown):v is Note=>{
 const n=v as Note;
 return !!n&&typeof n.id==='string'&&n.id!==''&&typeof n.at==='string'&&!Number.isNaN(Date.parse(n.at))&&typeof n.place==='string'&&Number.isInteger(n.steps)&&n.steps>=0&&typeof n.text==='string'&&n.text.trim()!==''&&n.text.length<=NOTE_LENGTH;
};
/** Keeps every note that can be read, newest first, each id once. */
export const cleanNotes=(v:unknown):Note[]=>{
 if(!Array.isArray(v))return [];
 const seen=new Set<string>();
 return v.filter((n):n is Note=>valid(n)&&!seen.has(n.id)&&!!seen.add(n.id)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
};
const parse=(raw:string|null):unknown=>{try{return raw===null?[]:JSON.parse(raw);}catch{return null;}};
export function readNotes():Note[]{
 try{return cleanNotes(parse(window.localStorage.getItem(NOTES_KEY)));}catch{return [];}
}
function writeNotes(notes:Note[]):boolean{
 try{
  const storage=window.localStorage,raw=storage.getItem(NOTES_KEY),held=parse(raw);
  if(raw!==null&&(!Array.isArray(held)||!held.every(valid)))storage.setItem(NOTES_BROKEN_KEY,raw);
  storage.setItem(NOTES_KEY,JSON.stringify(notes));
  return true;
 }catch{return false;}
}
export type NoteResult='saved'|'empty'|'full'|'failed';
export function addNote(text:string,place:string,steps:number,now=new Date()):NoteResult{
 const body=text.trim().slice(0,NOTE_LENGTH);if(!body)return 'empty';
 const notes=readNotes();if(notes.length>=NOTE_LIMIT)return 'full';
 const id=now.getTime().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 return writeNotes([{id,at:now.toISOString(),place,steps,text:body},...notes])?'saved':'failed';
}
export const removeNote=(id:string):boolean=>writeNotes(readNotes().filter(n=>n.id!==id));
/** Notes from a saved file join the ones already here; nothing written since is lost. */
export function mergeNotes(incoming:Note[]):boolean{
 if(!incoming.length)return true;
 const here=readNotes(),known=new Set(here.map(n=>n.id));
 return writeNotes(cleanNotes([...here,...incoming.filter(n=>!known.has(n.id))]));
}
