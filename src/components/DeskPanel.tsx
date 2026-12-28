/** The desk in the Cella: the Journal, and the Quest Book with the way out to the cave. */
import {useState,type FormEvent} from 'react';
import {canCheckWord,deskWordFits} from '../game/deskWord';

export interface DeskActions{onJournal:()=>void;onQuestBook:()=>void;onSetOut:()=>void}

export function DeskPanel({onJournal,onQuestBook,onSetOut}:DeskActions){
 const [asking,setAsking]=useState(false),[word,setWord]=useState(''),[wrong,setWrong]=useState(false);
 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  if(await deskWordFits(word))onSetOut();
  else setWrong(true);
 };
 return <div className="fc08-desk">
  <div className="fc08-actions">
   <button type="button" className="fc08-action" data-testid="desk-journal" onClick={onJournal}>Otevřít Deník</button>
   <button type="button" className="fc08-action" data-testid="desk-questbook" onClick={onQuestBook}>Kniha zakázek</button>
  </div>
  {!asking?<button type="button" className="fc08-action fc08-rest-btn" data-testid="desk-set-out" onClick={()=>setAsking(true)}>Vydat se</button>
  :<form className="fc08-word" onSubmit={submit}>
    <input type="password" data-testid="desk-word" aria-label="Heslo" placeholder="Heslo" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus value={word}
      onChange={e=>{setWord(e.target.value);setWrong(false);}} onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation();}}/>
    <button type="submit" className="fc08-action fc08-rest-btn" data-testid="desk-go" disabled={!word.trim()||!canCheckWord()}>Vyrazit</button>
  </form>}
  {wrong&&<small role="alert">To heslo to není.</small>}
  {asking&&!canCheckWord()&&<small role="alert">Heslo jde ověřit jen na adrese s https.</small>}
  <small>Zkušební cesta rovnou do jeskyně k Útočišti. Otevře i puklou zeď pod kryptou. Zpátky vede tlačítko v Deníku.</small>
 </div>;
}
