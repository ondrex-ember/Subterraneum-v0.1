/** Ephemeral presentation trace of resolved combat decisions. It is not part
 * of GameState, saves, RNG, rewards or the combat rules. Entries are collected
 * only for the exact state object returned by an action, then garbage collected.
 */
import type { DungeonEnemy, EnemyIntentKind, GameState, PartyMember } from '../types';
export interface EnemyAttackSoundEvent {
  enemy:Pick<DungeonEnemy,'id'|'sprite'|'floor'|'x'|'y'>;
  intent:EnemyIntentKind;
  target:PartyMember['id'];
  hit:boolean;
  guarded:boolean;
  opportunity:boolean;
}
interface CombatSoundTrace {
  enemyAttack?:EnemyAttackSoundEvent;
  spiderSupport?:EnemyAttackSoundEvent[];
  /** A non-fumble attack failed the enemy's AC check. */
  enemyDefended?:boolean;
}
const traces=new WeakMap<GameState,CombatSoundTrace>();
function getTrace(state:GameState):CombatSoundTrace {
  let trace=traces.get(state);
  if(!trace){trace={};traces.set(state,trace);}
  return trace;
}
export function recordEnemyAttackSound(state:GameState,event:EnemyAttackSoundEvent):void {
  getTrace(state).enemyAttack=event;
}
export function recordEnemyDefenseSound(state:GameState):void {
  getTrace(state).enemyDefended=true;
}
export function combatSoundTrace(state:GameState):Readonly<CombatSoundTrace> {
  return traces.get(state)??{};
}

export function recordSpiderSupport(state:GameState,event:EnemyAttackSoundEvent):void{ (getTrace(state).spiderSupport??=[]).push(event); }
