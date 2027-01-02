/** The author's trials in the Admin Cella (docs/ZKOUSENI.md): another hour, weather and season than those outside,
 * and things, Calm, health and fires set at will. Nothing here runs in the public game or in the author's own one. */
import {ADMIN,SLOT} from './edition';
import {createInitialGameState,appendLog,cloneState,DIR_VECTORS} from './engine';
import {createEnemyPreset} from './enemyCatalog';
import {tileAt} from './world/worldStore';
import {WINGED,type WingedSpell} from './winged';
import {bagCount,changeBag,fitsInBag,forgetLent,lentCount} from './inventory';
import {ITEM_IDS,itemName,type ItemId} from './itemCatalog';
import {BASKET_LOGS,LOG_SECONDS,STOVE_LOGS,coldStove,logsWord} from './stove';
import {buildAtmosphere,computeMoonIllumination,olomoucClock,olomoucSolarElevation,WEATHER_LABELS,type TitleAtmosphere,type WeatherKind} from './titleAtmosphere';
import type {Season} from './sky';
import type {GameState} from './types';

// ---------------------------------------------------------------------------------------------- hour, weather, season

export type DayMoment='dawn'|'day'|'dusk'|'night';
export const DAY_MOMENTS:readonly {id:DayMoment;label:string}[]=[
 {id:'dawn',label:'Úsvit'},{id:'day',label:'Den'},{id:'dusk',label:'Soumrak'},{id:'night',label:'Noc'}];
export const WEATHERS:readonly WeatherKind[]=['clear','cloudy','fog','rain','snow','storm'];
export const SEASONS:readonly {id:Season;label:string;month:number;day:number}[]=[
 // a day that shows the season at its plainest: young leaf, full leaf, gold, bare
 {id:'spring',label:'Jaro',month:4,day:15},{id:'summer',label:'Léto',month:6,day:15},
 {id:'autumn',label:'Podzim',month:9,day:12},{id:'winter',label:'Zima',month:0,day:15}];

/** What is being tried; null is "as it is outside". A moment of the day keeps its meaning when the season changes,
 * a number is the hour itself. */
export interface Trial {time:DayMoment|number|null;weather:WeatherKind|null;season:Season|null;
 /** The frame meter over the picture (frameMeter.ts). */
 meter:boolean}
export const NO_TRIAL:Trial={time:null,weather:null,season:null,meter:false};
export const skyTried=(t:Trial):boolean=>t.time!==null||t.weather!==null||t.season!==null;

/** The day that stands for a season, this year; today when no season is tried. */
export function trialDay(season:Season|null,now:Date):Date{
 const s=SEASONS.find(q=>q.id===season);
 return s?new Date(Date.UTC(olomoucClock(now).year,s.month,s.day,11)):now;
}

/** The hour of a moment of that day. Dawn and dusk go by the sun, so they are dawn and dusk in every season. */
export function momentHour(moment:DayMoment,day:Date):number{
 if(moment==='day')return 12.5;
 if(moment==='night')return 0;
 const [from,to]=moment==='dawn'?[2,12]:[23,13],step=from<to?.05:-.05;
 for(let h=from;step>0?h<to:h>to;h+=step)if(olomoucSolarElevation(day,h)>=3)return Math.round(h*20)/20;
 return moment==='dawn'?6:18;
}

const SEASON_C:Record<Season,number>={spring:12,summer:21,autumn:10,winter:-3};
const WEATHER_C:Record<WeatherKind,number>={clear:2,cloudy:0,fog:-1,rain:-2,snow:-4,storm:-1};

/** The hour the trial stands at; null while the clock outside goes. */
export const trialHour=(t:Trial,now:Date=new Date()):number|null=>typeof t.time==='string'?momentHour(t.time,trialDay(t.season,now)):t.time;

