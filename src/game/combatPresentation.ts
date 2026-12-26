import type {GameState,CombatEventFX} from './types';
import {combatSoundTrace} from './audio/combatTrace';
import type {CombatActionId} from './engine';
export type ImpactKind='blood'|'spirit'|'block'|'glance'|'dust'|'smoke'|'hurt'|'curse';
export interface ImpactVisual{kind:ImpactKind;target:'enemy'|'player'|'havel';enemyId:string;life:number;id:number;strong:boolean}
export interface DiceVisual{value:number;detail:string;mode:'advantage'|'disadvantage'|'normal';life:number;id:number}
export interface CombatVisualMoment {delay:number;fx?:CombatEventFX;impact?:ImpactVisual;dice?:DiceVisual;hitStop?:number}
export function readRollBadge(text:string|undefined,id:number):DiceVisual|undefined{
 if(!text)return;
 const m=text.match(/d20:\s*(\d{1,2})\s*([+-])\s*(\d+)\s*=\s*(-?\d+)\s*vs\s*(AC|DC)\s*(\d+)/i);
 if(!m||Number(m[1])<1||Number(m[1])>20)return;
 const mode=/nevýh/i.test(text)?'disadvantage':/výh/i.test(text)?'advantage':'normal';
 return {value:Number(m[1]),detail:`d20: ${m[1]} ${m[2]} ${m[3]} = ${m[4]} · ${m[5].toUpperCase()} ${m[6]}`,mode,life:1.04,id};
}
/** A view of already resolved events, not a second dice roller. No fake damage,
 * roll badges or extra hits on a failed action. A guarded miss has no FX in
 * the legacy engine; its actual trace supplies the shield contact. */
export function combatVisualMoments(before:GameState,after:GameState,action?:CombatActionId):CombatVisualMoment[]{
 if(before===after||before.seed!==after.seed||before.floor!==after.floor||after.nextLogId<=before.nextLogId)return [];
 const trace=combatSoundTrace(after),attack=trace.enemyAttack;
 const foe=before.enemies.find(e=>e.id===before.activeEnemyId)??after.enemies.find(e=>e.id===after.activeEnemyId||e.id===attack?.enemy.id);
 const id=foe?.id??'';
 const old=new Set(before.recentFx.map(f=>f.id)),newFx=after.recentFx.filter(f=>!old.has(f.id));
 const logs=after.logs.filter(l=>l.id>=before.nextLogId);
 const moments:CombatVisualMoment[]=[];
 const isIncoming=(f:CombatEventFX)=>f.target!=='enemy'&&(f.tone==='hit'||f.tone==='fear');
 const contact=attack?.opportunity ? .285 : !before.activeEnemyId ? .615 : action==='player_tactic'&&foe?.dnd.archetype==='humanoid' ? 1.295 : .635;
 for(const f of newFx){
  const incoming=isIncoming(f);
  const moment:CombatVisualMoment={delay:incoming?contact:(f.target==='enemy'?.18:0),fx:f,dice:readRollBadge(logs.find(l=>l.id===f.id)?.rollBadge,f.id)};
  const strong=f.tone==='crit'||f.tone==='combo';
  let kind:ImpactKind|undefined;
  if(incoming)kind=attack?.intent==='curse'?'curse':attack?.guarded?'glance':'hurt';
  else if(f.target==='enemy'){
   if(action==='player_smoke')kind='smoke';
   else if(f.hitFlash)kind=foe?.sprite==='fire_guardian'?'glance':foe?.dnd.archetype==='undead'?'spirit':'blood';
   else if(action==='scribe_trip'&&f.tone==='combo')kind='dust';
   else if(trace.enemyDefended&&f.tone==='miss'&&action==='havel_strike'&&foe?.dnd.archetype==='humanoid')kind='block';
   else if(action==='scribe_trip'&&f.tone==='miss')kind='dust';
  }
  if(kind)moment.impact={kind,target:incoming?f.target:'enemy',enemyId:id,life:1,id:f.id,strong};
  if(strong&&kind&&kind!=='smoke')moment.hitStop=.075;
  moments.push(moment);
 }
 if(attack&&!attack.hit){
  const log=[...logs].reverse().find(l=>l.rollBadge?.includes('vs AC')&&l.text.includes(attack.enemy.id===id?foe?.name??'':'')&&l.text.includes('vykryl'));
  const n=log?.id??after.nextLogId-1;
  moments.push({delay:contact,dice:readRollBadge(log?.rollBadge,n),impact:attack.guarded?{kind:'block',target:attack.target,enemyId:attack.enemy.id,id:n,life:1,strong:false}:undefined});
 }
 // Some successful social/sacred actions have only a DC badge, no FX.
 const used=new Set(moments.flatMap(m=>m.dice?[m.dice.id]:[]));
 const extras=logs.filter(l=>!used.has(l.id)&&!l.rollBadge?.startsWith('Morálka')).map(l=>readRollBadge(l.rollBadge,l.id)).filter((x):x is DiceVisual=>!!x);
 if(!moments.some(m=>m.dice)&&extras.length)moments.push({delay:.12,dice:extras[0]});
 return moments.sort((a,b)=>a.delay-b.delay);
}
