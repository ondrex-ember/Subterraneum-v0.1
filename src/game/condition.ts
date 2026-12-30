/** How the party is doing, in one place: body, mind, what acts on them now and what they are ill with.
 * The Journal and the bag only show this list, so whatever the game learns next is added here.
 * Ailments follow Valetudo in Scriptorium (HealthConditionsDB): the same ids, and a cause, an advice and a cure. */
import {effectiveLight} from './caveFire';
import {getCalmModifiers} from './dndRules';
import {fatigueLabel,fatiguePenalty,hungerLabel,survivalStatus,thirstLabel,THIRST_STAGES} from './survival';
import {SKIN_SIPS,sips} from './water';
import type {GameState} from './types';

export type Severity='good'|'warn'|'bad'|'critical';
export interface Gauge{id:'hunger'|'thirst'|'fatigue'|'calm';label:string;value:number;tier:string;
 /** What it does now, or how to make it better. */
 hint:string;severity:Severity;
 /** Where it can be helped: a page of the Journal. */
 page:'bag'|'fire'|'sheet';}
export interface Ailment{id:string;name:string;cause:string;advice:string;cure:string;}
export interface PartyCondition{body:Gauge[];mind:Gauge;effects:string[];ailments:Ailment[];}

const need=(v:number,[warn,bad,critical]:readonly [number,number,number]):Severity=>v>=critical?'critical':v>=bad?'bad':v>=warn?'warn':'good';
const WEAR='každých 24 náročných akcí může ubrat 1 HP, nejvýš do poloviny';

export function conditionOf(s:GameState):PartyCondition{
 const {hunger,fatigue,thirst=0}=survivalStatus(s),tired=fatiguePenalty(s),calm=getCalmModifiers(s.calm),skin=sips(s);
 const calmTier=calm.label.replace(/\s*\(.*\)$/,'')||'Vyrovnaná mysl',calmDoes=/\((.*)\)/.exec(calm.label)?.[1];
 return {
  body:[
   {id:'hunger',label:'Hlad',value:hunger,tier:hungerLabel(hunger),severity:need(hunger,[40,70,100]),page:'bag',
    hint:hunger>=100?WEAR:hunger>=70?'zrychluje únavu':'sníží ho jídlo z batohu'},
   {id:'thirst',label:'Žízeň',value:thirst,tier:thirstLabel(thirst),severity:need(thirst,[THIRST_STAGES.thirsty,THIRST_STAGES.great,THIRST_STAGES.parched]),page:'bag',
    hint:thirst>=THIRST_STAGES.parched?WEAR:thirst>=THIRST_STAGES.torment?'brzy začne ubírat životy':thirst>=THIRST_STAGES.great?'zrychluje únavu':skin?`v měchu ${skin}/${SKIN_SIPS} doušků`:'měch je prázdný'},
   {id:'fatigue',label:'Únava',value:fatigue,tier:fatigueLabel(fatigue),severity:need(fatigue,[25,55,85]),page:'fire',
    hint:tired?`−${-tired} k fyzickým hodům`:'sníží ji odpočinek u ohně'},
  ],
  mind:{id:'calm',label:'Klid',value:s.calm,tier:calmTier,severity:s.calm>=36?'good':s.calm>=1?'bad':'critical',page:'sheet',
   hint:calmDoes??'ubírá ho tma, bázeň a syrová voda'},
  effects:[
   s.floor>0&&effectiveLight(s)<=0&&'Tma: nevýhoda k útoku',
   s.lux&&`Lux: světlo ještě ${s.lux} kroků`,
   s.visionCloudedTurns>0&&'Zakalený zrak',
   s.party.player.guarding&&`${s.party.player.name} se kryje (+3 AC)`,
   s.party.havel.guarding&&`${s.party.havel.name} se kryje (+3 AC)`,
   s.deathSaves&&`${s.party.havel.name} leží na zemi a hází záchrany proti smrti`,
   s.injuryDays>0&&`${s.party.havel.name}: ${s.injuryDays} dní v Infirmariu`,
  ].filter(Boolean) as string[],
  // Nothing in the deep makes one ill yet
  ailments:[],
 };
}
