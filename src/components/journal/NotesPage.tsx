/** The player's own notes: one field to write in and the list of what was written, newest first. */
import {useState} from 'react';
import {NOTE_LENGTH,NOTE_LIMIT,addNote,readNotes,removeNote,type NoteResult} from '../../game/notes';
import {getLocationInfo} from '../../game/world/worldStore';
import type {GameState} from '../../game/types';

/** A half-written note survives closing the journal. */
let draft='';
const PROBLEM:Partial<Record<NoteResult,string>>={full:`Víc než ${NOTE_LIMIT} poznámek se sem nevejde. Nejdřív některou smaž.`,failed:'Poznámku se nepodařilo uložit, prohlížeč ji odmítl.'};
const when=(at:string)=>new Date(at).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'});

export function NotesPage({state}:{state:GameState}){
  const [text,setText]=useState(draft);
  const [notes,setNotes]=useState(readNotes);
  const [problem,setProblem]=useState<string|null>(null);
  const [asked,setAsked]=useState<string|null>(null);
  const write=(value:string)=>{draft=value;setText(value);setProblem(null);};
  const save=()=>{
    const result=addNote(text,getLocationInfo(state)?.name??'Podzemí',state.steps);
    if(result==='saved'){write('');setNotes(readNotes());}else setProblem(PROBLEM[result]??null);
  };
  const remove=(id:string)=>{if(removeNote(id))setNotes(readNotes());else setProblem('Poznámku se nepodařilo smazat.');setAsked(null);};
  return <>
    {/* Keys typed here are letters, not commands; Escape still closes the journal. */}
    <textarea className="jr-note-field" data-testid="journal-note-text" aria-label="Nová poznámka" placeholder="Co si chceš zapamatovat?" rows={3} maxLength={NOTE_LENGTH} value={text}
      onChange={e=>write(e.target.value)} onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation();}}/>
    <div className="jr-foot">
      <span className="jr-muted">Zapíše se i místo, kde právě jsi.</span>
      <button type="button" data-testid="journal-note-save" disabled={!text.trim()} onClick={save}>Zapsat</button>
    </div>
    {problem&&<p className="jr-muted" role="alert">{problem}</p>}
    <h4>Moje poznámky <span>{notes.length||''}</span></h4>
    <div data-testid="journal-notes">
      {notes.map(n=><article key={n.id} className="jr-card">
        <span className="jr-who">{n.place} · krok {n.steps} · {when(n.at)}</span>
        <p className="jr-note-text">{n.text}</p>
        <div className="jr-row">
          {asked===n.id?<>
            <button type="button" className="jr-main" data-testid="journal-note-really" onClick={()=>remove(n.id)}>Opravdu smazat</button>
            <button type="button" onClick={()=>setAsked(null)}>Nechat</button>
          </>:<button type="button" data-testid="journal-note-delete" onClick={()=>setAsked(n.id)}>Smazat</button>}
        </div>
      </article>)}
      {!notes.length&&<p className="jr-muted">Zatím nic. Poznámky zůstanou i pro další výpravy.</p>}
    </div>
  </>;
}
