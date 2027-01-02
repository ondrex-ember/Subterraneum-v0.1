/** The Admin Cella's trials (docs/ZKOUSENI.md): the sky as the author wants it, things and body at will, and the
 * frame meter. A tag on the picture opens it and tells what is being tried. */
import {useState} from 'react';
import {ADMIN_BODIES,type AdminBody} from '../game/adminBodies';
import {DAY_MOMENTS,KIT_ITEMS,NO_TRIAL,SEASONS,WEATHERS,clockText,skyTried,trialHour,trialText,type KitAct,type Trial} from '../game/adminTrial';
import {BAG_PLACES,bagCount,bagPlacesUsed} from '../game/inventory';
import {itemName,type ItemId} from '../game/itemCatalog';
import {stoveLit} from '../game/stove';
import {WEATHER_LABELS,type TitleAtmosphere} from '../game/titleAtmosphere';
import type {GameState} from '../game/types';

export function AdminTrialPanel({trial,sky,state,note,onTrial,onKit,onBody,onClose}:{
 trial:Trial;/** The sky as the picture has it now. */sky:TitleAtmosphere;state:GameState;note:string|null;
 onTrial:(trial:Trial)=>void;onKit:(act:KitAct)=>void;onBody:(body:AdminBody)=>void;onClose:()=>void}){
 const [item,setItem]=useState<ItemId>('axe');
 // A click gives the keys back to the room behind
 const give=(e:{currentTarget:HTMLElement})=>e.currentTarget.blur();
 const chip=(id:string,label:string,on:boolean,act:()=>void)=><button key={id} type="button" className="fc08-action" data-testid={'trial-'+id}
   aria-pressed={on} onClick={e=>{give(e);act();}}>{label}</button>;
 const act=(id:string,label:string,what:KitAct)=><button type="button" className="fc08-action" data-testid={'trial-'+id}
   onClick={e=>{give(e);onKit(what);}}>{label}</button>;
 const hour=trialHour(trial)??sky.hour,stove=state.monastery.stove;
 return <div className="fc08-panel cella-list cella-trial" role="dialog" aria-label="Zkoušení" data-testid="trial-panel"
   onKeyDown={e=>{if(e.key==='Escape')onClose();e.stopPropagation();}}>
  <div className="fc08-panel-head"><div><small>TENTAMEN</small><strong>Zkoušení</strong></div>
   <button type="button" className="fc08-close" aria-label="Zavřít" onClick={onClose}>×</button></div>
  <small role="status" data-testid="trial-sky">Na obrazovce: {sky.everydayLabel}, {sky.canonicalLabel} · {sky.weatherLabel}{sky.temperatureC===null?'':' · '+sky.temperatureC+' °C'}</small>
  {note&&<small role="status" className="cella-trial-note" data-testid="trial-note">{note}</small>}

  <fieldset><legend>Vtělení</legend><div className="cella-chips">
   {ADMIN_BODIES.map(b=><button key={b.id} type="button" className="fc08-action" data-testid={'trial-body-'+b.id}
     onClick={e=>{give(e);onBody(b.id);}}>{b.label}</button>)}
  </div>
  <small>Bez ceny, bez času, odkudkoli z místnosti. Zpět klávesou Y nebo tlačítkem Návrat.</small></fieldset>

  <fieldset><legend>Protivník</legend><div className="cella-chips">
   {act('foe-bat','Obří netopýr',{kind:'foe',spell:'vespertilio'})}
   {act('foe-jackdaw','Obří kavka',{kind:'foe',spell:'monedula'})}
   {act('foe-away','Odvolat',{kind:'foeAway'})}
  </div>
  <small>Cvičný, bez zkušeností a kořisti. Zaútočí až po prvním úderu.</small></fieldset>

  <fieldset><legend>Čas</legend><div className="cella-chips">
   {chip('time-live','Teď',trial.time===null,()=>onTrial({...trial,time:null}))}
   {DAY_MOMENTS.map(m=>chip('time-'+m.id,m.label,trial.time===m.id,()=>onTrial({...trial,time:m.id})))}
  </div>
  <label className="cella-trial-hour"><input type="range" min={0} max={23.75} step={.25} value={Math.round(hour*4)/4%24} data-testid="trial-hour"
    aria-label="Hodina" onChange={e=>onTrial({...trial,time:Number(e.target.value)})} onPointerUp={give}/><span>{clockText(hour)}</span></label>
  </fieldset>

  <fieldset><legend>Počasí</legend><div className="cella-chips">
   {chip('weather-live','Teď',trial.weather===null,()=>onTrial({...trial,weather:null}))}
   {WEATHERS.map(w=>chip('weather-'+w,WEATHER_LABELS[w],trial.weather===w,()=>onTrial({...trial,weather:w})))}
  </div></fieldset>

  <fieldset><legend>Období</legend><div className="cella-chips">
   {chip('season-live','Teď',trial.season===null,()=>onTrial({...trial,season:null}))}
   {SEASONS.map(s=>chip('season-'+s.id,s.label,trial.season===s.id,()=>onTrial({...trial,season:s.id})))}
  </div>
  <small>Mění oblohu, listí, sníh a led. Nic z toho se neukládá do tvé vlastní hry.</small></fieldset>
  <div className="fc08-actions">
   <button type="button" className="fc08-action" data-testid="trial-reset" disabled={!skyTried(trial)}
     onClick={e=>{give(e);onTrial({...NO_TRIAL,meter:trial.meter});}}>Vrátit vše jako venku</button>
  </div>

  <fieldset><legend>Postava a věci</legend>
   <small data-testid="trial-body">Klid {state.calm} % · zdraví {state.party.player.hp}/{state.party.player.maxHp} · batoh {bagPlacesUsed(state)}/{BAG_PLACES} míst</small>
   <div className="cella-trial-item">
    <select value={item} aria-label="Věc" data-testid="trial-item" onChange={e=>setItem(e.target.value as ItemId)}>
     {KIT_ITEMS.map(id=><option key={id} value={id}>{itemName(id)}{bagCount(state,id)?' ('+bagCount(state,id)+')':''}</option>)}
    </select>
    {act('item-less','−1',{kind:'item',item,amount:-1})}
    {act('item-more','+1',{kind:'item',item,amount:1})}
   </div>
   <div className="fc08-actions">
    {act('kit-stove','Sekera, křesadlo, troud, dřevo',{kind:'stoveKit'})}
    {act('kit-start','Batoh jako na začátku',{kind:'startBag'})}
   </div>
   <div className="cella-chips"><span>Klid</span>{[0,50,100].map(v=>chip('calm-'+v,v+' %',state.calm===v,()=>onKit({kind:'calm',value:v})))}</div>
   <div className="cella-chips"><span>Zdraví</span>
    {act('health-low','Čtvrtina',{kind:'health',share:.25})}
    {act('health-half','Polovina',{kind:'health',share:.5})}
    {act('health-full','Plné',{kind:'health',share:1})}
   </div>
  </fieldset>

  <fieldset><legend>Kamna a krb</legend>
   <div className="cella-chips"><span>Kamna v cele</span>
    {chip('stove-cold','Studená',!stoveLit(stove)&&!stove?.heat,()=>onKit({kind:'stove',to:'cold'}))}
    {chip('stove-laid','Naložená',!stoveLit(stove)&&!!stove?.heat,()=>onKit({kind:'stove',to:'laid'}))}
    {chip('stove-lit','Hoří',stoveLit(stove),()=>onKit({kind:'stove',to:'lit'}))}
   </div>
   <div className="cella-chips"><span>Krb ve Foculu</span>
    {chip('hearth-out','Vyhaslý',state.monastery.fuel<=0,()=>onKit({kind:'hearth',lit:false}))}
    {chip('hearth-full','Hoří',state.monastery.fuel>0,()=>onKit({kind:'hearth',lit:true}))}
   </div>
  </fieldset>

  <fieldset><legend>Výkon</legend>
   <label><input type="checkbox" data-testid="trial-meter" checked={trial.meter} onChange={e=>{onTrial({...trial,meter:e.target.checked});give(e);}}/>
    <span>Měřič na obrazovce<small>Snímky za sekundu a kolik práce dá obraz. Zůstane i po zavření panelu.</small></span></label>
  </fieldset>
 </div>;
}
/** The way in, and what is being tried, always in sight so that a tried sky is not taken for the real one. */
export function AdminTrialTag({trial,open,onOpen}:{trial:Trial;open:boolean;onOpen:()=>void}){
 const text=trialText(trial);
 return <button type="button" className="cella-trial-tag" data-testid="trial-open" data-tried={text?true:undefined} aria-expanded={open}
   onClick={e=>{e.currentTarget.blur();onOpen();}}>Zkoušení{text&&<small data-testid="trial-summary">{text}</small>}</button>;
}
