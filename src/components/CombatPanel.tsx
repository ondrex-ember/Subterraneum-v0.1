import React from 'react';
import { ArrowDownLeft, AlertTriangle } from 'lucide-react';
import { CombatActionId, getEnemyCurrentIntent } from '../game/engine';
import { formatIntentDetail, getIntelligenceProfile, getTacticalActionMeta } from '../game/dndRules';
import { DungeonEnemy, GameState } from '../game/types';
import { ItemIcon, ItemIconName } from './ItemIcon';

interface CombatPanelProps {
  state: GameState;
  enemy: DungeonEnemy;
  onAction: (action: CombatActionId) => void;
}

function Action({
  name,
  hotkey,
  icon,
  disabled = false,
  combo = false,
  tactic = false,
  title,
  onClick,
}: {
  name: string;
  hotkey: string;
  icon?: ItemIconName;
  disabled?: boolean;
  combo?: boolean;
  tactic?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="ap05-action"
      data-combo={combo ? 'true' : undefined}
      data-tactic={tactic ? 'true' : undefined}
      data-retreat={!icon ? 'true' : undefined}
      disabled={disabled}
      title={title}
      onClick={onClick}
    >
      {icon ? <ItemIcon name={icon} /> : <ArrowDownLeft size={17} strokeWidth={1.7} />}
      <span>{name}</span>
      <kbd>{hotkey}</kbd>
    </button>
  );
}

