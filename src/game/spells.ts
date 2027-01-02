import {appendLog,checkMoraleAfterPlayerAttack,cloneState,grantEnemyResolutionRewards,pushFx,setEnemyCondition,type RollFn} from './engine';
import {effectiveLight,LUX_LIGHT} from './caveFire';
import {computeDamageAgainstEnemy} from './dndRules';
import type {DungeonEnemy,GameState} from './types';
import {pondDepth} from './precinctData';
import {onIce,swimming} from './swim';
import {sips,skinOf} from './water';
import {getTile} from './world/worldStore';
import {cellaHas} from './cellaFeatures';
import {MONASTERY_FLOOR} from './monasteryData';

/** Rudimenta, the first degree: formulae from the breviary, known from the start and paid for with Calm. */
export const SPELL_DEGREE='Rudimenta';
export type SpellId='lux'|'aqua'|'glacies'|'musca'|'aranea'|'vespertilio'|'monedula';
export const SPELL_IDS:readonly SpellId[]=['lux','aqua','glacies','musca','aranea','vespertilio','monedula'];
/** The formulas to be offered: the list of the Cella holds back those not there to be found. */
export const knownSpells=(s:Pick<GameState,'floors'>):readonly SpellId[]=>
 SPELL_IDS.filter(id=>(id==='lux'||id==='aqua'||id==='glacies')||cellaHas(s.floors[MONASTERY_FLOOR],id));
/** Those that take the mind into another body, as far as they are to be offered: a touch screen has a button for each. */
export const knownForms=(s:Pick<GameState,'floors'>):readonly SpellId[]=>knownSpells(s).filter(id=>id!=='lux'&&id!=='aqua'&&id!=='glacies');
export interface Spell {latin:string;key:'u'|'k'|'n'|'y'|'Y'|'V'|'B';cost:number;hint:string;fight:string}
export const SPELLS:Readonly<Record<SpellId,Spell>>={
 lux:{latin:'Lux',key:'u',cost:8,hint:'Světlo bez louče na 40 kroků',fight:'Rozsvítí i uprostřed boje'},
 aqua:{latin:'Aqua benedicta',key:'k',cost:6,hint:'Posvětí jeden doušek z měchu',fight:'Skropí nemrtvého svěcenou vodou'},
 musca:{latin:'Musca',key:'y',cost:12,hint:'Převtělení do nevšímavé mouchy v dosahu 3 polí',fight:'Pouze mimo boj a tváří k mouše'},
 aranea:{latin:'Aranea',key:'Y',cost:12,hint:'Převtělení do nevšímavého pavoučka v dosahu 3 polí',fight:'Pouze mimo boj a tváří k pavoučkovi'},
 vespertilio:{latin:'Vespertilio',key:'V',cost:12,hint:'Převtělení do přátelského netopýra do 3 polí',fight:'Pouze mimo boj'},
 monedula:{latin:'Monedula',key:'B',cost:12,hint:'Převtělení do přátelské kavky do 3 polí',fight:'Pouze mimo boj'},
 glacies:{latin:'Glacies',key:'n',cost:6,hint:'Zmrazí vodu před tebou na 30 kroků',fight:'Led pod nohama vezme soku rovnováhu'},
};
/** A capital key means Shift: Y is Musca, Shift+Y is Aranea. */
export const spellByKey=(key:string):SpellId|undefined=>SPELL_IDS.find(id=>SPELLS[id].key===key)??SPELL_IDS.find(id=>SPELLS[id].key===key.toLowerCase());
export const spellKeyLabel=(id:SpellId):string=>['Y','V','B'].includes(SPELLS[id].key)?'⇧'+SPELLS[id].key:SPELLS[id].key.toUpperCase();
export const LUX_STEPS=40;
export const ICE_STEPS=30;
export const ICE_CELLS=6;
/** How far a formula carries when the fight runs in real time, in squares. */
export const SPELL_RANGE:Readonly<Record<SpellId,number>>={lux:0,aqua:3,glacies:4,musca:3,aranea:3,vespertilio:3,monedula:3};

