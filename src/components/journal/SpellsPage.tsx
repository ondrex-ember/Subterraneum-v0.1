/** The formulae of the breviary: what each does, what it costs, and speaking it in peace. */
import {SPELLS,SPELL_DEGREE,knownSpells,spellBlocker,type SpellId} from '../../game/spells';
import type {GameState} from '../../game/types';

export function SpellsPage({state,locked,onSpell}:{state:GameState;locked:boolean;onSpell:(id:SpellId)=>void}){
  return <>
    <h4>{SPELL_DEGREE} <span>první stupeň · Klid {state.calm} %</span></h4>
    <div data-testid="book-spells">
      {knownSpells(state).map(id=>{
        const spell=SPELLS[id],blocker=locked?'V boji ji vyslovíš klávesou nebo z lišty':spellBlocker({...state,activeInscription:null},id);
        return <div key={id} className="jr-card">
          <div className="jr-title"><i>{spell.latin}</i><small>klávesa {spell.key.toUpperCase()} · −{spell.cost} Klid</small></div>
          <dl><dt>V klidu</dt><dd>{spell.hint}</dd><dt>V boji</dt><dd>{spell.fight}</dd></dl>
          <div className="jr-row">
            <button type="button" className="jr-main" data-testid={'journal-cast-'+id} disabled={!!blocker} onClick={()=>onSpell(id)}>Vyslovit</button>
            {blocker&&<small className="jr-muted">{blocker}</small>}
          </div>
        </div>;
      })}
    </div>
    <p className="jr-card jr-muted">Formule platí Klidem. Klid vrací odpočinek u ohně a čerstvá louč.</p>
  </>;
}
