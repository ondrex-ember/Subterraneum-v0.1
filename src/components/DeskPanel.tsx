/** The desk in the Cella: the Journal, the Quest Book with the way out to the cave, and the way to the movement yard. */
import {useState,type FormEvent} from 'react';
import {canCheckWord,deskWordFits} from '../game/deskWord';

export interface DeskActions{onJournal:()=>void;onQuestBook:()=>void;onSetOut:()=>void;onYard:()=>void}

export function DeskPanel({onJournal,onQuestBook,onSetOut,onYard}:DeskActions){
 const [asking,setAsking]=useState<'cave'|'yard'|null>(null),[word,setWord]=useState(''),[wrong,setWrong]=useState(false);
 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  if(await deskWordFits(word))(asking==='yard'?onYard:onSetOut)();
  else setWrong(true);
 };
 return <div className="fc08-desk">
  <div className="fc08-actions">
   <button type="button" className="fc08-action" data-testid="desk-journal" onClick={onJournal}>Otevřít Deník</button>
   <button type="button" className="fc08-action" data-testid="desk-questbook" onClick={onQuestBook}>Kniha zakázek</button>
  </div>
  {!asking?<>
    <button type="button" className="fc08-action fc08-rest-btn" data-testid="desk-set-out" onClick={()=>setAsking('cave')}>Vydat se</button>
    <button type="button" className="fc08-action" data-testid="desk-yard" onClick={()=>setAsking('yard')}>Cvičiště pohybu</button>
  </>
  :<form className="fc08-word" onSubmit={submit}>
    <input type="password" data-testid="desk-word" aria-label="Heslo" placeholder="Heslo" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus value={word}
      onChange={e=>{setWord(e.target.value);setWrong(false);}} onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation();}}/>
    <button type="submit" className="fc08-action fc08-rest-btn" data-testid="desk-go" disabled={!word.trim()||!canCheckWord()}>{asking==='yard'?'Na cvičiště':'Vyrazit'}</button>
  </form>}
  {wrong&&<small role="alert">To heslo to není.</small>}
  {asking&&!canCheckWord()&&<small role="alert">Heslo jde ověřit jen na adrese s https.</small>}
  <small>{asking==='yard'?'Cvičiště v rajském dvoře: schody, hrany a trám na zkoušení pohybu a skoku ve 3D.':'Zkušební cesta rovnou do jeskyně k Útočišti. Otevře i puklou zeď pod kryptou.'} Zpátky vede tlačítko v Deníku.</small>
 </div>;
}