/** The sky of the game under the trial. Untouched, and the very same object, when nothing about it is tried. */
export function triedAtmosphere(live:TitleAtmosphere,trial:Trial,now:Date=new Date()):TitleAtmosphere{
 if(!skyTried(trial))return live;
 const day=trialDay(trial.season,now),weather=trial.weather??live.weather;
 const hour=trialHour(trial,now)??live.hour;
 // another weather or season brings its own warmth; else the measured one stays
 let temperatureC=live.temperatureC;
 if(trial.weather||trial.season){
  const season=trial.season??(['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'] as const)[olomoucClock(day).month];
  const elevation=olomoucSolarElevation(day,hour);
  temperatureC=SEASON_C[season]+WEATHER_C[weather]+(elevation<0?-5:0);
  if(weather==='snow')temperatureC=Math.min(temperatureC,-1);
  // what is tried must hold together: it does not rain in a hard frost
  if(weather==='rain'||weather==='storm')temperatureC=Math.max(temperatureC,1);
 }
 return {...buildAtmosphere({presetId:'live',source:'preview',hour,weather,temperatureC,windKmh:trial.weather?undefined:live.windKmh,
  moonIllumination:computeMoonIllumination(day),solarElevation:olomoucSolarElevation(day,hour)}),day};
}

export const clockText=(hour:number)=>{const m=Math.round(hour*60)%1440;return Math.floor(m/60)+':'+String(m%60).padStart(2,'0');};
/** One line for the tag on the picture; empty when all is as outside. */
export function trialText(t:Trial):string{
 const time=typeof t.time==='number'?clockText(t.time):DAY_MOMENTS.find(m=>m.id===t.time)?.label??'';
 return [time,t.weather?WEATHER_LABELS[t.weather]:'',SEASONS.find(s=>s.id===t.season)?.label??''].filter(Boolean).join(' · ');
}

const KEY='subterraneum_zkouseni_v1'+SLOT;
export function readTrial():Trial{
 try{
  const v=JSON.parse(window.localStorage.getItem(KEY)??'null') as Partial<Trial>|null;
  if(!v||typeof v!=='object')return NO_TRIAL;
  return {
   time:DAY_MOMENTS.some(m=>m.id===v.time)?v.time as DayMoment:typeof v.time==='number'&&v.time>=0&&v.time<24?v.time:null,
   weather:WEATHERS.includes(v.weather as WeatherKind)?v.weather as WeatherKind:null,
   season:SEASONS.some(s=>s.id===v.season)?v.season as Season:null,
   meter:v.meter===true,
  };
 }catch{return NO_TRIAL;}
}
export function writeTrial(t:Trial):void{
 try{if(!skyTried(t)&&!t.meter)window.localStorage.removeItem(KEY);else window.localStorage.setItem(KEY,JSON.stringify(t));}catch{/* lasts as long as the page */}
}

// ------------------------------------------------------------------------------------------ things, body and the fires

export type Stoves='cold'|'laid'|'lit';
export type KitAct=
 |{kind:'item';item:ItemId;amount:1|-1}
 /** Axe, flint, tinder and wood: all that the stove and the wood ask for. */
 |{kind:'stoveKit'}
 /** The bag as a new game has it. */
 |{kind:'startBag'}
 |{kind:'calm';value:number}
 |{kind:'health';share:number}
 |{kind:'stove';to:Stoves}
 |{kind:'hearth';lit:boolean}
 /** A giant to try the winged fight on, and taking it away again. */
 |{kind:'foe';spell:WingedSpell}
 |{kind:'foeAway'};

export const TRIAL_FOE_ID='admin_trial_foe';
/** A free square two or three steps off, ahead of the party if there is one. */
function foeSquare(state:GameState):{x:number;y:number}|undefined{
 const ahead=DIR_VECTORS[state.dir],seen=new Set([state.x+','+state.y]),queue=[{x:state.x,y:state.y,d:0}];
 let best:{x:number;y:number;score:number}|undefined;
 for(let i=0;i<queue.length;i++){
  const p=queue[i];
  if(p.d>=2){
   const t=tileAt(state,state.floor,p.x,p.y)!,score=(p.x-state.x)*ahead.dx+(p.y-state.y)*ahead.dy-p.d*.1;
   if(!t.loot&&!t.facility&&!state.enemies.some(e=>!e.defeated&&e.floor===state.floor&&e.x===p.x&&e.y===p.y)&&(!best||score>best.score))best={x:p.x,y:p.y,score};
  }
  if(p.d===3)continue;
  for(const v of Object.values(DIR_VECTORS)){
   const n={x:p.x+v.dx,y:p.y+v.dy,d:p.d+1},k=n.x+','+n.y;
   if(seen.has(k)||tileAt(state,state.floor,n.x,n.y)?.kind!=='floor')continue;
   seen.add(k);queue.push(n);
  }
 }
 return best;
}

