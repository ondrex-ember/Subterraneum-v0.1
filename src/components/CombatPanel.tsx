import {sameBrood,isSpider} from '../game/spiderNest';
import {isTorch,torchReserve} from '../game/torchSystem';
import React from 'react';
import { ArrowDownLeft, AlertTriangle } from 'lucide-react';
import { combatActionBlocker, CombatActionId, getEnemyCurrentIntent } from '../game/engine';
import { bagCount } from '../game/inventory';
import { itemDef } from '../game/itemCatalog';
import { formatIntentDetail, getIntelligenceProfile, getTacticalActionMeta } from '../game/dndRules';
import { DungeonEnemy, GameState } from '../game/types';
import { ItemIcon, ItemIconName } from './ItemIcon';
import { SPELLS, knownSpells } from '../game/spells';
import { gridDistance } from '../game/enemyRoaming';
import { buildOf, canAimAtHead, stoneChance, throwLevel, type StoneAim } from '../game/stoneOdds';

const QUICK_LABEL = { player_smoke: 'Dým', player_bandage: 'Obvaz', player_torch: 'Louč', player_tonic: 'Tonikum' };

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
  const fireResisted=enemy.sprite==='fire_guardian'&&enemy.dnd.resistances.includes('fire');
  const comboReady = isUnbalanced || isBlinded;
  const havel = state.party.havel;
  const havelDone = state.actedThisRound.havel;
  const playerDone = state.actedThisRound.player;
  const hp = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
  const ab = enemy.dnd.abilities;
  const dndStatTooltip = `SIL ${ab.sil} · OBR ${ab.obr} · ODO ${ab.odo} · INT ${ab.int} · MOU ${ab.mou} · CHA ${ab.cha}${enemy.dnd.traitLabel ? ' — ' + enemy.dnd.traitLabel : ''}`;
  const hasDamage = intent.damageRange[1] > 0;
  const intentDetail = formatIntentDetail(intent, enemy, state);
  const saves = state.deathSaves;
  const stoneHint = (action: CombatActionId, aim: StoneAim) => combatActionBlocker(state, action)
    ?? `${stoneChance(buildOf(enemy), Math.max(1, gridDistance(state, enemy)), throwLevel(state), aim)} % na zásah (stupeň ${throwLevel(state)}), 1–3 zranění (do hlavy 2–6)${aim === 'head' ? '; zásah do hlavy naruší těžký úder' : ''}`;
  const act = (action: CombatActionId) => ({
    disabled: combatActionBlocker(state, action) !== null,
    title: combatActionBlocker(state, action) ?? undefined,
    onClick: () => onAction(action),
  });
  const hasBadges =
    isUnbalanced ||
    isBlinded ||
    isBleeding ||
    isFrightened ||
    isExorcised ||
    steelResisted ||
    fearsFire ||
    fireResisted ||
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
          {isSpider(enemy.sprite)&&<div className="ap05-conditions"><span>{enemy.sprite==='spider_mother'?'Matka · chrání kokon':'Hnízdo · '+state.enemies.filter(e=>!e.defeated&&sameBrood(e,enemy)&&e.sprite==='spiderling').length+' dalších mláďat'}</span><span>{state.enemies.filter(e=>!e.defeated&&e.id!==enemy.id&&sameBrood(e,enemy)&&Math.abs(e.x-state.x)+Math.abs(e.y-state.y)===1).length} v dosahu</span></div>}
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
              {fireResisted && <span data-trait="resist">Odolnost: Oheň</span>}
              {fearsFire && <span data-trait="vuln">Bojí se ohně</span>}
              {isExorcised && <span data-morale="surrender">Oslaben modlitbou</span>}
              {isUnbalanced && <span>Rozhozen</span>}
              {isBlinded && <span>Oslepen</span>}
              {isFrightened && <span>Vyděšen (Nevýh.)</span>}
              {isBleeding && <span data-bleed="true">{enemy.sprite==='fire_guardian'?'Uniká žár −3/kolo':'Krvácí −3/kolo'}</span>}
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
            <em>{intentDetail}</em>
          </div>
        </div>
      </div>
      <div className="ap05-action-grid">
        <div className="ap05-group" role="group" aria-label={`${state.party.havel.name}: akce`}>
          <div className="ap05-group-title">
            {state.party.havel.name}{' '}
            {saves ? (
              <small>· leží{saves.successes >= 3 ? ', z nejhoršího venku' : ` · záchrany ${saves.successes}/3, selhání ${saves.failures}/3`}</small>
            ) : (
              havelDone && <small>· odehráno</small>
            )}
          </div>
          <div className="ap05-action-row">
            <Action
              name={isBlinded ? 'Zákeřný zásah (2×)' : isUnbalanced ? 'Průraz zbrojí (+6)' : 'Útok'}
              icon={havel.gear.weapon ? itemDef(havel.gear.weapon).icon : 'flail'}
              hotkey="1"
              combo={comboReady}
              {...act('havel_strike')}
            />
            <Action
              name="Štítová hradba"
              icon={havel.gear.offhand ? itemDef(havel.gear.offhand).icon : 'shield'}
              hotkey="2"
              {...act('havel_guard')}
            />
          </div>
        </div>
        <div className="ap05-group" role="group" aria-label="Akce Písaře">
          <div className="ap05-group-title">
            Písař {playerDone && <small>· odehráno</small>}
          </div>
          <div className="ap05-action-row ap05-player-row">
            <Action name="Podrazit holí" icon="staff" hotkey="3" {...act('scribe_trip')} />
            {bagCount(state, 'cave_stone') > 0 && <>
              <Action name={`Kámen (${bagCount(state, 'cave_stone')})`} icon="cave_stone" hotkey="Y" {...act('player_stone')} title={stoneHint('player_stone', 'body')} />
              {canAimAtHead(buildOf(enemy)) && <Action name="Kámen na hlavu" icon="cave_stone" hotkey="⇧Y" {...act('player_stone_head')} title={stoneHint('player_stone_head', 'head')} />}
            </>}
            {state.quick.map((id, index) => {
              const quick = id && itemDef(id).quick;
              if (!id || !quick) return null;
              return (
                <Action
                  key={id}
                  name={isTorch(id)&&torchReserve(state)>0?`Rozžehnout · ${Math.round(torchReserve(state))}%`:`${QUICK_LABEL[quick]} (${bagCount(state,id)})`}
                  icon={itemDef(id).icon}
                  hotkey={String(index + 4)}
                  {...act(quick)}
                />
              );
            })}
            <Action
              name={tactic.label}
              icon={tactic.icon}
              hotkey="6"
              combo={tactic.highlight}
              tactic={true}
              {...act('player_tactic')}
              title={tactic.disabledReason ?? tactic.tooltip}
            />
            <Action name="Ustoupit" hotkey="R" onClick={() => onAction('retreat')} />
          </div>
          <div className="formule-row" role="group" aria-label="Formule" data-n={knownSpells(state).length}>
            {knownSpells(state).map((id) => {
              const why = combatActionBlocker(state, `spell_${id}`);
              return (
                <button key={id} type="button" data-testid={'combat-spell-' + id} disabled={why !== null} title={why ?? SPELLS[id].fight} onClick={() => onAction(`spell_${id}`)}>
                  <span>{SPELLS[id].latin}</span>
                  <small>−{id === 'aqua' && state.water?.holy ? 0 : SPELLS[id].cost}</small>
                  <kbd>{SPELLS[id].key.toUpperCase()}</kbd>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
