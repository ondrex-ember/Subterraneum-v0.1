import {survivalNeeded} from '../game/survival';
import { FACILITIES,FUEL_LABEL,FUEL_SECONDS,HOME_FUEL_MAX,JOB_DEFS,canStartJob,type FacilityId,type HomeAction,type FuelId,type LocalJobId } from '../game/monasteryData';
import {HERBS,HERB_IDS,growSeconds,troughIndex,troughReadyIn,troughStage} from '../game/winterGarden';
import type {GameState} from '../game/types';
const time=(s:number)=>s<60?Math.ceil(s)+' s':s<3600?Math.ceil(s/60)+' min':(s/3600).toFixed(s%3600===0?0:1).replace('.',',')+' h';
export function MonasteryPanel({state,id,onAction,onClose}:{state:GameState;id:FacilityId;onAction:(a:HomeAction)=>void;onClose:()=>void}){
 const home=state.monastery,f=FACILITIES[id],jobs=(Object.keys(JOB_DEFS) as LocalJobId[]).filter(k=>JOB_DEFS[k].facility===id);
 const btn=(label:string,action:HomeAction,disabled=false)=><button type="button" className="fc08-action" key={label} disabled={disabled} onClick={()=>onAction(action)}>{label}</button>;
 const garden=home.garden,trough=id==='trough'?garden?.troughs[troughIndex(state.x,state.y)??-1]:undefined;
 const stage=trough&&troughStage(trough,home.time),kept=HERB_IDS.filter(k=>garden?.herbs[k]);
 const partyNeedsRest=state.party.player.hp<state.party.player.maxHp||state.party.havel.hp<state.party.havel.maxHp||state.calm<100||state.world.generatorVersion===2&&survivalNeeded(state);
 return <div className="fc08-panel" role="dialog" aria-label={f.label} data-testid="facility-panel">
   <div className="fc08-panel-head"><div><small>{f.latin}</small><strong>{f.label}</strong></div><button type="button" onClick={onClose} className="fc08-close" aria-label="Zavřít">×</button></div>
   <p>{f.description}</p>
   {id==='hearth'&&<>
     <div className="fc08-meter"><span>{home.fuel>0?'Krb hoří':'Krb vyhasl'}</span><b>{time(home.fuel)} / 24 h</b></div>
     <div className="fc08-progress" role="progressbar" aria-label="Palivo krbu" aria-valuenow={Math.round(home.fuel/HOME_FUEL_MAX*100)}><i style={{width:home.fuel/HOME_FUEL_MAX*100+'%'}}/></div>
     <div className="fc08-actions">{(Object.keys(FUEL_SECONDS) as FuelId[]).map(k=>btn('+ '+FUEL_LABEL[k]+' ('+home.stock[k]+')',{kind:'fuel',fuel:k},!home.stock[k]||home.fuel>=HOME_FUEL_MAX))}
       {btn('Vymést popelník',{kind:'sweep'},home.lastSweep!==null&&home.time-home.lastSweep<86400||home.lastSweep===null&&home.fuel===0)}
       {btn(home.candleLit?'Zhasnout svíci':'Zapálit svíci',{kind:'candle'})}
     </div><small>Popel: {home.stock.ash} · Saze: {home.stock.carbonBlack}</small>
   </>}
   {(id==='hearth'||id==='bench')&&<div className="fc08-rest">
     <button type="button" className="fc08-action fc08-rest-btn" disabled={!partyNeedsRest} onClick={()=>onAction({kind:'rest'})}>
       {partyNeedsRest
         ? (home.fuel>0 ? 'Odpočinout u ohně (plné HP a Klid · 1 h)' : 'Odpočinout u chladného krbu (+HP, +Klid · 1 h)')
         : 'Družina je plně odpočatá (HP i Klid 100 %)'}
     </button>
     {survivalNeeded(state)&&<small>Odpočinek v klášteře obnoví i sytost a síly.</small>}
   </div>}
   {id==='window'&&<div className="fc08-actions">{btn(home.windowOpen?'Zavřít okenici':'Otevřít okenici',{kind:'window'})}</div>}
   {id==='gardenWindow'&&<div className="fc08-actions">{btn(home.gardenWindowOpen!==false?'Zavřít okno':'Otevřít okno',{kind:'window'})}</div>}
   {id==='incense'&&<div className="fc08-actions">{btn(home.incenseUntil>home.time?'Kadidlo doutná':'Zapálit kadidlo ('+home.stock.incense+')',{kind:'incense'},home.incenseUntil>home.time||home.stock.incense===0)}</div>}
   {id==='shelves'&&<small>Větve {home.stock.stick} · Kulatina {home.stock.log} · Uhel {home.stock.charcoal} · Dřevo {home.stock.wood}</small>}
   {id==='pantry'&&<small>Oves {home.stock.oats} · Sůl {home.stock.salt} · Nasolené maso {home.stock.saltedPork} · Mandle {home.stock.almond}</small>}
   {garden&&trough&&<>
     {trough.herb&&<><div className="fc08-meter"><span>{HERBS[trough.herb].label}</span><b>{stage==='ripe'?'Zralé':stage==='dry'?'Čeká na vodu':'Zbývá '+time(troughReadyIn(trough,home.time))}</b></div>
     <div className="fc08-progress" role="progressbar" aria-label="Růst" aria-valuenow={stage==='dry'?0:Math.round(100-troughReadyIn(trough,home.time)/growSeconds(trough.herb)*100)}><i style={{width:(stage==='dry'?0:100-troughReadyIn(trough,home.time)/growSeconds(trough.herb)*100)+'%'}}/></div></>}
     <div className="fc08-actions">
       {stage==='empty'&&HERB_IDS.filter(k=>garden.seeds[k]).map(k=>btn('Zasít: '+HERBS[k].label+' ('+garden.seeds[k]+')',{kind:'sow',herb:k}))}
       {stage==='dry'&&btn('Zalít',{kind:'water'})}
       {stage==='ripe'&&btn('Sklidit',{kind:'harvest'})}
     </div>
     {stage==='empty'&&!HERB_IDS.some(k=>garden.seeds[k])&&<small>Nemáš žádná semínka. Každá sklizeň jedno vrátí.</small>}
     <small>{kept.length?'Sklizeno: '+kept.map(k=>HERBS[k].label+' '+garden.herbs[k]+'×').join(' · '):'Zatím nic sklizeného.'}</small>
     <small>Sklizeň zůstává tady v klášteře, do batohu ani do Scriptoria se zatím nepřenáší.</small>
   </>}
   {jobs.map(k=>{const d=JOB_DEFS[k],j=home.jobs.find(j=>j.id===k&&!j.collected);
      return <div key={k} className="fc08-job"><div><b>{d.label}</b><small>{j?(j.readyAt>home.time?'Zbývá '+time(j.readyAt-home.time):'Připraveno'):'Délka '+time(d.duration)+' · hotovo '+home.stock[d.output]}</small></div>
      {j?btn('Odebrat',{kind:'collect',job:k},j.readyAt>home.time):btn('Připravit',{kind:'start',job:k},!canStartJob(home,k))}</div>;
   })}
   {(id==='bench'||id==='hearth'||id==='incense'||id==='trough'||jobs.length>0)&&<div className="fc08-wait"><small>Čas místnosti: {time(home.time)} · lokální výprava</small><div className="fc08-actions">{btn('Počkat 1 min',{kind:'wait',seconds:60})}{btn('Počkat 1 h',{kind:'wait',seconds:3600})}</div></div>}
 </div>;
}
