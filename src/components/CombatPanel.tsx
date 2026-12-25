import React from 'react';
import { ArrowDownLeft, AlertTriangle } from 'lucide-react';
import { CombatActionId, getEnemyCurrentIntent } from '../game/engine';
import { DungeonEnemy, GameState } from '../game/types';
import { ItemIcon, ItemIconName } from './ItemIcon';

interface CombatPanelProps {
  state: GameState;
  enemy: DungeonEnemy;
  onAction: (action: CombatActionId) => void;
}

function Action({name,hotkey,icon,disabled=false,combo=false,onClick}:{name:string;hotkey:string;icon?:ItemIconName;disabled?:boolean;combo?:boolean;onClick:()=>void}) {
  return <button type="button" className="ap05-action" data-combo={combo?'true':undefined} data-retreat={!icon?'true':undefined} disabled={disabled} onClick={onClick}>
    {icon?<ItemIcon name={icon}/>:<ArrowDownLeft size={17} strokeWidth={1.7}/>}
    <span>{name}</span><kbd>{hotkey}</kbd>
  </button>;
}

export const CombatPanel: React.FC<CombatPanelProps> = ({ state, enemy, onAction }) => {
  const intent = getEnemyCurrentIntent(enemy);
  const isUnbalanced = enemy.conditions.includes('unbalanced');
  const isBlinded = enemy.conditions.includes('blinded');
  const isBleeding = enemy.conditions.includes('bleeding');
  const comboReady = isUnbalanced || isBlinded;
  const havelDone = state.actedThisRound.havel;
  const playerDone = state.actedThisRound.player;
  const hp=Math.max(0,Math.min(100,enemy.hp/enemy.maxHp*100));
  return (
    <div className="ap03-combat ap05-combat" data-testid="combat-panel">
      <div className="ap05-combat-header">
        <div className="ap05-enemy">
          <div className="ap05-enemy-title"><strong>{enemy.name}</strong><span>AC {enemy.ac}</span></div>
          <div className="ap05-enemy-hp"><div className="ap05-enemy-track" role="progressbar" aria-label="Zdraví nepřítele" aria-valuenow={enemy.hp} aria-valuemax={enemy.maxHp} aria-valuemin={0}><i style={{width:hp+'%'}}/></div><span>HP {enemy.hp}/{enemy.maxHp}</span></div>
          {(isUnbalanced||isBlinded||isBleeding)&&<div className="ap05-conditions">
            {isUnbalanced&&<span>Rozhozen</span>}{isBlinded&&<span>Oslepen</span>}{isBleeding&&<span data-bleed="true">Krvácí −3/kolo</span>}
          </div>}
        </div>
        <div className="ap05-intent" data-intent={intent.kind} title={intent.detail}><AlertTriangle size={17} strokeWidth={1.5}/><div><span>Záměr</span><strong>{intent.label} <small>({intent.damageRange[0]}–{intent.damageRange[1]} HP)</small></strong></div></div>
      </div>
      <div className="ap05-action-grid">
        <div className="ap05-group" role="group" aria-label="Akce Havla">
          <div className="ap05-group-title">Havel {havelDone&&<small>· odehráno</small>}</div>
          <div className="ap05-action-row">
            <Action name="Okovaný cep · Rozhodit" icon="flail" hotkey="1" disabled={havelDone} onClick={()=>onAction('havel_flail')}/>
            <Action name="Štítová hradba" icon="shield" hotkey="2" disabled={havelDone} onClick={()=>onAction('havel_guard')}/>
          </div>
        </div>
        <div className="ap05-group" role="group" aria-label="Akce Písaře">
          <div className="ap05-group-title">Písař {playerDone&&<small>· odehráno</small>}</div>
          <div className="ap05-action-row ap05-player-row">
            <Action name={isBlinded?'Zákeřný zásah (2×)':isUnbalanced?'Průraz zbrojí (+6)':'Výpad dýkou'} icon="dagger" hotkey="3" disabled={playerDone} combo={comboReady} onClick={()=>onAction('player_dagger')}/>
            <Action name={'Dým ('+state.belt.smokePellets+')'} icon="smoke" hotkey="4" disabled={playerDone||state.belt.smokePellets<=0} onClick={()=>onAction('player_smoke')}/>
            <Action name={'Obvaz ('+state.belt.bandages+')'} icon="bandage" hotkey="5" disabled={playerDone||state.belt.bandages<=0} onClick={()=>onAction('player_bandage')}/>
            <Action name="Ustoupit" hotkey="R" onClick={()=>onAction('retreat')}/>
          </div>
        </div>
      </div>
    </div>
  );
};
