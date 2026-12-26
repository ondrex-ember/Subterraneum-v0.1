import type {GameState} from '../game/types';
import {bagCount} from '../game/inventory';
import {itemDef,itemName} from '../game/itemCatalog';
import {FIRE_RULES,fireInReach,fireRemaining,frontFirePosition,nearbyLitFire,CAMP_REST_FUEL,CAMP_REST_CALM,campMeal} from '../game/caveFire';
import {FIRE_COSTS,COOK_FUEL,fireActionBlocker,type FireAction} from '../game/caveFireActions';
import {ItemIcon,type ItemIconName} from './ItemIcon';
export function CaveFirePanel({state,onAction}:{state:GameState;onAction:(a:FireAction)=>void}){
 const fire=fireInReach(state),left=fire?fireRemaining(state,fire):0,front=frontFirePosition(state);
 const rows: {id:FireAction;label:string;detail:string}[]=fire?[
  {id:'refuel',label:left?'Přiložit klacek':'Znovu zapálit',detail:`+${FIRE_RULES[fire.stage].refuel} kroků paliva (nejvýše ${FIRE_RULES[fire.stage].capacity})`},
  ...(fire.stage==='fire'?[{id:'upgrade' as const,label:'Vylepšit na ohniště',detail:'Kamenný kruh, vaření a delší výdrž při přikládání.'}]:[
    {id:'cook' as const,label:'Opéct maso',detail:`1 porce · +8 HP při snědení, nejvýše do 80 % · ${COOK_FUEL} kroků paliva`},
    ...(fire.stage==='hearth'?[{id:'camp' as const,label:'Zřídit tábořiště',detail:'Lože a zásoby u ohniště. Umožní dlouhý odpočinek.'}]:[{id:'rest' as const,label:'Odpočinout si',detail:`Plné HP, +${CAMP_REST_CALM} Klid. Cena: 1 jídlo a ${CAMP_REST_FUEL} kroků paliva. Pozor na přepadení.`}])
  ]),
 ]:[{id:'build',label:'Založit oheň',detail:'Osvětlené místo v jeskyni · 60 kroků paliva · vyžaduje zdroj ohně.'}];
 return <section className="focus-fire-panel" data-testid="focus-fire-panel">
  <header className="focus-fire-heading"><ItemIcon name="torch"/><div><h3>{fire?fire.stage==='camp'?'Tábořiště':fire.stage==='hearth'?'Kamenné ohniště':'Oheň':'Rozdělat oheň'}</h3>
   <small>{fire?`Místo ${fire.x}, ${fire.y}`:`Pole před družinou · ${front.x}, ${front.y}`}</small></div></header>
  {fire&&<div className="focus-fire-status"><strong>{left?'Hoří':'Vyhaslé'}</strong><span>{left} kroků paliva</span><meter min={0} max={FIRE_RULES[fire.stage].capacity} value={left}/><small>{left?'Poskytuje světlo a teplo.':'Zůstává na mapě. Lze znovu zapálit.'}</small></div>}
  {!fire&&nearbyLitFire(state)&&<p>V okolí hoří jiný oheň. Přistup k němu pro obsluhu.</p>}
  {rows.map(({id,label,detail})=>{const blocker=fireActionBlocker(state,id),meal=campMeal(state);return <div key={id} className="focus-fire-recipe">
   <h4>{label}</h4><p>{detail}</p>
   <div className="focus-fire-cost">{id==='rest'?<>
      <span data-ready={!!meal}><ItemIcon name={meal==='cooked_meat'?'cooked_meat':'bread'}/>{meal?itemName(meal):'Jídlo'} <b>{meal?bagCount(state,meal):0}/1</b></span>
      <span data-ready={left>=CAMP_REST_FUEL}><ItemIcon name="torch"/> Palivo <b>{left}/{CAMP_REST_FUEL}</b></span>
    </>:FIRE_COSTS[id].map(({item,amount})=><span key={item} data-ready={bagCount(state,item)>=amount}><ItemIcon name={itemDef(item).icon as ItemIconName}/>{itemName(item)} <b>{bagCount(state,item)}/{amount}</b></span>)}</div>
   <div className="pb09-actions"><button data-primary="true" data-testid={'fire-'+id} disabled={!!blocker} onClick={()=>onAction(id)}>{label}</button>{blocker&&<small>{blocker}</small>}</div>
  </div>;})}
  <p className="focus-fire-note">Palivo ubývá při pohybu, vaření a odpočinku. Jídlo sníš v batohu. Zatím bez simulace teploty, hladu a únavy.</p>
 </section>;
}
