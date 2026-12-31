import React, { useEffect, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Flame, PanelRightOpen, Shield, Skull } from 'lucide-react';
import { enemyPortrait } from '../game/authoredEnemies';
import { formatIntentDetail, getIntelligenceProfile } from '../game/dndRules';
import { speciesOfEnemy } from '../game/enemyCatalog';
import { getEnemyCurrentIntent } from '../game/engine';
import { GEAR_SLOTS, itemName, MemberId } from '../game/itemCatalog';
import { isSpider, sameBrood } from '../game/spiderNest';
import { survivalEnabled } from '../game/survival';
import { conditionOf } from '../game/condition';
import { SKIN_SIPS, sips } from '../game/water';
import { torchRemaining } from '../game/torchSystem';
import { houseGlow } from '../game/monasteryData';
import { DungeonEnemy, GameState, PartyMember } from '../game/types';
import type { BookTab } from './PartyBook';

const portraits = {
  player: new URL('../assets/subterraneum/characters/portrait-scribe.png', import.meta.url).href,
  havel: new URL('../assets/subterraneum/characters/portrait-havel.png', import.meta.url).href,
};

interface ViewportHudDrawersProps {
  game: GameState;
  enemy: DungeonEnemy | null;
  dockCollapsed?: boolean;
  onExpandDock?: () => void;
  onOpenBook: (tab: BookTab, member?: MemberId) => void;
}

function stopTouch(e: React.SyntheticEvent) {
  e.stopPropagation();
}

function compactIntentTarget(detail: string, havelName: string): string {
  const lower = detail.toLowerCase();
  if (lower.includes(havelName.toLowerCase()) || lower.includes('hanuš') || lower.includes('mařík')) {
    return havelName.slice(0, 1).toUpperCase();
  }
  if (lower.includes('písař')) return 'P';
  if (lower.includes('družin') || lower.includes('oba')) return 'Oba';
  return '';
}

