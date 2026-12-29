/** What the author has painted over the abbey grounds in the map editor ("Povrch"). Only the differences from the map
 * built in precinctData.ts are kept, one brush per square, so that everything else can go on changing in the code. */
export const PRECINCT_BRUSHES=['way','clear','bush','tree'] as const;
export type PrecinctBrush=typeof PRECINCT_BRUSHES[number];
export const blocks=(brush:PrecinctBrush)=>brush==='bush'||brush==='tree';
/** "x,y" in the coordinates of the common plan (they stay when the map grows) → what was put there. */
export interface PrecinctEdits {schemaVersion:1;squares:Record<string,PrecinctBrush>}
export const noEdits=():PrecinctEdits=>({schemaVersion:1,squares:{}});

export function readPrecinctEdits(value:unknown):PrecinctEdits|null{
 const v=value as PrecinctEdits|null;
 if(!v||v.schemaVersion!==1||typeof v.squares!=='object'||v.squares===null||Array.isArray(v.squares))return null;
 const squares:PrecinctEdits['squares']={};
 for(const [k,brush] of Object.entries(v.squares))if(/^-?\d+,-?\d+$/.test(k)&&(PRECINCT_BRUSHES as readonly string[]).includes(brush))squares[k]=brush;
 return {schemaVersion:1,squares};
}
/** A short mark of the content, the same for the same squares in any order. */
export function editsKey(edits:PrecinctEdits):string{
 const text=Object.keys(edits.squares).sort().map(k=>k+':'+edits.squares[k]).join(';');
 let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
 return (h>>>0).toString(36)+'.'+text.length;
}

const DRAFT='subterraneum_editor_draft_precinct_v1';
/** The draft in the browser remembers which file it was painted over: once the file in the game changes, the old draft
 * no longer hides it. */
export function writePrecinctDraft(edits:PrecinctEdits,over:PrecinctEdits):void{
 try{window.localStorage.setItem(DRAFT,JSON.stringify({base:editsKey(over),edits}));}catch{/* a full or closed storage */}
}
export function readPrecinctDraft(over:PrecinctEdits):PrecinctEdits|null{
 try{
  const raw=window.localStorage.getItem(DRAFT);if(!raw)return null;
  const v=JSON.parse(raw);return v?.base===editsKey(over)?readPrecinctEdits(v.edits):null;
 }catch{return null;}
}
/** A draft painted over an older file: the editor offers it, the game never reads it. */
export function readStaleDraft(over:PrecinctEdits):PrecinctEdits|null{
 try{
  const v=JSON.parse(window.localStorage.getItem(DRAFT)??'null'),edits=v&&v.base!==editsKey(over)?readPrecinctEdits(v.edits):null;
  return edits&&editsKey(edits)!==editsKey(over)?edits:null;
 }catch{return null;}
}
export function dropPrecinctDraft():void{try{window.localStorage.removeItem(DRAFT);}catch{/* closed storage */}}
