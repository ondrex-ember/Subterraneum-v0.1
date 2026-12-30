import {acNote,effectiveAc} from '../game/calmHelp';
import {conditionOf,type Gauge} from '../game/condition';
import {itemName} from '../game/itemCatalog';
import type {GameState} from '../game/types';
import {portraits} from './PartyBook';
import './ConditionPage.css';

/** One line of a need: name, bar, number, and in words what it means. */
function Bar({g,onOpen}:{g:Gauge;onOpen?:(page:Gauge['page'])=>void}){
 const value=Math.floor(g.value);
 const inside=<>
  <span className="stav-bar-head"><strong>{g.label}</strong><span>{g.tier===g.label?'':g.tier}</span><b>{value} %</b></span>
  <span className="stav-track" role="progressbar" aria-label={g.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><i style={{width:value+'%'}}/></span>
  <small>{g.hint}</small>
 </>;
 const props={className:'stav-bar','data-severity':g.severity,'data-testid':'stav-'+g.id};
 return onOpen?<button type="button" {...props} onClick={()=>onOpen(g.page)}>{inside}</button>:<div {...props}>{inside}</div>;
}
/** The needs at the top of the bag. */
export function Needs({state}:{state:GameState}){
 const c=conditionOf(state);
 return <div className="stav-grid" data-testid="bag-needs">{[...c.body,c.mind].map(g=><Bar key={g.id} g={g}/>)}</div>;
}
/** How the whole party is doing. */
export function ConditionPage({state,onOpen}:{state:GameState;onOpen:(page:Gauge['page'])=>void}){
 const c=conditionOf(state);
 return <div data-testid="journal-condition-page">
  <div className="stav-people">{[state.party.player,state.party.havel].map(m=><div key={m.id}>
   <img src={portraits[m.id]} alt="" draggable={false}/>
   <div><strong>{m.name}</strong><span>HP {m.hp}/{m.maxHp} · AC {effectiveAc(state,m)}{acNote(state,m)&&` (${acNote(state,m)})`} · úroveň {m.level}</span>
    <span className="stav-track" data-kind="hp" role="progressbar" aria-label={`${m.name}: zdraví`} aria-valuemin={0} aria-valuemax={m.maxHp} aria-valuenow={m.hp}><i style={{width:Math.max(0,m.hp/m.maxHp*100)+'%'}}/></span>
    <small>{[m.gear.weapon,m.gear.armor].filter(id=>id!==null).map(id=>itemName(id!)).join(' · ')}</small></div>
  </div>)}</div>
  <h4>Tělo</h4><div className="stav-grid">{c.body.map(g=><Bar key={g.id} g={g} onOpen={onOpen}/>)}</div>
  <h4>Mysl</h4><div className="stav-grid" data-one="true"><Bar g={c.mind} onOpen={onOpen}/></div>
  <h4>Co právě působí</h4>
  {c.effects.length?<ul className="pb09-effects">{c.effects.map(e=><li key={e}>{e}</li>)}</ul>:<p className="pb09-muted">Nic zvláštního.</p>}
  <h4>Neduhy</h4>
  {c.ailments.length?c.ailments.map(a=><section key={a.id} className="pb09-detail"><strong>{a.name}</strong><p>{a.cause} {a.advice}</p><small>Léčí: {a.cure}</small></section>)
   :<p className="pb09-muted">Zdrávi. Žádné neduhy.</p>}
 </div>;
}
