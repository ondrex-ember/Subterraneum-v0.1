/** What the character card says about Calm and light, and the armour that Calm leaves.
 * Display only. calmHelp.test.ts plays every number here against the engine. */
import {CAMP_REST_CALM} from './caveFire';
import {CELLA_WARMTH,COLD_REST_CALM,getCalmModifiers} from './dndRules';
import type {GameState,PartyMember} from './types';

export const CALM_DARK_STEP=6,CALM_NEW_TORCH=10,CALM_OUTDOOR_STEP=2,CALM_BANDAGE=6,CALM_SHRINE=30,CALM_COLD_HEARTH=COLD_REST_CALM;
/** From here on Calm costs nothing. */
export const CALM_STEADY=36;

const signed=(n:number)=>n>=0?`+${n}`:`−${-n}`;

/** The armour the foes really roll against: the same sum as in combat. */
export function effectiveAc(s:GameState,m:PartyMember):number{
  return m.ac+(m.guarding?3:0)+getCalmModifiers(s.calm).acPenalty;
}
/** "14 − 2 Panika", or nothing when the plain number holds. */
export function acNote(s:GameState,m:PartyMember):string{
  const penalty=getCalmModifiers(s.calm).acPenalty;
  const parts=[m.guarding?'+ 3 štít':'',penalty?`− ${-penalty} Panika`:''].filter(Boolean);
  return parts.length?[m.ac,...parts].join(' '):'';
}
export function calmName(calm:number):string{
  return getCalmModifiers(calm).label.replace(/\s*\(.*\)$/,'')||'Vyrovnaná mysl';
}
/** What the present Calm does to the whole party, in words. */
export function calmNow(calm:number):string{
  const c=getCalmModifiers(calm);
  const parts=[
    c.acPenalty?`AC ${signed(c.acPenalty)}`:'',
    c.attackBonus?`útok ${signed(c.attackBonus)}`:'',
    c.saveBonus?`záchranné hody ${signed(c.saveBonus)}`:'',
    c.disadvantage?'nevýhoda (dva hody, platí horší)':'',
  ].filter(Boolean);
  const now=parts.length?`Teď pro celou družinu: ${parts.join(' · ')}.`:'Teď bez postihu.';
  return calm<CALM_STEADY?`${now} Bez postihu je od ${CALM_STEADY} %.`:now;
}
export const CALM_HELP:readonly {id:string;title:string;text:string}[]=[
  {id:'drop',title:'Co ho bere',text:`Tma v podzemí: −${CALM_DARK_STEP} za každý krok i vyčkávání. Dále hrůza v boji, syrová voda, nezdary a kouzla.`},
  {id:'light',title:'Světlo',text:'Hořící louč pokles ze tmy zastaví, sama ale Klid nevrací.'},
  {id:'fresh',title:`Nová louč: +${CALM_NEW_TORCH}`,text:'Louč zapálená z batohu (Použít) dá jednou bonus, protože nový plamen zahání stíny. Zbytek té staré tím zahodíš.'},
  {id:'relight',title:'Znovu rozžehnutá: +0',text:'Zhasnutá a znovu zapálená louč nedá nic. Je to tentýž plamen, jinak by šel Klid doplňovat pouhým zhasínáním. Klávesa T zapálí nejdřív tu zhasnutou.'},
  {id:'back',title:'Kde ho doplnit',text:`Obvaz mimo boj +${CALM_BANDAGE} (i bez zranění) · pod širým nebem +${CALM_OUTDOOR_STEP} za krok · krb ve Foculu na 100 % (vyhaslý +${CALM_COLD_HEARTH}) · lůžko v Celle +${CALM_COLD_HEARTH} a ze zbytku do 100 % dají kamna ${CELLA_WARMTH.stove*100} % a krb ${CELLA_WARMTH.hearth*100} % · Boží muka +${CALM_SHRINE} za louč a chléb · tábořiště v jeskyni +${CAMP_REST_CALM}.`},
];