export const CombatPanel: React.FC<CombatPanelProps> = ({ state, enemy, onAction }) => {
  const intent = getEnemyCurrentIntent(enemy);
  const intel = getIntelligenceProfile(enemy.dnd.abilities.int);
  const tactic = getTacticalActionMeta(enemy, state);
  const isUnbalanced = enemy.conditions.includes('unbalanced');
  const isBlinded = enemy.conditions.includes('blinded');
  const isBleeding = enemy.conditions.includes('bleeding');
  const isFrightened = enemy.conditions.includes('frightened');
  const isExorcised = enemy.conditions.includes('exorcised');
  const steelResisted = enemy.dnd.resistances.includes('steel') && !isExorcised;
  const fearsFire = enemy.dnd.vulnerabilities.includes('fire');
  const comboReady = isUnbalanced || isBlinded;
  const havelDone = state.actedThisRound.havel;
  const playerDone = state.actedThisRound.player;
  const hp = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
  const ab = enemy.dnd.abilities;
  const dndStatTooltip = `SIL ${ab.sil} · OBR ${ab.obr} · ODO ${ab.odo} · INT ${ab.int} · MOU ${ab.mou} · CHA ${ab.cha}${enemy.dnd.traitLabel ? ' — ' + enemy.dnd.traitLabel : ''}`;
  const hasDamage = intent.damageRange[1] > 0;
  const intentDetail = formatIntentDetail(intent, enemy);
  const hasBadges =
    isUnbalanced ||
    isBlinded ||
    isBleeding ||
    isFrightened ||
    isExorcised ||
    steelResisted ||
    fearsFire ||
    Boolean(enemy.empoweredNextAttack) ||
    enemy.moraleState !== 'steady';

  return (
    <div className="ap03-combat ap05-combat" data-testid="combat-panel">
      <div className="ap05-combat-header">
        <div className="ap05-enemy">
          <div className="ap05-enemy-title" title={dndStatTooltip}>
            <strong>{enemy.name}</strong>
            <span>
              INT {ab.int} · {intel.label} · AC {enemy.ac}
              {state.initiative ? ` · Kolo ${state.initiative.round}` : ''}
            </span>
          </div>
          <div className="ap05-enemy-hp">
            <div
              className="ap05-enemy-track"
              role="progressbar"
              aria-label="Zdraví nepřítele"
              aria-valuenow={enemy.hp}
              aria-valuemax={enemy.maxHp}
              aria-valuemin={0}
            >
              <i style={{ width: hp + '%' }} />
            </div>
            <span>
              HP {enemy.hp}/{enemy.maxHp}
            </span>
          </div>
          {hasBadges && (
            <div className="ap05-conditions">
              {enemy.moraleState === 'surrendering' && (
                <span data-morale="surrender">Nabízí kapitulaci</span>
              )}
              {enemy.moraleState === 'fleeing' && <span data-morale="flee">Chystá útěk</span>}
              {enemy.moraleState === 'shaken' && <span data-morale="shaken">Zviklaný</span>}
              {enemy.empoweredNextAttack && <span data-trait="vuln">Posílen (+3 HP, Výh.)</span>}
              {steelResisted && <span data-trait="resist">Odolnost: Ocel</span>}
              {fearsFire && <span data-trait="vuln">Bojí se ohně</span>}
              {isExorcised && <span data-morale="surrender">Oslaben modlitbou</span>}
              {isUnbalanced && <span>Rozhozen</span>}
              {isBlinded && <span>Oslepen</span>}
              {isFrightened && <span>Vyděšen (Nevýh.)</span>}
              {isBleeding && <span data-bleed="true">Krvácí −3/kolo</span>}
            </div>
          )}
        </div>
        <div className="ap05-intent" data-intent={intent.kind} title={intentDetail}>
          <AlertTriangle size={17} strokeWidth={1.5} />
          <div>
            <span>Záměr</span>
            <strong>
              {intent.label}{' '}
              {hasDamage && (
                <small>
                  ({intent.damageRange[0]}–{intent.damageRange[1]} HP)
                </small>
              )}
            </strong>
          </div>
        </div>
      </div>
      <div className="ap05-action-grid">
        <div className="ap05-group" role="group" aria-label="Akce Havla">
          <div className="ap05-group-title">
            Havel {havelDone && <small>· odehráno</small>}
          </div>
          <div className="ap05-action-row">
            <Action
              name="Okovaný cep · Rozhodit"
              icon="flail"
              hotkey="1"
              disabled={havelDone}
              onClick={() => onAction('havel_flail')}
            />
            <Action
              name="Štítová hradba"
              icon="shield"
              hotkey="2"
              disabled={havelDone}
              onClick={() => onAction('havel_guard')}
            />
          </div>
        </div>
        <div className="ap05-group" role="group" aria-label="Akce Písaře">
          <div className="ap05-group-title">
            Písař {playerDone && <small>· odehráno</small>}
          </div>
          <div className="ap05-action-row ap05-player-row">
            <Action
              name={
                isBlinded
                  ? 'Zákeřný zásah (2×)'
                  : isUnbalanced
                    ? 'Průraz zbrojí (+6)'
                    : 'Výpad dýkou'
              }
              icon="dagger"
              hotkey="3"
              disabled={playerDone}
              combo={comboReady}
              onClick={() => onAction('player_dagger')}
            />
            <Action
              name={'Dým (' + state.belt.smokePellets + ')'}
              icon="smoke"
              hotkey="4"
              disabled={playerDone || state.belt.smokePellets <= 0}
              onClick={() => onAction('player_smoke')}
            />
            <Action
              name={'Obvaz (' + state.belt.bandages + ')'}
              icon="bandage"
              hotkey="5"
              disabled={playerDone || state.belt.bandages <= 0}
              onClick={() => onAction('player_bandage')}
            />
            <Action
              name={tactic.label}
              icon={tactic.icon}
              hotkey="6"
              disabled={playerDone || Boolean(tactic.disabledReason)}
              combo={tactic.highlight}
              tactic={true}
              title={tactic.disabledReason ?? tactic.tooltip}
              onClick={() => onAction('player_tactic')}
            />
            <Action name="Ustoupit" hotkey="R" onClick={() => onAction('retreat')} />
          </div>
        </div>
      </div>
    </div>
  );
};
