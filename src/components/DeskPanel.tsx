/** The desk in the Cella: the Journal, the Quest Book with the way out to the cave, the way to the movement yard
 * and, in the full edition, the author's way into the Admin Cella and back (ADMIN.md). */
import {useState,type FormEvent} from 'react';
import {canCheckWord,deskWordFits} from '../game/deskWord';

export interface DeskActions{onJournal:()=>void;onQuestBook:()=>void;onSetOut:()=>void;onYard:()=>void;
 /** Offered outside the Admin Cella; behind the same word. */
 onAdmin?:()=>void;
 /** Given inside the Admin Cella: no setting out from there. */
 onLeaveAdmin?:()=>void;
 /** Inside the Admin Cella: the list of what the Cella has (CELLA-FUNKCE.md). */
 onCellaList?:()=>void}
const GO={cave:'Vyrazit',yard:'Na cvičiště',admin:'Do Admin Celly'} as const;

export function DeskPanel({onJournal,onQuestBook,onSetOut,onYard,onAdmin,onLeaveAdmin,onCellaList,trips=true}:DeskActions&{
 /** The trial ways out of the desk: on, unless the list of the Cella says otherwise. */
 trips?:boolean}){
 const [asking,setAsking]=useState<keyof typeof GO|null>(null),[word,setWord]=useState(''),[wrong,setWrong]=useState(false);
 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  if(await deskWordFits(word))(asking==='admin'?onAdmin!:asking==='yard'?onYard:onSetOut)();
  else setWrong(true);
 };
 return <div className="fc08-desk">
  <div className="fc08-actions">
   <button type="button" className="fc08-action" data-testid="desk-journal" onClick={onJournal}>Otevřít Deník</button>
   <button type="button" className="fc08-action" data-testid="desk-questbook" onClick={onQuestBook}>Kniha zakázek</button>
  </div>
  {onLeaveAdmin?<>
    {onCellaList&&<button type="button" className="fc08-action" data-testid="desk-cella-list" onClick={onCellaList}>Vybavení Celly</button>}
    <button type="button" className="fc08-action fc08-rest-btn" data-testid="desk-admin-leave" onClick={onLeaveAdmin}>Zpět do hry</button>
  </>
  :!asking?<>
    {trips&&<>
     <button type="button" className="fc08-action fc08-rest-btn" data-testid="desk-set-out" onClick={()=>setAsking('cave')}>Vydat se</button>
     <button type="button" className="fc08-action" data-testid="desk-yard" onClick={()=>setAsking('yard')}>Cvičiště pohybu</button>
    </>}
    {onAdmin&&<button type="button" className="fc08-action" data-testid="desk-admin" onClick={()=>setAsking('admin')}>Admin Cella</button>}
  </>
  :<form className="fc08-word" onSubmit={submit}>
    <input type="password" data-testid="desk-word" aria-label="Heslo" placeholder="Heslo" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus value={word}
      onChange={e=>{setWord(e.target.value);setWrong(false);}} onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation();}}/>
    <button type="submit" className="fc08-action fc08-rest-btn" data-testid="desk-go" disabled={!word.trim()||!canCheckWord()}>{GO[asking]}</button>
  </form>}
  {wrong&&<small role="alert">To heslo to není.</small>}
  {asking&&!canCheckWord()&&<small role="alert">Heslo jde ověřit jen na adrese s https.</small>}
  {(onLeaveAdmin||trips||asking)&&<small>{onLeaveAdmin?'Jsi v Admin Celle: kopie tvé hry s vlastním uložením, dveře jsou zavřené. Tvá hra čeká, jak jsi ji opustil.'
   :asking==='admin'?'Tvoje soukromá cela mimo svět, s vlastní uloženou hrou. Tvá hra se tím nemění.'
   :(asking==='yard'?'Cvičiště v rajském dvoře: schody, hrany a trám na zkoušení pohybu a skoku ve 3D.':'Zkušební cesta rovnou do jeskyně k Útočišti. Otevře i puklou zeď pod kryptou.')+' Zpátky vede tlačítko v Deníku.'}</small>}
 </div>;
}
