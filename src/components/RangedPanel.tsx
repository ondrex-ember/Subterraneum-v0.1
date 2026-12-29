import {canPrepareSling,isSlingReady,rangedOpponent,slingBlocker,slingTarget} from '../game/slingSystem';
import {bagCount} from '../game/inventory';
import type {GameState} from '../game/types';
import {ItemIcon} from './ItemIcon';

/** Ranged exchange is still an exploration turn, never a remote melee round. */
export function RangedPanel({state,onShoot,onWait,onReady,loading,slingKey}:{state:GameState;onShoot:()=>void;onWait:()=>void;onReady:(ready:boolean)=>void;loading?:boolean;slingKey?:boolean}){
 if(state.mode!=='playing'||state.activeEnemyId||state.activeContainerId||state.activeInscription)return null;
 const ready=isSlingReady(state),engaged=rangedOpponent(state),aim=canPrepareSling(state)?slingTarget(state):undefined;
 if(!engaged&&!ready)return null;
 const target=aim??engaged,blocker=slingBlocker(state);
 return <section className="subterra-ranged-panel" aria-label="Střelba na dálku" data-testid="ranged-panel">
  <div className="subterra-ranged-heading">
   <strong><ItemIcon name="sling"/> {engaged?'Střet na dálku':'Prak připraven'}</strong>
   <span>{bagCount(state,'cave_stone')} kamenů</span>
   {ready&&<button aria-label="Schovat prak" onClick={()=>onReady(false)}>Schovat</button>}
  </div>
  {target&&<div className="subterra-ranged-target"><b>{target.enemy.name}</b> · {target.distance} pole · HP {target.enemy.hp}/{target.enemy.maxHp}</div>}
  {blocker&&<div className="subterra-ranged-hint" role="status">{blocker}</div>}
  <div className="subterra-ranged-actions">
   <button data-testid="ranged-fire" disabled={!!blocker||loading} onClick={onShoot}>{loading?'Nabíjí…':<>Střelit {slingKey&&<small>[R]</small>}</>}</button>
   {engaged&&<button data-testid="ranged-wait" onClick={onWait}>Vyčkat <small>[V]</small></button>}
  </div>
 </section>;
}