export const isIced=(s:Pick<GameState,'ice'>,floor:number,x:number,y:number):boolean=>s.ice?.floor===floor&&s.ice.cells.includes(x+','+y);

const VEC=[[0,-1],[1,0],[0,1],[-1,0]] as const;
/** Standing water: a flooded floor in the caves, or a fish pond with water still in it. */
export const isWater=(s:GameState,x:number,y:number):boolean=>getTile(s,x,y)?.kind==='water'||pondDepth(s,x,y)>.15;
/** The water that Glacies would take hold of: the pool in front (or underfoot), a few squares of it. */
export function waterAhead(s:GameState):string[]{
 // water that already carries ice needs no formula
 const wet=(x:number,y:number)=>isWater(s,x,y)&&!onIce(s,x,y);
 const [dx,dy]=VEC[s.dir];
 const start=wet(s.x+dx,s.y+dy)?[s.x+dx,s.y+dy]:wet(s.x,s.y)?[s.x,s.y]:null;
 if(!start)return [];
 const found=[start[0]+','+start[1]],queue=[start];
 while(queue.length&&found.length<ICE_CELLS){
  const [x,y]=queue.shift()!;
  for(const [vx,vy] of VEC){
   const key=(x+vx)+','+(y+vy);
   if(found.length<ICE_CELLS&&!found.includes(key)&&wet(x+vx,y+vy)){found.push(key);queue.push([x+vx,y+vy]);}
  }
 }
 return found;
}

/** Why the formula cannot be spoken now. With a foe it is a cast in a fight, without one a cast in peace. */
export function spellBlocker(s:GameState,id:SpellId,foe?:DungeonEnemy|null):string|null{
 if(s.mode!=='playing'||s.activeContainerId||s.activeInscription)return 'Teď nelze';
 if(id==='musca'||id==='aranea'||id==='vespertilio'||id==='monedula')return `Pouze z 3D pohledu v reálném čase (${spellKeyLabel(id)})`;
 const free=id==='aqua'&&!!foe&&skinOf(s).holy>0;
 if(id==='lux'){
  // The formula may be spoken anywhere: under the sky it is as dark at night as in the cellar.
  if((s.lux??0)>5)return 'Světlo ještě svítí';
  // Only underground, where a full torch already shows all there is to see, is it a waste of Calm.
  if(!s.lux&&s.floor>0&&effectiveLight(s)>=LUX_LIGHT)return 'Světla je dost';
 }else if(id==='aqua'){
  if(foe){
   if(foe.dnd.archetype!=='undead')return 'Na živé je to jen voda';
   if(!sips(s))return 'Měch je prázdný';
  }else{
   if(!sips(s))return 'Měch je prázdný';
   if(!skinOf(s).raw&&!skinOf(s).boiled)return 'Všechna voda už je svěcená';
  }
 }else if(foe){
  if(foe.conditions.includes('unbalanced')&&!isWater(s,foe.x,foe.y))return 'Nepřítel už vrávorá';
 }else if(swimming(s))return 'Zamrzl bys ve vodě i sám';
 else if(!waterAhead(s).length)return 'Před tebou není voda';
 if(!free&&s.calm<SPELLS[id].cost)return 'Na formuli nemáš dost klidu';
 return null;
}

function pay(s:GameState,id:SpellId):void{s.calm=Math.max(0,s.calm-SPELLS[id].cost);}
function light(s:GameState):void{
 pay(s,'lux');s.lux=LUX_STEPS;
 appendLog(s,'narrative',`„Lux.“ Kolem družiny se rozlilo tiché nazelenalé světlo, jako když kočka otevře oči (${LUX_STEPS} kroků, −${SPELLS.lux.cost} Klid).`);
}

