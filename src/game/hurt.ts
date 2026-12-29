/** What a loss of health looks and sounds like. Reads states and marks chronicle lines; changes no rules. */
import type {MemberId} from './itemCatalog';
import {WEAR_LOG} from './survival';
import type {GameState,PartyMember} from './types';

export const WOUNDED_BELOW=.5,CRITICAL_BELOW=.25;
export type HurtLevel='ok'|'wounded'|'critical';
export function hurtLevel(m:Pick<PartyMember,'hp'|'maxHp'>):HurtLevel{
 const r=m.hp/Math.max(1,m.maxHp);
 return r<CRITICAL_BELOW?'critical':r<WOUNDED_BELOW?'wounded':'ok';
}

export interface Hurt{member:MemberId;amount:number;hp:number;maxHp:number}
/** Health lost between two states of one run. A loaded or a new run is not a blow. */
export function partyHurts(before:GameState,after:GameState):Hurt[]{
 if(before===after||before.seed!==after.seed||before.expeditionId!==after.expeditionId||after.nextLogId<before.nextLogId)return [];
 return (['player','havel'] as const).flatMap(member=>{
  const amount=before.party[member].hp-after.party[member].hp,{hp,maxHp}=after.party[member];
  return amount>0?[{member,amount,hp,maxHp}]:[];
 });
}

export interface Wear{title:string;advice:string}
/** Health worn away by hunger or thirst is not a blow: the screen names the cause and says what helps.
 * Nothing is returned when something else struck in the same move. */
export function wearCause(before:GameState,after:GameState):Wear|undefined{
 const fresh=after.logs.filter(l=>l.id>=before.nextLogId).map(l=>l.text);
 const thirst=fresh.includes(WEAR_LOG.thirst),hunger=fresh.includes(WEAR_LOG.hunger),points=Number(thirst)+Number(hunger);
 if(!points||partyHurts(before,after).some(h=>h.amount>points))return;
 return thirst&&hunger?{title:'Hlad a žízeň',advice:'napijte se a najezte'}:thirst?{title:'Žízeň',advice:'napijte se'}:{title:'Hlad',advice:'najezte se'};
}

/** Lights up the new chronicle line that tells of the loss: the one naming HP, else the newest warning. */
export function markHurtLogs(before:GameState,after:GameState):void{
 const lost=partyHurts(before,after).reduce((n,h)=>n+h.amount,0);
 if(!lost)return;
 const fresh=after.logs.filter(l=>l.id>=before.nextLogId);
 const told=fresh.filter(l=>/\bHP\b/.test(l.text)&&l.kind!=='loot');
 const lines=told.length?told:[fresh.find(l=>l.kind==='warning')??fresh[0]].filter(Boolean);
 // one blow may be told in several lines, the number belongs to one of them
 lines.forEach((line,i)=>{line.hurt=i===0?lost:0;});
}

/** Two dull thumps and a rest, made on the spot: one bar of a heart that is running out. */
export function heartbeatSamples(rate:number):Float32Array{
 const out=new Float32Array(Math.round(rate*1.05));
 for(const [at,hz,gain] of [[0,62,.9],[.24,52,.65]] as const){
  const start=Math.round(at*rate),length=Math.round(.17*rate);
  for(let i=0;i<length&&start+i<out.length;i++){
   const t=i/rate,attack=Math.min(1,t/.012),decay=Math.exp(-t*26);
   out[start+i]+=Math.sin(2*Math.PI*hz*t*(1-t*.9))*attack*decay*gain;
  }
 }
 return out;
}
