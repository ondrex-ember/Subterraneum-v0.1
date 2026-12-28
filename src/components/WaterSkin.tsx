import {drinkBlocker,skinOf,sips,thirstOf,RAW_CALM,SIP_THIRST,SKIN_SIPS,WATER_NAMES,type WaterKind} from '../game/water';
import {thirstLabel} from '../game/survival';
import type {GameState} from '../game/types';

const KINDS:readonly WaterKind[]=['holy','boiled','raw'];
const HINT:Readonly<Record<WaterKind,string>>={holy:'neubírá Klid · škodí nemrtvým',boiled:'neubírá Klid',raw:`−${RAW_CALM} Klid`};

/** The skin in the bag tab: three drops, what is in them and a sip of each. */
export function WaterSkin({state,onDrink}:{state:GameState;onDrink:(kind:WaterKind)=>void}){
 const skin=skinOf(state),total=sips(state);
 const drops=KINDS.flatMap(kind=>Array.from({length:skin[kind]},()=>kind));
 const why=KINDS.filter(k=>skin[k]).map(k=>drinkBlocker(state,k))[0];
 return <section className="pb09-detail vak" data-testid="water-skin">
  <div className="superstes-food-head"><strong>Měch s vodou</strong>
   <span className="vak-drops" aria-label={`${total} z ${SKIN_SIPS} doušků`}>{Array.from({length:SKIN_SIPS},(_,i)=><i key={i} data-kind={drops[i]??'empty'}/>)}</span></div>
  <p className="pb09-muted">Žízeň <b>{Math.floor(thirstOf(state))} %</b> · {thirstLabel(thirstOf(state))} · doušek −{SIP_THIRST}</p>
  {total?KINDS.filter(k=>skin[k]).map(k=><div key={k} className="vak-row">
    <div><strong>{WATER_NAMES[k]} <small>×{skin[k]}</small></strong><span>{HINT[k]}</span></div>
    <button type="button" data-testid={'drink-'+k} disabled={!!drinkBlocker(state,k)} title={drinkBlocker(state,k)??'Vypít doušek'} onClick={()=>onDrink(k)}>Napít</button>
   </div>)
  :<p className="pb09-muted">Prázdný. U vody stiskni F: ve studni, u kohoutku s kamenným umyvadélkem nebo u tůně v jeskyni. Napijete se a měch se naplní.</p>}
  {why&&<small>{why}</small>}
 </section>;
}