/** A formula spoken in peace. */
export function castSpell(state:GameState,id:SpellId):GameState{
 if(state.activeEnemyId||spellBlocker(state,id))return state;
 const next=cloneState(state);
 if(id==='lux')light(next);
 else if(id==='aqua'){
  pay(next,'aqua');
  const w=skinOf(next),from=w.raw?'raw':'boiled';
  next.water={...w,[from]:w[from]-1,holy:w.holy+1};
  appendLog(next,'narrative',`„Aqua benedicta.“ Jeden doušek v měchu je teď svěcený (−${SPELLS.aqua.cost} Klid).`);
 }else{
  pay(next,'glacies');
  next.ice={floor:next.floor,cells:waterAhead(next),left:ICE_STEPS};
  appendLog(next,'narrative',`„Glacies.“ Hladina před tebou ztuhla v led. Nešplouchá (−${SPELLS.glacies.cost} Klid).`);
 }
 return next;
}

/** Pressed in peace: either the formula happens, or the chronicle says why it did not. */
export function speak(state:GameState,id:SpellId):GameState{
 if(state.mode!=='playing'||state.activeEnemyId||state.activeContainerId||state.activeInscription)return state;
 const why=spellBlocker(state,id);
 if(!why)return castSpell(state,id);
 const text=`„${SPELLS[id].latin}“ – ${why.toLowerCase()}.`;
 if(state.logs[0]?.text===text)return state;
 const next=cloneState(state);appendLog(next,'narrative',text);
 return next;
}

/** A formula spoken against a foe. Changes the caller's own copy of the state; the caller has checked the blocker.
 * Returns whether it breaks the foe's swing. */
export function spellAtFoe(s:GameState,id:SpellId,foe:DungeonEnemy,roll:RollFn):{interrupted:boolean}{
 if(id==='musca'||id==='aranea'||id==='vespertilio'||id==='monedula')return {interrupted:false};
 if(id==='lux'){light(s);return {interrupted:false};}
 if(id==='aqua'){
  const w=skinOf(s),from=w.holy?'holy':w.raw?'raw':'boiled';
  if(from!=='holy')pay(s,'aqua');
  s.water={...w,[from]:w[from]-1};
  const dmg=computeDamageAgainstEnemy(roll(6)+roll(6),foe,'sacred').damage;
  foe.hp=Math.max(0,foe.hp-dmg);
  pushFx(s,{id:s.nextLogId,target:'enemy',text:`-${dmg} · Svěcená voda`,tone:'combo',shake:7,hitFlash:true});
  appendLog(s,'combo',`„Aqua benedicta!“ Svěcená voda zasyčela na ${foe.name} jako na rozpáleném kameni (-${dmg} HP${from==='holy'?'':`, −${SPELLS.aqua.cost} Klid`}).`);
  checkMoraleAfterPlayerAttack(s,foe,dmg,roll);
  return {interrupted:true};
 }
 pay(s,'glacies');
 setEnemyCondition(foe,'unbalanced',2);
 const wet=isWater(s,foe.x,foe.y);
 if(wet){
  const dmg=roll(6)+1;foe.hp=Math.max(0,foe.hp-dmg);
  pushFx(s,{id:s.nextLogId,target:'enemy',text:`-${dmg} · Sevřel ho led`,tone:'combo',shake:6,hitFlash:true});
  appendLog(s,'combo',`„Glacies!“ Voda kolem nohou ztuhla a sevřela ${foe.name} (-${dmg} HP). Vrávorá, Havel má otevřeno.`);
  checkMoraleAfterPlayerAttack(s,foe,dmg,roll);
 }else{
  pushFx(s,{id:s.nextLogId,target:'enemy',text:'Náledí!',tone:'combo',shake:4,hitFlash:false});
  appendLog(s,'combo',`„Glacies!“ Pod ${foe.name} se zaleskl led. Vrávorá, Havel má otevřeno.`);
 }
 return {interrupted:true};
}

/** A formula in a real-time fight can kill on its own, outside any turn. */
export function settleSpellKill(s:GameState,foe:DungeonEnemy):void{
 if(foe.hp<=0&&!foe.defeated)grantEnemyResolutionRewards(s,foe,'killed');
}