export const ViewportHudDrawers: React.FC<ViewportHudDrawersProps> = ({
  game,
  enemy,
  dockCollapsed = false,
  onExpandDock,
  onOpenBook,
}) => {
  const [openDrawer, setOpenDrawer] = useState<'enemy' | 'party' | null>(null);

  useEffect(() => {
    if (!enemy && openDrawer === 'enemy') setOpenDrawer(null);
  }, [enemy, openDrawer]);

  useEffect(() => {
    setOpenDrawer(null);
  }, [game.floor]);

  const members: PartyMember[] = [game.party.player, game.party.havel];
  const impactFor = (m: PartyMember) =>
    game.lastFx?.target === m.id && game.lastFx.hitFlash ? game.lastFx.id : undefined;

  const needs = survivalEnabled(game) ? conditionOf(game).body : null;
  const partyExpanded = openDrawer === 'party';
  const enemyExpanded = openDrawer === 'enemy' && enemy !== null;

  const enemyView = enemy
    ? (() => {
        const intent = getEnemyCurrentIntent(enemy);
        const intel = getIntelligenceProfile(enemy.dnd.abilities.int);
        const isUnbalanced = enemy.conditions.includes('unbalanced');
        const isBlinded = enemy.conditions.includes('blinded');
        const isBleeding = enemy.conditions.includes('bleeding');
        const isFrightened = enemy.conditions.includes('frightened');
        const isExorcised = enemy.conditions.includes('exorcised');
        const steelResisted = enemy.dnd.resistances.includes('steel') && !isExorcised;
        const fearsFire = enemy.dnd.vulnerabilities.includes('fire');
        const fireResisted = enemy.sprite === 'fire_guardian' && enemy.dnd.resistances.includes('fire');
        const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
        const ab = enemy.dnd.abilities;
        const hasDamage = intent.damageRange[1] > 0;
        const intentDetail = formatIntentDetail(intent, enemy, stateRefSafe(game));
        const targetInitial = compactIntentTarget(intentDetail, game.party.havel.name);
        const badgeCount =
          Number(isUnbalanced) +
          Number(isBlinded) +
          Number(isBleeding) +
          Number(isFrightened) +
          Number(isExorcised) +
          Number(Boolean(enemy.empoweredNextAttack)) +
          Number(enemy.moraleState !== 'steady');

        const portraitSrc = enemyPortrait(speciesOfEnemy(enemy).id);

        return {
          intent,
          intel,
          isUnbalanced,
          isBlinded,
          isBleeding,
          isFrightened,
          isExorcised,
          steelResisted,
          fearsFire,
          fireResisted,
          hpPct,
          ab,
          hasDamage,
          intentDetail,
          targetInitial,
          badgeCount,
          portraitSrc,
        };
      })()
    : null;

  const torchPct = Math.round(game.floor === -1 ? houseGlow(game).pct : torchRemaining(game));

  return (
    <div className="vdraw-root" data-testid="viewport-hud-drawers">
      {/* Tap anywhere on the 3D scene while a drawer is expanded to collapse it cleanly */}
      {openDrawer !== null && (
        <div
          className="vdraw-backdrop"
          aria-hidden="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            setOpenDrawer(null);
          }}
          onTouchStart={(e) => e.stopPropagation()}
        />
      )}

      {/* ── LEFT DRAWER: Enemy Status & Tactical Intent (in turn-based combat) ── */}
      {enemy && enemyView && (
        <aside
          className={`vdraw-panel vdraw-left ${enemyExpanded ? 'vdraw-open' : ''}`}
          aria-label="Stav nepřítele"
          data-testid="compact-enemy-drawer"
          onPointerDown={stopTouch}
          onTouchStart={stopTouch}
          onMouseDown={stopTouch}
        >
          {enemyExpanded ? (
            <div className="vdraw-expanded vdraw-expanded-left">
              <div className="vdraw-expanded-bar">
                <div className="vdraw-enemy-title-wrap">
                  {enemyView.portraitSrc && (
                    <span className="vdraw-enemy-avatar vdraw-enemy-avatar-sm">
                      <img src={enemyView.portraitSrc} alt="" draggable={false} />
                    </span>
                  )}
                  <strong className="vdraw-enemy-name">{enemy.name}</strong>
                </div>
                <button
                  type="button"
                  className="vdraw-close-btn"
                  aria-label="Zasunout kartu nepřítele"
                  onClick={() => setOpenDrawer(null)}
                >
                  <ChevronLeft size={16} strokeWidth={2} />
                </button>
              </div>
              <div className="vdraw-enemy-meta">
                INT {enemyView.ab.int} · {enemyView.intel.label} · AC {enemy.ac}
                {game.initiative ? ` · Kolo ${game.initiative.round}` : ''}
              </div>
              {isSpider(enemy.sprite) && (
                <div className="ap05-conditions vdraw-conds">
                  <span>
                    {enemy.sprite === 'spider_mother'
                      ? 'Matka · chrání kokon'
                      : `Hnízdo · ${
                          game.enemies.filter(
                            (e) => !e.defeated && sameBrood(e, enemy) && e.sprite === 'spiderling'
                          ).length
                        } mláďat`}
                  </span>
                </div>
              )}
              <div className="ap05-enemy-hp vdraw-enemy-hp">
                <div
                  className="ap05-enemy-track"
                  role="progressbar"
                  aria-label="Zdraví nepřítele"
                  aria-valuenow={enemy.hp}
                  aria-valuemax={enemy.maxHp}
                  aria-valuemin={0}
                >
                  <i style={{ width: `${enemyView.hpPct}%` }} />
                </div>
                <span className="font-mono-num">
                  HP {enemy.hp}/{enemy.maxHp}
                </span>
              </div>
              {(enemyView.badgeCount > 0 ||
                enemyView.steelResisted ||
                enemyView.fearsFire ||
                enemyView.fireResisted) && (
                <div className="ap05-conditions vdraw-conds">
                  {enemy.moraleState === 'surrendering' && <span data-morale="surrender">Kapituluje</span>}
                  {enemy.moraleState === 'fleeing' && <span data-morale="flee">Chystá útěk</span>}
                  {enemy.moraleState === 'shaken' && <span data-morale="shaken">Zviklaný</span>}
                  {enemy.empoweredNextAttack && <span data-trait="vuln">Posílen (+3)</span>}
                  {enemyView.steelResisted && <span data-trait="resist">Odolnost: Ocel</span>}
                  {enemyView.fireResisted && <span data-trait="resist">Odolnost: Oheň</span>}
                  {enemyView.fearsFire && <span data-trait="vuln">Bojí se ohně</span>}
                  {enemyView.isExorcised && <span data-morale="surrender">Oslaben modlitbou</span>}
                  {enemyView.isUnbalanced && <span>Rozhozen</span>}
                  {enemyView.isBlinded && <span>Oslepen</span>}
                  {enemyView.isFrightened && <span>Vyděšen</span>}
                  {enemyView.isBleeding && (
                    <span data-bleed="true">
                      {enemy.sprite === 'fire_guardian' ? 'Žár −3/kolo' : 'Krvácí −3/kolo'}
                    </span>
                  )}
                </div>
              )}
              <div className="vdraw-intent-full" data-intent={enemyView.intent.kind}>
                <AlertTriangle size={14} strokeWidth={1.7} />
                <div>
                  <span className="vdraw-intent-kicker">Záměr</span>
                  <strong>
                    {enemyView.intent.label}
                    {enemyView.hasDamage ? ` (${enemyView.intent.damageRange[0]}–${enemyView.intent.damageRange[1]} HP)` : ''}
                  </strong>
                  <em>{enemyView.intentDetail}</em>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="vdraw-tab vdraw-tab-left"
              data-testid="compact-enemy-drawer-toggle"
              data-intent={enemyView.intent.kind}
              aria-expanded={false}
              aria-label={`Rozbalit stav nepřítele: ${enemy.name}, HP ${enemy.hp}/${enemy.maxHp}, záměr ${enemyView.intent.label}`}
              onClick={() => setOpenDrawer('enemy')}
            >
              <div className="vdraw-tab-head">
                {enemyView.portraitSrc ? (
                  <span className="vdraw-enemy-avatar">
                    <img src={enemyView.portraitSrc} alt="" draggable={false} />
                  </span>
                ) : (
                  <Skull size={14} strokeWidth={1.8} className="text-[#df8d74]" />
                )}
                <span className="font-mono-num vdraw-tab-hp">
                  {enemy.hp}/{enemy.maxHp}
                </span>
                <ChevronRight size={13} strokeWidth={2} className="vdraw-chev" />
              </div>
              <div className="vdraw-mini-track">
                <i className="vdraw-mini-enemy-fill" style={{ width: `${enemyView.hpPct}%` }} />
              </div>
              <div className="vdraw-mini-intent">
                <AlertTriangle size={11} strokeWidth={1.8} />
                <span className="font-mono-num">
                  {enemyView.hasDamage
                    ? `${enemyView.intent.damageRange[0]}–${enemyView.intent.damageRange[1]}`
                    : enemyView.intent.label.slice(0, 7)}
                </span>
                {enemyView.targetInitial && (
                  <span className="vdraw-mini-target">→{enemyView.targetInitial}</span>
                )}
              </div>
              {enemyView.badgeCount > 0 && (
                <div className="vdraw-mini-cond">{enemyView.badgeCount} st.</div>
              )}
            </button>
          )}
        </aside>
      )}

      {/* ── RIGHT DRAWER: Party Portraits & Compact HP (always available in compact mode) ── */}
      <aside
        className={`vdraw-panel vdraw-right ${partyExpanded ? 'vdraw-open' : ''}`}
        aria-label="Družina"
        data-testid="compact-party-drawer"
        onPointerDown={stopTouch}
        onTouchStart={stopTouch}
        onMouseDown={stopTouch}
      >
        {partyExpanded ? (
          <div className="vdraw-expanded vdraw-expanded-right">
            <div className="vdraw-expanded-bar">
              <button
                type="button"
                className="vdraw-close-btn"
                aria-label="Zasunout kartu družiny"
                onClick={() => setOpenDrawer(null)}
              >
                <ChevronRight size={16} strokeWidth={2} />
              </button>
              <strong className="vdraw-party-heading">Družina</strong>
            </div>
            <div className="vdraw-party-list">
              {members.map((m) => {
                const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
                const impact = impactFor(m);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`vdraw-member-card ${m.hp <= 0 ? 'ap03-member-down' : ''}`}
                    onClick={() => {
                      setOpenDrawer(null);
                      onOpenBook('gear', m.id);
                    }}
                  >
                    <div className="ap03-portrait vdraw-portrait-lg">
                      <img
                        src={portraits[m.id]}
                        alt=""
                        draggable={false}
                        onError={(e) => {
                          e.currentTarget.style.visibility = 'hidden';
                        }}
                      />
                      <span className="ap03-portrait-level">{m.level}</span>
                    </div>
                    {impact !== undefined && <span key={impact} className="ap05-member-hit" aria-hidden="true" />}
                    <div className="vdraw-member-body">
                      <div className="vdraw-member-top">
                        <span className="vdraw-member-name">{m.name}</span>
                        <span className="font-mono-num vdraw-member-ac">AC {m.ac}</span>
                      </div>
                      <div className="ap03-hp-line">
                        <div className="ap03-hp-track">
                          <i className="ap03-hp-lost" aria-hidden="true" style={{ width: `${ratio * 100}%` }} />
                          <div className={ratio < 0.35 ? 'ap03-hp-low' : ''} style={{ width: `${ratio * 100}%` }} />
                        </div>
                        <span className="ap03-hp-number font-mono-num">
                          {m.hp}/{m.maxHp}
                        </span>
                      </div>
                      <div className="vdraw-member-sub">
                        {GEAR_SLOTS.map((slot) => m.gear[slot])
                          .filter((id) => id !== null)
                          .map(itemName)
                          .slice(0, 2)
                          .join(' · ')}
                        {m.guarding ? ' · Kryje se' : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            {needs && (
              <div className="vdraw-needs-strip">
                {needs.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    data-severity={n.severity}
                    onClick={() => {
                      setOpenDrawer(null);
                      onOpenBook(n.page);
                    }}
                  >
                    {n.label} {Math.floor(n.value)}% · {n.tier}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="drawer-skin"
                  onClick={() => {
                    setOpenDrawer(null);
                    onOpenBook('bag');
                  }}
                >
                  Měch {sips(game)}/{SKIN_SIPS}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="vdraw-right-rail">
            {dockCollapsed && onExpandDock && (
              <button
                type="button"
                className="vdraw-dock-restore"
                data-testid="expand-desktop-hud-rail"
                title="Vysunout pravý HUD panel [H]"
                aria-label="Vysunout pravý HUD panel"
                onClick={onExpandDock}
              >
                <PanelRightOpen size={14} strokeWidth={1.8} />
                <span>HUD</span>
              </button>
            )}
            <button
              type="button"
              className="vdraw-tab vdraw-tab-right"
              data-testid="compact-party-drawer-toggle"
              aria-expanded={false}
              aria-label={`Rozbalit družinu: ${members.map((m) => `${m.name} HP ${m.hp}/${m.maxHp}`).join(', ')}`}
              onClick={() => setOpenDrawer('party')}
            >
              <ChevronLeft size={13} strokeWidth={2} className="vdraw-chev vdraw-chev-party" />
              <div className="vdraw-party-stack">
                {members.map((m) => {
                  const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
                  const low = ratio < 0.35 || m.hp <= 0;
                  const impact = impactFor(m);
                  return (
                    <div
                      key={m.id}
                      className={`vdraw-mini-member ${low ? 'vdraw-mini-danger' : ''} ${m.guarding ? 'vdraw-mini-guard' : ''}`}
                    >
                      <div className="vdraw-mini-avatar">
                        <img
                          src={portraits[m.id]}
                          alt=""
                          draggable={false}
                          onError={(e) => {
                            e.currentTarget.style.visibility = 'hidden';
                          }}
                        />
                        <span className="vdraw-mini-lvl">{m.level}</span>
                        {m.guarding && (
                          <span className="vdraw-mini-shield" title="Kryje se">
                            <Shield size={10} strokeWidth={2.2} />
                          </span>
                        )}
                        {impact !== undefined && <span key={impact} className="ap05-member-hit" aria-hidden="true" />}
                      </div>
                      <div className="vdraw-mini-track">
                        <i
                          className={low ? 'vdraw-mini-hp-low' : 'vdraw-mini-hp-fill'}
                          style={{ width: `${ratio * 100}%` }}
                        />
                      </div>
                      <span className="font-mono-num vdraw-mini-num">{m.hp}</span>
                    </div>
                  );
                })}
                {dockCollapsed && (
                  <div
                    className="vdraw-mini-torch"
                    data-low={torchPct <= 20 ? 'true' : undefined}
                    title={`${game.floor === -1 ? houseGlow(game).label : 'Pochodeň'}: ${torchPct} % · Klid: ${Math.round(game.calm)} %`}
                  >
                    <Flame size={11} strokeWidth={2} />
                    <span className="font-mono-num">{torchPct}%</span>
                  </div>
                )}
              </div>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

function stateRefSafe(game: GameState): GameState {
  return game;
}
