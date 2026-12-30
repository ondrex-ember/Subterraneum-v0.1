import {FOOD_PROFILES,SHORT_REST_FUEL,SHORT_REST_RECOVERY,survivalStatus} from '../game/survival';
import type {GameState} from '../game/types';
import {bagCount} from '../game/inventory';
import {itemDef,itemName} from '../game/itemCatalog';
import {FIRE_RULES,caveFireEnabled,fireInReach,fireRemaining,frontFirePosition,nearbyLitFire,CAMP_REST_FUEL,CAMP_REST_CALM,campMeal} from '../game/caveFire';
import {FIRE_COSTS,BOIL_FUEL,BREW_FUEL,COOK_FUEL,MUSHROOM_COOK_FUEL,fireActionBlocker,type FireAction} from '../game/caveFireActions';
import {skinOf,sips} from '../game/water';
import {ItemIcon,type ItemIconName} from './ItemIcon';
export function CaveFirePanel({state,onAction}:{state:GameState;onAction:(a:FireAction)=>void}){
 if(!caveFireEnabled(state))return <section className="focus-fire-panel" data-testid="focus-fire-panel">
  <header className="focus-fire-heading"><ItemIcon name="torch"/><div><h3>Oheň</h3><small>Tady se nerozdělává</small></div></header>
  <div className="superstes-fire-needs"><span>Hlad <b>{Math.floor(survivalStatus(state).hunger)} %</b></span><span>Únava <b>{Math.floor(survivalStatus(state).fatigue)} %</b></span></div>
  <p className="focus-fire-note">Vlastní oheň se rozdělává jen v jeskyni. Jinde si odpočineš u krbu ve Foculu nebo u Božích muk.</p>
 </section>;
 const fire=fireInReach(state),left=fire?fireRemaining(state,fire):0,front=frontFirePosition(state);
 const rows: {id:FireAction;label:string;detail:string}[]=fire?[
  {id:'refuel',label:left?'Přiložit klacek':'Znovu zapálit',detail:`+${FIRE_RULES[fire.stage].refuel} kroků paliva (nejvýše ${FIRE_RULES[fire.stage].capacity})`},
  ...(fire.stage==='fire'?[{id:'upgrade' as const,label:'Vylepšit na ohniště',detail:'Kamenný kruh, vaření a delší výdrž při přikládání.'}]:[
    {id:'cook' as const,label:'Opéct maso',detail:`−${FOOD_PROFILES.cooked_meat.satiety} Hlad · +8 HP do 80 % · ${COOK_FUEL} kroků paliva`},
    {id:'cook_mushrooms' as const,label:'Opéct houby',detail:`−${FOOD_PROFILES.cooked_mushrooms.satiety} Hlad · +4 HP do 80 % · ${MUSHROOM_COOK_FUEL} kroky paliva`},
    {id:'boil' as const,label:'Převařit vodu',detail:`Syrové doušky z měchu přestanou ubírat Klid · ${BOIL_FUEL} kroky paliva.`},
    {id:'brew' as const,label:'Uvařit tonikum síly',detail:`+30 HP zraněnějšímu · kotlík, doušek vody a ${BREW_FUEL} kroků paliva.`},
    {id:'short_rest' as const,label:'Krátce si odpočinout',detail:`Únava −${SHORT_REST_RECOVERY} bodů · ${SHORT_REST_FUEL} kroků paliva. Bez jídla, bez léčení. Riziko přepadení.`},
    ...(fire.stage==='hearth'?[{id:'camp' as const,label:'Zřídit tábořiště',detail:'Lože a zásoby u ohniště. Umožní dlouhý odpočinek.'}]:[{id:'rest' as const,label:'Odpočinout si',detail:`Plné HP, Únava 0, +${CAMP_REST_CALM} Klid. Cena: 1 jídlo a ${CAMP_REST_FUEL} kroků paliva. Pozor na přepadení.`}])
  ]),
 ]:[{id:'build',label:'Založit oheň',detail:'Osvětlené místo v jeskyni · 60 kroků paliva · vyžaduje zdroj ohně.'}];
 return <section className="focus-fire-panel" data-testid="focus-fire-panel">
  <header className="focus-fire-heading"><ItemIcon name="torch"/><div><h3>{fire?fire.stage==='camp'?'Tábořiště':fire.stage==='hearth'?'Kamenné ohniště':'Oheň':'Rozdělat oheň'}</h3>
   <small>{fire?`Místo ${fire.x}, ${fire.y}`:`Pole před družinou · ${front.x}, ${front.y}`}</small></div></header>
  <div className="superstes-fire-needs"><span>Hlad <b>{Math.floor(survivalStatus(state).hunger)} %</b></span><span>Únava <b>{Math.floor(survivalStatus(state).fatigue)} %</b></span></div>
  {fire&&<div className="focus-fire-status"><strong>{left?'Hoří':'Vyhaslé'}</strong><span>{left} kroků paliva</span><meter min={0} max={FIRE_RULES[fire.stage].capacity} value={left}/><small>{left?'Poskytuje světlo a teplo.':'Zůstává na mapě. Lze znovu zapálit.'}</small></div>}
  {!fire&&nearbyLitFire(state)&&<p>V okolí hoří jiný oheň. Přistup k němu pro obsluhu.</p>}
  {rows.map(({id,label,detail})=>{const blocker=fireActionBlocker(state,id),meal=campMeal(state);return <div key={id} className="focus-fire-recipe">
   <h4>{label}</h4><p>{detail}</p>
   <div className="focus-fire-cost">{id==='boil'?<>
      <span data-ready={bagCount(state,'kettle')>0}><ItemIcon name="kettle"/>Kotlík <b>{bagCount(state,'kettle')}/1</b></span>
      <span data-ready={skinOf(state).raw>0}>Syrová voda <b>{skinOf(state).raw}</b></span>
    </>:id==='brew'?<>
      <span data-ready={bagCount(state,'kettle')>0}><ItemIcon name="kettle"/>Kotlík <b>{bagCount(state,'kettle')}/1</b></span>
      <span data-ready={sips(state)>0}>Doušek vody <b>{sips(state)}/1</b></span>
      {FIRE_COSTS.brew.map(({item,amount})=><span key={item} data-ready={bagCount(state,item)>=amount}><ItemIcon name={itemDef(item).icon as ItemIconName}/>{itemName(item)} <b>{bagCount(state,item)}/{amount}</b></span>)}
    </>:id==='rest'?<>
      <span data-ready={!!meal}><ItemIcon name={meal?itemDef(meal).icon:'bread'}/>{meal?itemName(meal):'Jídlo'} <b>{meal?bagCount(state,meal):0}/1</b></span>
      <span data-ready={left>=CAMP_REST_FUEL}><ItemIcon name="torch"/> Palivo <b>{left}/{CAMP_REST_FUEL}</b></span>
    </>:id==='short_rest'?<span data-ready={left>=SHORT_REST_FUEL}><ItemIcon name="torch"/> Palivo <b>{left}/{SHORT_REST_FUEL}</b></span>:FIRE_COSTS[id].map(({item,amount})=><span key={item} data-ready={bagCount(state,item)>=amount}><ItemIcon name={itemDef(item).icon as ItemIconName}/>{itemName(item)} <b>{bagCount(state,item)}/{amount}</b></span>)}</div>
   <div className="pb09-actions"><button data-primary="true" data-testid={'fire-'+id} disabled={!!blocker} onClick={()=>onAction(id)}>{label}</button>{blocker&&<small>{blocker}</small>}</div>
  </div>;})}
  <p className="focus-fire-note">Palivo ubývá při pohybu, vaření a odpočinku. Jídlo sníš v batohu. Teplota zůstává zatím statická.</p>
 </section>;
}
