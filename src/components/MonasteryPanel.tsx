import {survivalNeeded} from '../game/survival';
import { FACILITIES,FUEL_LABEL,FUEL_SECONDS,HOME_FUEL_MAX,JOB_DEFS,MONASTERY_FLOOR,canStartJob,type FacilityId,type HomeAction,type FuelId,type LocalJobId } from '../game/monasteryData';
import {HERBS,HERB_IDS,PREPARATIONS,PREPARATION_IDS,gardenTime,preparationStock,troughGrow,troughIndex,troughReadyIn,troughStage} from '../game/winterGarden';
import type {GameState} from '../game/types';
import {StoreTransfer,type MoveItem} from './StoreTransfer';
import {DeskPanel,type DeskActions} from './DeskPanel';
import {CabinetList} from './CabinetList';
import {LibraryShelf} from './LibraryShelf';
import {isCabinet} from '../game/cabinets';
import {BASKET_LOGS,LOG_SECONDS,STOVE_LOGS,coldStove,stoveBlocker,stoveLit,stoveLogs} from '../game/stove';
import {cellaWarmth,restedCalm} from '../game/dndRules';
import {bagCount,fitsInBag,lentCount} from '../game/inventory';
import {axeByStove,cellaHas} from '../game/cellaFeatures';
const time=(s:number)=>s>=172800?Math.ceil(s/86400)+' d':s<60?Math.ceil(s)+' s':s<3600?Math.ceil(s/60)+' min':(s/3600).toFixed(s%3600===0?0:1).replace('.',',')+' h';
export function MonasteryPanel({state,id,onAction,onMove,onClose,desk}:{state:GameState;id:FacilityId;onAction:(a:HomeAction)=>void;onMove:MoveItem;onClose:()=>void;desk:Omit<DeskActions,'onSetOut'|'onYard'>}){
 const home=state.monastery,f=FACILITIES[id],jobs=(Object.keys(JOB_DEFS) as LocalJobId[]).filter(k=>JOB_DEFS[k].facility===id);
 const btn=(label:string,action:HomeAction,disabled=false)=><button type="button" className="fc08-action" key={label} disabled={disabled} onClick={()=>onAction(action)}>{label}</button>;
 const garden=home.garden,trough=id==='trough'?garden?.troughs[troughIndex(state.x,state.y)??-1]:undefined;
 const now=gardenTime(home),stage=trough&&troughStage(trough,now),grown=!trough||stage==='empty'||stage==='dry'?0:Math.round(100-troughReadyIn(trough,now)/troughGrow(trough)*100);
 const unbuilt=garden?.linked&&!garden.built,prep=garden?.prep,kept=HERB_IDS.filter(k=>garden?.herbs[k]);
 const partyNeedsRest=state.party.player.hp<state.party.player.maxHp||state.party.havel.hp<state.party.havel.maxHp||state.calm<100||state.world.generatorVersion>=2&&survivalNeeded(state);
 const stove=home.stove??coldStove(),logs=stoveLogs(stove),warmth=cellaWarmth(stoveLit(stove),home.fuel>0);
 // one line of advice: first what keeps wood out of the stove, then what keeps the spark from it
 const stoveNeed=id!=='stove'?null:(logs<STOVE_LOGS&&stove.basket+bagCount(state,'firewood')<1?stoveBlocker(state,stove,'add'):null)??(stove.lit?null:stoveBlocker(state,stove,'light'));
 return <div className="fc08-panel" role="dialog" aria-label={f.label} data-testid="facility-panel">
   <div className="fc08-panel-head"><div><small>{f.latin}</small><strong>{f.label}</strong></div><button type="button" onClick={onClose} className="fc08-close" aria-label="Zavřít">×</button></div>
   {id==='chest'&&!home.chest?.places?<p>Dlažba je tu světlejší, jako by na ní léta stála truhla. {state.launch?'Nová přibude, až si ve Scriptoriu vyrobíš Malou truhlu (Výroba: ingot, kování, 6 fošen, 2 kůže, 2 provazy) nebo koupíš Velkou.':'Teď je tu prázdno.'}</p>:<p>{f.description}</p>}
   {id==='chest'&&home.chest&&(home.chest.places>0||Object.keys(home.chest.items).length>0)&&<>
    <StoreTransfer state={state} which="chest" onMove={onMove}/>
    <small>{state.launch?'Výbava, smolné louče, chléb a antimonit odejdou po výpravě do zásob Scriptoria. Věci z jeskyně, obvazy, šišky a paklíče tu zůstanou.':'Věci z jeskyně, obvazy, šišky a paklíče tu počkají na další výpravu.'} Zdarma dostaneš příště jen to, co tu chybí do 3 obvazů, 2 šišek a 2 paklíčů.</small></>}
   {id==='bookshelf'&&<LibraryShelf state={state} container="cella" onStudy={item=>onAction({kind:'study',item})}/>}
   {isCabinet(id)&&<CabinetList state={state} which={id} onAction={onAction}/>}
   {id==='hearth'&&<>
     <div className="fc08-meter"><span>{home.fuel>0?'Krb hoří':'Krb vyhasl'}</span><b>{time(home.fuel)} / 24 h</b></div>
     <div className="fc08-progress" role="progressbar" aria-label="Palivo krbu" aria-valuenow={Math.round(home.fuel/HOME_FUEL_MAX*100)}><i style={{width:home.fuel/HOME_FUEL_MAX*100+'%'}}/></div>
     <div className="fc08-actions">{(Object.keys(FUEL_SECONDS) as FuelId[]).map(k=>btn('+ '+FUEL_LABEL[k]+' ('+home.stock[k]+')',{kind:'fuel',fuel:k},!home.stock[k]||home.fuel>=HOME_FUEL_MAX))}
       {btn('Vymést popelník',{kind:'sweep'},home.lastSweep!==null&&home.time-home.lastSweep<86400||home.lastSweep===null&&home.fuel===0)}
       {btn(home.candleLit?'Zhasnout svíci':'Zapálit svíci',{kind:'candle'})}
     </div><small>Popel: {home.stock.ash} · Saze: {home.stock.carbonBlack}</small>
   </>}
   {id==='stove'&&<>
     <div className="fc08-meter"><span>{stoveLit(stove)?'Kamna hoří':logs?'Naloženo, nezapáleno':'Kamna jsou studená'}</span><b>{logs} / {STOVE_LOGS} polen{logs?' · '+time(stove.heat):''}</b></div>
     <div className="fc08-progress" role="progressbar" aria-label="Dřevo v kamnech" aria-valuenow={Math.round(stove.heat/(STOVE_LOGS*LOG_SECONDS)*100)}><i style={{width:stove.heat/(STOVE_LOGS*LOG_SECONDS)*100+'%'}}/></div>
     <div className="fc08-actions">
       {btn('Přiložit poleno',{kind:'stove',op:'add'},!!stoveBlocker(state,stove,'add'))}
       {btn('Naložit kamna',{kind:'stove',op:'fill'},!!stoveBlocker(state,stove,'fill'))}
       {btn('Zatopit (troud '+bagCount(state,'tinder')+')',{kind:'stove',op:'light'},!!stoveBlocker(state,stove,'light'))}
       {btn('Uložit dřevo do koše',{kind:'stove',op:'store'},!!stoveBlocker(state,stove,'store'))}
     </div>
     <small>V koši {stove.basket} / {BASKET_LOGS} · v batohu dřevo {bagCount(state,'firewood')}, troud {bagCount(state,'tinder')}</small>
     {stoveNeed&&<small>{stoveNeed}</small>}
   </>}
   {id==='stove'&&axeByStove(state.floors[MONASTERY_FLOOR])&&<div data-testid="stove-axe">
     <div className="fc08-actions">
       {btn('Vzít sekeru',{kind:'take',item:'axe'},!fitsInBag(state,[{item:'axe',amount:1}]))}
       {btn('Vrátit sekeru',{kind:'giveBack',item:'axe'},!lentCount(state,'axe')||!bagCount(state,'axe'))}
     </div>
     <small>Sekera na dříví stojí u koše{bagCount(state,'axe')?' · v batohu ×'+bagCount(state,'axe'):lentCount(state,'axe')?' · nejdřív ji sundej':''}.</small>
   </div>}
   {id==='desk'&&<DeskPanel {...desk} trips={cellaHas(state.floors[MONASTERY_FLOOR],'trips')} onSetOut={()=>onAction({kind:'setOut'})} onYard={()=>onAction({kind:'toYard'})}/>}
   {(id==='hearth'||id==='bench'||id==='bed')&&<div className="fc08-rest">
     <button type="button" className="fc08-action fc08-rest-btn" disabled={!partyNeedsRest} onClick={()=>onAction({kind:'rest'})}>
       {partyNeedsRest
         ? id==='bed'
           ? (warmth>=1 ? 'Lehnout si (plné HP a Klid · 1 h)' : warmth===0 ? 'Lehnout si v chladné cele (plné HP, Klid +30 · 1 h)' : 'Lehnout si (plné HP, Klid na '+restedCalm(state.calm,warmth)+' % · 1 h)')
           : (home.fuel>0 ? 'Odpočinout u ohně (plné HP a Klid · 1 h)' : 'Odpočinout u chladného krbu (+HP, +Klid · 1 h)')
         : 'Družina je plně odpočatá (HP i Klid 100 %)'}
     </button>
     {id==='bed'&&partyNeedsRest&&warmth<1&&<small>{warmth===0?'Kamna i krb jsou studené.':stoveLit(stove)?'Kamna hřejí, ve Foculu je vyhaslo.':'Ve Foculu hoří, kamna jsou studená.'} Plný Klid dají až oboje.</small>}
     {survivalNeeded(state)&&<small>Odpočinek v klášteře obnoví i sytost a síly.</small>}
   </div>}
   {id==='cellaWindow'&&<div className="fc08-actions">{btn(home.cellaWindowOpen!==false?'Zavřít okenice':'Otevřít okenice',{kind:'window'})}</div>}
   {id==='window'&&<div className="fc08-actions">{btn(home.windowOpen?'Zavřít okenici':'Otevřít okenici',{kind:'window'})}</div>}
   {id==='gardenWindow'&&<div className="fc08-actions">{btn(home.gardenWindowOpen!==false?'Zavřít okno':'Otevřít okno',{kind:'window'})}</div>}
   {id==='incense'&&<div className="fc08-actions">{btn(home.incenseUntil>home.time?'Kadidlo doutná':'Zapálit kadidlo ('+home.stock.incense+')',{kind:'incense'},home.incenseUntil>home.time||home.stock.incense===0)}</div>}
   {id==='shelves'&&<small>Větve {home.stock.stick} · Kulatina {home.stock.log} · Uhel {home.stock.charcoal} · Dřevo {home.stock.wood}</small>}
   {id==='pantry'&&<small>Oves {home.stock.oats} · Sůl {home.stock.salt} · Nasolené maso {home.stock.saltedPork} · Mandle {home.stock.almond}</small>}
   {garden&&(trough||id==='herbShelf')&&unbuilt&&<small>{garden.built===undefined?'Čeká se na zprávu ze Scriptoria.':'Truhlíky jsou prázdné a okny táhne. Ve Scriptoriu prozkoumej a postav Herbularius II.'}</small>}
   {garden&&trough&&!unbuilt&&<>
     {trough.herb&&<><div className="fc08-meter"><span>{HERBS[trough.herb].label}</span><b>{stage==='ripe'?'Zralé':stage==='dry'?'Čeká na vodu':'Zbývá '+time(troughReadyIn(trough,now))}</b></div>
     <div className="fc08-progress" role="progressbar" aria-label="Růst" aria-valuenow={grown}><i style={{width:grown+'%'}}/></div></>}
     <div className="fc08-actions">
       {stage==='empty'&&HERB_IDS.filter(k=>garden.seeds[k]).map(k=>btn('Zasít: '+HERBS[k].label+' ('+garden.seeds[k]+')',{kind:'sow',herb:k}))}
       {stage==='dry'&&btn('Zalít',{kind:'water'})}
       {stage==='ripe'&&btn('Sklidit',{kind:'harvest'})}
     </div>
     {stage==='empty'&&!HERB_IDS.some(k=>garden.seeds[k])&&<small>{garden.linked?'Ve Scriptoriu nemáš žádná semínka bylin.':'Nemáš žádná semínka. Každá sklizeň jedno vrátí.'}</small>}
     {garden.linked?<small>{stage==='empty'?'Zasít tady znamená bez hnojiva, sklizeň bude menší. Pohnojit jde ve Scriptoriu.':'Truhlíky i sklizeň patří Scriptoriu, do batohu nic nepřibude.'}</small>:<><small>{kept.length?'Sklizeno: '+kept.map(k=>HERBS[k].label+' '+garden.herbs[k]+'×').join(' · '):'Zatím nic sklizeného.'}</small>
     <small>Sklizeň zůstává tady v klášteře, do batohu se nepřenáší.</small></>}
   </>}
   {id==='herbShelf'&&garden&&prep&&!unbuilt&&<>
     <div className="fc08-meter"><span>Obvaz na cestu</span><b>{prep.done?'Připravený, je v batohu':'Bylina nebo mast + hadr'}</b></div>
     {!prep.done&&<><div className="fc08-actions">{PREPARATION_IDS.filter(k=>preparationStock(garden,k)>0).map(k=>btn(PREPARATIONS[k]+' ('+preparationStock(garden,k)+')',{kind:'prepare',from:k},prep.rags<1))}</div>
       {!PREPARATION_IDS.some(k=>preparationStock(garden,k)>0)&&<small>{garden.linked?'Chybí řebříček, jitrocel nebo mast na rány.':'Chybí řebříček nebo jitrocel. Sklidíš je z truhlíků.'}</small>}
       <small>Čisté hadry: {prep.rags}{prep.rags<1&&garden.linked?'. Najdeš je při sběru nebo úklidu dvora.':''}</small></>}
     <small>Na jednu výpravu jen jeden.</small>
   </>}
   {jobs.map(k=>{const d=JOB_DEFS[k],j=home.jobs.find(j=>j.id===k&&!j.collected);
      return <div key={k} className="fc08-job"><div><b>{d.label}</b><small>{j?(j.readyAt>home.time?'Zbývá '+time(j.readyAt-home.time):'Připraveno'):'Délka '+time(d.duration)+' · hotovo '+home.stock[d.output]}</small></div>
      {j?btn('Odebrat',{kind:'collect',job:k},j.readyAt>home.time):btn('Připravit',{kind:'start',job:k},!canStartJob(home,k))}</div>;
   })}
   {(id==='bench'||id==='hearth'||id==='stove'||id==='incense'||id==='trough'&&!garden?.linked||jobs.length>0)&&<div className="fc08-wait"><small>Čas místnosti: {time(home.time)} · lokální výprava</small><div className="fc08-actions">{btn('Počkat 1 min',{kind:'wait',seconds:60})}{btn('Počkat 1 h',{kind:'wait',seconds:3600})}</div></div>}
 </div>;
}
