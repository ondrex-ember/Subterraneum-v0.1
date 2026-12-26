import type {GameState,CaveFire} from './types';
import type {ItemId} from './itemCatalog';
import {appendLog,cloneState,restAtCamp,type RollFn} from './engine';
import {bagCount,changeBag,fitsInBag} from './inventory';
import {ignitionSource} from './torchSystem';
import {FIRE_RULES,caveFireEnabled,fireInReach,fireRemaining,fireKey,firePlacementBlocker,frontFirePosition,campRestBlocker} from './caveFire';
export type FireAction='build'|'refuel'|'upgrade'|'cook'|'camp'|'rest';
export const FIRE_COSTS:Record<FireAction,readonly {item:ItemId;amount:number}[]>={
 build:[{item:'wooden_stick',amount:2},{item:'dry_moss',amount:1}],
 refuel:[{item:'wooden_stick',amount:1}],
 upgrade:[{item:'cave_stone',amount:4}],
 cook:[{item:'raw_meat',amount:1}],
 camp:[{item:'wooden_stick',amount:2},{item:'dry_moss',amount:1},{item:'animal_hide',amount:1}],
 rest:[],
};
export const COOK_FUEL=5;
export function fireActionBlocker(s:GameState,action:FireAction):string|null{
 if(!caveFireEnabled(s)||s.mode!=='playing'||s.activeEnemyId||s.activeContainerId||s.activeInscription)return 'Teď nelze pracovat s ohněm';
 if(action==='rest')return campRestBlocker(s);
 const f=fireInReach(s),left=f?fireRemaining(s,f):0;
 if(action==='build'){const reason=firePlacementBlocker(s);if(reason)return reason;if(!ignitionSource(s))return 'Chybí zdroj ohně';}
 else if(!f)return 'Žádný oheň v dosahu';
 if(action==='refuel'&&f){if(left>=FIRE_RULES[f.stage].capacity)return 'Oheň má dost paliva';if(!left&&!ignitionSource(s))return 'Chybí zdroj ohně';}
 if(action==='upgrade'&&f&&f.stage!=='fire')return 'Ohniště již stojí';
 if(action==='camp'&&f&&f.stage!=='hearth')return 'Tábořiště potřebuje kamenné ohniště';
 if(action==='cook'&&f){if(f.stage==='fire')return 'Nejdřív vybuduj kamenné ohniště';if(left<COOK_FUEL)return 'Přilož dřevo – vaření spotřebuje 5 kroků paliva';}
 if(FIRE_COSTS[action].some(({item,amount})=>bagCount(s,item)<amount))return 'Chybí suroviny';
 if(action==='cook'){
  const copy={bag:{...s.bag}};changeBag(copy,'raw_meat',-1);
  if(!fitsInBag(copy,[{item:'cooked_meat',amount:1}]))return 'V batohu není místo';
 }
 return null;
}
export function performFireAction(s:GameState,action:FireAction,roll?:RollFn):GameState{
 if(fireActionBlocker(s,action))return s;
 if(action==='rest')return restAtCamp(s,roll);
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
  else if(action==='camp'){f.stage='camp';appendLog(next,'narrative','Zřídili jste u ohniště tábořiště s loži a závětřím.');}
  else if(action==='refuel'){
   f.burnUntil=clock+Math.min(FIRE_RULES[f.stage].capacity,left+FIRE_RULES[f.stage].refuel);
   appendLog(next,'narrative',left?'Přiložili jste klacek do ohně.':'Znovu jste rozdělali oheň.');
  }else{
   changeBag(next,'cooked_meat',1);f.burnUntil-=COOK_FUEL;
   appendLog(next,'narrative','Opekli jste porci masa. V batohu je teplé jídlo.');
  }
 }
 (next.world.fires??={})[fireKey(f.x,f.y)]=f;
 return next;
}