const STOVE_KIT:readonly [ItemId,number][]=[['axe',1],['flint_steel',1],['tinder',3],['firewood',6]];
export const KIT_ITEMS:readonly ItemId[]=[...ITEM_IDS].sort((a,b)=>itemName(a).localeCompare(itemName(b),'cs'));

/** Does it in the Admin Cella's game and says what happened. The same state back means nothing was done. */
export function adminKit(state:GameState,act:KitAct,admin:boolean=ADMIN):{state:GameState;note:string}{
 const no=(note:string)=>({state,note});
 if(!admin||state.mode!=='playing')return no('To jde jen v admin hře.');
 const next=cloneState(state),done=(note:string)=>{appendLog(next,'narrative','Zkouška: '+note);return {state:next,note};};
 if(act.kind==='item'){
  const {item,amount}=act;
  if(amount<0){
   if(!bagCount(next,item))return no(itemName(item)+' v batohu není.');
   changeBag(next,item,-1);
   if(lentCount(next,item)>bagCount(next,item))forgetLent(next,item);
   return done(itemName(item)+' −1, v batohu '+bagCount(next,item)+'.');
  }
  if(!fitsInBag(next,[{item,amount:1}]))return no('Batoh je plný.');
  changeBag(next,item,1);
  return done(itemName(item)+' +1, v batohu '+bagCount(next,item)+'.');
 }
 if(act.kind==='stoveKit'){
  // only what is missing, so that a second press does not fill the bag
  const want=STOVE_KIT.map(([item,n])=>({item,amount:Math.max(0,n-bagCount(next,item))})).filter(w=>w.amount>0);
  if(!want.length)return no('Vše na kamna už máš.');
  if(!fitsInBag(next,want))return no('Batoh je plný.');
  for(const w of want)changeBag(next,w.item,w.amount);
  return done('sekera, křesadlo, troud a dřevo jsou v batohu.');
 }
 if(act.kind==='startBag'){
  next.bag={...createInitialGameState(state.seed,true).bag};
  delete next.borrowed;delete next.slingReady;
  return done('batoh je jako na začátku hry.');
 }
 if(act.kind==='calm'){
  next.calm=Math.max(0,Math.min(100,Math.round(act.value)));
  return done('Klid '+next.calm+' %.');
 }
 if(act.kind==='health'){
  for(const m of [next.party.player,next.party.havel])m.hp=Math.max(1,Math.min(m.maxHp,Math.round(m.maxHp*act.share)));
  next.deathSaves=null;
  return done('zdraví družiny '+Math.round(act.share*100)+' %.');
 }
 if(act.kind==='stove'){
  next.monastery.stove=act.to==='cold'?coldStove():{lit:act.to==='lit',heat:STOVE_LOGS*LOG_SECONDS,basket:BASKET_LOGS};
  return done(act.to==='cold'?'kamna jsou studená a koš prázdný.':'v kamnech '+STOVE_LOGS+' '+logsWord(STOVE_LOGS)+(act.to==='lit'?', hoří.':', nezatopeno.'));
 }
 if(act.kind==='foe'||act.kind==='foeAway'){
  const there=next.enemies.some(e=>e.id===TRIAL_FOE_ID);
  if(next.activeEnemyId===TRIAL_FOE_ID)return no('Nejdřív boj ukonči.');
  next.enemies=next.enemies.filter(e=>e.id!==TRIAL_FOE_ID);
  if(act.kind==='foeAway')return there?done('přivolaný protivník je pryč.'):no('Žádný přivolaný protivník tu není.');
  const at=foeSquare(next);
  if(!at)return no('Tady na něj není místo.');
  const foe={...createEnemyPreset(WINGED[act.spell].enemy,next.floor,at.x,at.y,'trial'),id:TRIAL_FOE_ID,training:true as const,xpReward:0,loot:[]};
  next.enemies.push(foe);
  return done(foe.name+' je opodál. Nezaútočí, dokud ho nevyrušíš.');
 }
 next.monastery.fuel=act.lit?86400:0;
 return done(act.lit?'krb ve Foculu hoří.':'krb ve Foculu vyhasl.');
}
