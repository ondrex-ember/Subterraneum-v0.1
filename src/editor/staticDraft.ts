/** The editor's unsaved work on the static floors, kept in the browser. Like the drafts of the surface and of the Cella
 * it remembers which file it was painted over: once the file in the game changes, the old draft no longer hides it,
 * it is only offered. The draft keeps its old shape (the game's test run reads it with &draft=1), the mark lies beside. */
import {EDITOR_DRAFT_STORAGE_KEY} from '../game/dungeonData';
import type {StaticFloorsPack} from '../game/mapBlueprints';

const DRAFT=EDITOR_DRAFT_STORAGE_KEY,BASE=DRAFT+'_base',OLD=DRAFT+'_old';

/** A short mark of the content. */
export function packKey(pack:StaticFloorsPack):string{
 const text=JSON.stringify(pack);
 let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 return (h>>>0).toString(36)+'.'+text.length;
}
function parsePack(raw:string|null):StaticFloorsPack|null{
 try{
  const v=JSON.parse(raw??'null');
  return v?.schemaVersion===1&&Array.isArray(v.floors)&&v.floors.length>0?v as StaticFloorsPack:null;
 }catch{return null;}
}
export function writeStaticDraft(pack:StaticFloorsPack,shipped:StaticFloorsPack):void{
 try{
  const s=window.localStorage,key=packKey(shipped);
  if(packKey(pack)===key){dropStaticDraft();return;}
  s.setItem(DRAFT,JSON.stringify(pack));s.setItem(BASE,key);
 }catch{/* a full or closed storage */}
}
/** `current` was painted over the shipped file and may be shown; `old` is work painted over an earlier file, which is
 * put aside so that new edits do not write over it. A copy nobody had touched is thrown away. */
export function openStaticDraft(shipped:StaticFloorsPack):{current:StaticFloorsPack|null;old:StaticFloorsPack|null}{
 try{
  const s=window.localStorage,key=packKey(shipped),raw=s.getItem(DRAFT),draft=parsePack(raw),base=s.getItem(BASE);
  let current:StaticFloorsPack|null=null;
  if(raw&&draft){
   const own=packKey(draft);
   if(own===key||own===base)dropStaticDraft();
   else if(base===key)current=draft;
   else{s.setItem(OLD,raw);dropStaticDraft();}
  }
  const old=parsePack(s.getItem(OLD));
  return {current,old:old&&packKey(old)!==key?old:null};
 }catch{return {current:null,old:null};}
}
export function dropStaticDraft():void{
 try{window.localStorage.removeItem(DRAFT);window.localStorage.removeItem(BASE);}catch{/* closed storage */}
}
export function dropOldStaticDraft():void{
 try{window.localStorage.removeItem(OLD);}catch{/* closed storage */}
}
