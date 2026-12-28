import type {GameState,CaveFire} from './types';
import type {ItemId} from './itemCatalog';
import {appendLog,cloneState,restAtCamp,restBrieflyAtHearth,type RollFn} from './engine';
import {bagCount,changeBag,fitsInBag} from './inventory';
import {ignitionSource} from './torchSystem';
import {skinOf,sips} from './water';
import {TONIC} from './tonic';
import {FIRE_RULES,caveFireEnabled,fireInReach,fireRemaining,fireKey,firePlacementBlocker,frontFirePosition,campRestBlocker,shortCaveRestBlocker} from './caveFire';
export type FireAction='build'|'refuel'|'upgrade'|'cook'|'cook_mushrooms'|'boil'|'brew'|'camp'|'rest'|'short_rest';
export const FIRE_COSTS:Record<FireAction,readonly {item:ItemId;amount:number}[]>={
 build:[{item:'wooden_stick',amount:2},{item:'dry_moss',amount:1}],
 refuel:[{item:'wooden_stick',amount:1}],
 upgrade:[{item:'cave_stone',amount:4}],
 cook:[{item:'raw_meat',amount:1}],
 cook_mushrooms:[{item:'cave_mushroom',amount:1}],
 boil:[],
 brew:[{item:'cave_root',amount:2},{item:'cave_mushroom',amount:2}],
 camp:[{item:'wooden_stick',amount:2},{item:'dry_moss',amount:1},{item:'animal_hide',amount:1}],
 rest:[],
 short_rest:[],
};
export const COOK_FUEL=5;
export const MUSHROOM_COOK_FUEL=3;
export const BOIL_FUEL=3;
export const BREW_FUEL=5;
export function fireActionBlocker(s:GameState,action:FireAction):string|null{
 if(!caveFireEnabled(s)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription)return 'Teď nelze pracovat s ohněm';
 if(action==='rest')return campRestBlocker(s);
 if(action==='short_rest')return shortCaveRestBlocker(s);
 const f=fireInReach(s),left=f?fireRemaining(s,f):0;
 if(action==='build'){const reason=firePlacementBlocker(s);if(reason)return reason;if(!ignitionSource(s))return 'Chybí zdroj ohně';}
 else if(!f)return 'Žádný oheň v dosahu';
 if(action==='refuel'&&f){if(left>=FIRE_RULES[f.stage].capacity)return 'Oheň má dost paliva';if(!left&&!ignitionSource(s))return 'Chybí zdroj ohně';}
 if(action==='upgrade'&&f&&f.stage!=='fire')return 'Ohniště již stojí';
 if(action==='camp'&&f&&f.stage!=='hearth')return 'Tábořiště potřebuje kamenné ohniště';
 if((action==='cook'||action==='cook_mushrooms')&&f){
  if(f.stage==='fire')return 'Nejdřív vybuduj kamenné ohniště';
  const need=action==='cook'?COOK_FUEL:MUSHROOM_COOK_FUEL;
  if(left<need)return `Přilož dřevo – vaření spotřebuje ${need} kroky paliva`;
 }
 if(action==='boil'&&f){
  if(!bagCount(s,'kettle'))return 'Chybí kotlík';
  if(!skinOf(s).raw)return 'V měchu není syrová voda';
  if(f.stage==='fire')return 'Nejdřív vybuduj kamenné ohniště';
  if(left<BOIL_FUEL)return `Přilož dřevo – převaření spotřebuje ${BOIL_FUEL} kroky paliva`;
 }
 if(action==='brew'&&f){
  if(!bagCount(s,'kettle'))return 'Chybí kotlík';
  if(!sips(s))return 'V měchu není voda';
  if(f.stage==='fire')return 'Nejdřív vybuduj kamenné ohniště';
  if(left<BREW_FUEL)return `Přilož dřevo – vaření spotřebuje ${BREW_FUEL} kroků paliva`;
 }
 if(FIRE_COSTS[action].some(({item,amount})=>bagCount(s,item)<amount))return 'Chybí suroviny';
 if(action==='brew'){
  const copy={bag:{...s.bag}};for(const {item,amount} of FIRE_COSTS.brew)changeBag(copy,item,-amount);
  if(!fitsInBag(copy,[{item:TONIC,amount:1}]))return 'V batohu není místo';
 }
 if(action==='cook'||action==='cook_mushrooms'){
  const copy={bag:{...s.bag}};changeBag(copy,action==='cook'?'raw_meat':'cave_mushroom',-1);
  if(!fitsInBag(copy,[{item:action==='cook'?'cooked_meat':'cooked_mushrooms',amount:1}]))return 'V batohu není místo';
 }
 return null;
}
export function performFireAction(s:GameState,action:FireAction,roll?:RollFn):GameState{
 if(fireActionBlocker(s,action))return s;
 if(action==='rest')return restAtCamp(s,roll);
 if(action==='short_rest')return restBrieflyAtHearth(s,roll);
 const current=fireInReach(s),next=cloneState(s),clock=s.world.forageClock??0;
 const source=action==='build'||action==='refuel'&&current&&fireRemaining(s,current)===0?ignitionSource(s):undefined;
 for(const {item,amount} of FIRE_COSTS[action])changeBag(next,item,-amount);
 if(source==='ember')changeBag(next,'ember_coal',-1);
 let f:CaveFire;
 if(action==='build'){
  f={...frontFirePosition(s),stage:'fire',burnUntil:clock+FIRE_RULES.fire.initial};
  appendLog(next,'narrative','Rozdělali jste oheň. Plameny osvětlují okolí.');
 }else{
  f={...current!};const left=fireRemaining(s,f);
  if(action==='upgrade'){f.stage='hearth';appendLog(next,'narrative','Obložili jste oheň kameny. Ohniště je připravené k vaření.');}
  else if(action==='boil'){
   const w=skinOf(next);next.water={...w,raw:0,boiled:w.boiled+w.raw};f.burnUntil-=BOIL_FUEL;
   appendLog(next,'narrative','Převařili jste vodu v kotlíku. Teď se dá pít bez obav.');
  }
  else if(action==='brew'){
   // The decoction is boiled anyway, so untreated water goes in first and the blessed is spared
   const w=skinOf(next),kind=w.raw?'raw':w.boiled?'boiled':'holy';next.water={...w,[kind]:w[kind]-1};
   changeBag(next,TONIC,1);f.burnUntil-=BREW_FUEL;
   appendLog(next,'narrative','Kořeny a houby táhly v kotlíku, až voda ztmavla do ruda. Máte tonikum síly.');
  }
  else if(action==='camp'){f.stage='camp';appendLog(next,'narrative','Zřídili jste u ohniště tábořiště s loži a zásobami.');}
  else if(action==='refuel'){
   f.burnUntil=clock+Math.min(FIRE_RULES[f.stage].capacity,left+FIRE_RULES[f.stage].refuel);
   appendLog(next,'narrative',left?'Přiložili jste klacek do ohně.':'Znovu jste rozdělali oheň.');
  }else if(action==='cook_mushrooms'){
   changeBag(next,'cooked_mushrooms',1);f.burnUntil-=MUSHROOM_COOK_FUEL;
   appendLog(next,'narrative','Opekli jste jeskynní houby. V batohu je porce připravená k jídlu.');
  }else{
   changeBag(next,'cooked_meat',1);f.burnUntil-=COOK_FUEL;
   appendLog(next,'narrative','Opekli jste porci masa. V batohu je teplé jídlo.');
  }
 }
 (next.world.fires??={})[fireKey(f.x,f.y)]=f;
 return next;
}
