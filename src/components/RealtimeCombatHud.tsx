import {MELEE_MODE_SPECS} from '../game/meleeCombat';
import {canWeaponParry,hasMeleeShield} from '../game/meleeAdapter';
import type {MeleeAttackMode} from '../game/types';
import React, { useEffect, useRef } from 'react';
import { Hand, Shield, Sword, Swords, Flame, Pause, Play } from 'lucide-react';
import { enemyPortrait } from '../game/authoredEnemies';
import { speciesOfEnemy } from '../game/enemyCatalog';
import { RealtimeScribeActionId, RealtimeStrikeStyle } from '../game/engine';
import { bagCount } from '../game/inventory';
import { tonicTarget } from '../game/tonic';
import { getTacticalActionMeta } from '../game/dndRules';
import { RealtimeHudSnapshot } from '../game/realtimeCombat';
import { GameState } from '../game/types';
import { ItemIcon } from './ItemIcon';
import { spellBlocker, SPELLS, knownSpells,spellKeyLabel } from '../game/spells';

interface RealtimeCombatHudProps {
  state: GameState;
  muscaWhy?:string|null;
  /** The Admin Cella: the fly has no price. */
  muscaFree?:boolean;
  araneaFree?:boolean;
  araneaWhy?:string|null;
  wingedWhy?:Partial<Record<'vespertilio'|'monedula',string|null>>;
  wingedFree?:readonly string[];
  hud: RealtimeHudSnapshot;
  pointerLocked: boolean;
  onSelectStyle: (style: RealtimeStrikeStyle) => void;
  onScribeAction: (action: RealtimeScribeActionId) => void;
  onToggleTacticalPause: () => void;
  onQuickStrike: () => void;
  onToggleBlock: (active: boolean) => void;
  weaponsAway: boolean;
  onWeaponsAway: (away: boolean) => void;
}

const CONDITION_LABELS: Record<string, string> = {
  unbalanced: 'Rozhozen',
  blinded: 'Oslepen',
  bleeding: 'Krvácí',
  frightened: 'Vyděšen',
  exorcised: 'Oslaben modlitbou',
};

const STYLES: readonly [MeleeAttackMode,string,string][] = [['slash_right','1','→'],['overhead','2','↑'],['thrust','3','◆'],['slash_left','⇧1','←'],['underhand','⇧2','↓']];

export const RealtimeCombatHud: React.FC<RealtimeCombatHudProps> = ({
  state,
  muscaWhy,
  muscaFree,
  araneaFree,
  araneaWhy,wingedWhy,wingedFree,
  hud,
  pointerLocked,
  onSelectStyle,
  onScribeAction,
  onToggleTacticalPause,
  onQuickStrike,
  onToggleBlock,
  weaponsAway,
  onWeaponsAway,
}) => {
  // The dock grows with long labels; what floats above it reads its height from --rt-dock.
  const dockRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty('--rt-dock', `${dock.offsetHeight}px`));
    ro.observe(dock);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--rt-dock');
    };
  }, []);
  const focus = hud.focusedEnemy;
  const focusEnemyObj = focus ? state.enemies.find((e) => e.id === focus.id && !e.defeated) ?? null : null;
  const focusPortrait = focusEnemyObj ? enemyPortrait(speciesOfEnemy(focusEnemyObj).id) : undefined;
  const tacticMeta = focusEnemyObj ? getTacticalActionMeta(focusEnemyObj, state) : null;
  const smokeCount = bagCount(state, 'smoke_pellet');
  const bandageCount = bagCount(state, 'bandage');
  const tonicCount = bagCount(state, 'stamina_tonic');
  const havelDown = state.party.havel.hp <= 0;
  const hasShield=hasMeleeShield(state);
  const canGuard=hasShield||canWeaponParry(state);

  const chargePct = Math.round(hud.chargeRatio * 100);
  const staminaPct = Math.max(0, Math.min(100, Math.round((hud.stamina / hud.maxStamina) * 100)));
  const isSweetSpot = hud.charging && hud.chargeRatio >= 0.8;

  return (
    <>
      {/* ── TOP-CENTER ENEMY FOCUS & TELEGRAPH PLATE (No backdrop-blur over WebGL) ── */}
      {focus && (
        <div
          data-testid="rt-enemy-focus"
          className="pointer-events-none absolute top-3 left-1/2 z-20 w-[min(390px,64%)] -translate-x-1/2 border border-[#c5a059]/55 bg-[#120d0a]/92 px-3 py-2 text-[#f0e2c6] shadow-[0_6px_22px_rgba(0,0,0,0.85)]"
        >
          <div className="flex items-start gap-2.5">
            {focusPortrait && (
              <div className="h-10 w-10 shrink-0 overflow-hidden border border-[#c5a059]/55 bg-[#1d140e]">
                <img
                  src={focusPortrait}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <strong className="font-display max-w-full truncate text-xs font-semibold tracking-wider text-[#f7e7c8]">
                  {focus.name}
                </strong>
                <span className="font-mono-num shrink-0 text-[10px] text-[#cbb691]">
                  AC {focus.ac} · INT {focus.int} · {focus.distanceMeters.toFixed(1)} m
                  {focus.inMeleeReach ? ' · V dosahu' : ''}
                </span>
              </div>

              {/* Enemy HP Track */}
              <div className="mt-1.5 flex items-center gap-2">
                <div
                  className="h-2 flex-1 overflow-hidden border border-[#c5a059]/30 bg-[#241812]"
                  role="progressbar"
                  aria-label="Zdraví nepřítele"
                  aria-valuenow={focus.hp}
                  aria-valuemin={0}
                  aria-valuemax={focus.maxHp}
                >
                  <div
                    className="h-full bg-[#a83226]"
                    style={{ width: `${Math.max(0, Math.min(100, (focus.hp / Math.max(1, focus.maxHp)) * 100))}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] font-semibold text-[#e5cfb0]">
                  {focus.hp}/{focus.maxHp}
                </span>
              </div>
            </div>
          </div>

          {/* Active Enemy Conditions & Morale (Zero-pill clean metadata) */}
          {(focus.conditions.length > 0 || focus.moraleState !== 'steady' || focus.aiState === 'staggered') && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-[#e7b86a]">
              {focus.aiState === 'staggered' && <span className="font-semibold text-[#9ad3ea]">Otřesen · Odkrytý</span>}
              {focus.moraleState === 'surrendering' && (
                <span className="font-semibold text-[#8be0ad]">Kapituluje — stiskni [7]</span>
              )}
              {focus.moraleState === 'fleeing' && <span className="text-[#e7b86a]">Prchá</span>}
              {focus.moraleState === 'shaken' && <span className="text-[#d7b57c]">Zviklaný</span>}
              {focus.conditions.map((c) => (
                <span key={c}>{CONDITION_LABELS[c] ?? c}</span>
              ))}
            </div>
          )}

          {/* Live Wind-Up Telegraph Bar */}
          <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-[#c5a059]/20 pt-1 text-[10px]">
            <span className="truncate text-[#d5c19f]">
              {focus.neutral?'Neutrální · útočí jen po napadení':focus.aiState === 'windup'
                ? `Nápřah: ${focus.intentLabel}`
                : focus.aiState === 'staggered'
                  ? 'Vyveden z rovnováhy'
                  : focus.aiState === 'surrendering'
                    ? 'Drží ruce nad hlavou'
                    : `Záměr: ${focus.intentLabel}`}
            </span>
            {focus.aiState === 'windup' && (
              <span
                className={`font-mono-num shrink-0 font-semibold ${
                  focus.windupProgress > 0.7 ? 'text-[#ff765c]' : 'text-[#e8ba62]'
                }`}
              >
                {focus.windupProgress > 0.7 ? 'KRYT [RMB]!' : focus.intentDisruptable ? 'DRTIVÝ / [4]' : 'PŘIPRAVUJE'}
              </span>
            )}
          </div>
          {focus.aiState === 'windup' && (
            <div className="mt-1 h-1.5 w-full overflow-hidden bg-[#221610]">
              <div
                className={focus.windupProgress > 0.7 ? 'h-full bg-[#e54835]' : 'h-full bg-[#d89c3a]'}
                style={{ width: `${Math.round(focus.windupProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* ── TACTICAL PAUSE BANNER ─────────────────────────────────────────────── */}
      {hud.tacticalPaused && (
        <div
          data-testid="rt-tactical-pause"
          className="pointer-events-none absolute top-24 left-1/2 z-20 -translate-x-1/2 border border-[#c5a059] bg-[#16100c]/95 px-4 py-1.5 font-display text-xs font-semibold tracking-widest text-[#f5dfae]"
        >
          TAKTICKÁ PAUZA · [Tab] pokračovat
        </div>
      )}

      {/* ── BOTTOM COMPACT ULTIMA UNDERWORLD II COMBAT DOCK ──────────────────── */}
      <div
        ref={dockRef}
        data-testid="rt-combat-dock"
        className="pointer-events-auto absolute bottom-2 left-1/2 z-20 w-[min(780px,96%)] -translate-x-1/2 border border-[#c5a059]/45 bg-[#120d0a]/92 px-2.5 py-2 text-[#e8d9be] shadow-[0_8px_24px_rgba(0,0,0,0.88)]"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Row 1: UW2 Power Charge Bar + Stamina + Shield/Parry Status */}
        <div className="grid grid-cols-12 items-center gap-2.5">
          {/* Charge Power Gauge */}
          <div className="col-span-5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-display tracking-wider text-[#d8c39e]">
                {havelDown ? 'Havel leží · použij [6] Obvaz' : `Rozmach · ${MELEE_MODE_SPECS[hud.style].label}${hud.comboCount>1?' · Kombo ×'+hud.comboCount:''}`}
              </span>
              <span className={`font-mono-num ${isSweetSpot ? 'font-bold text-[#ffcf6b]' : 'text-[#b9a585]'}`}>
                {hud.charging ? (isSweetSpot ? 'PLNÝ!' : `${chargePct} %`) : <span className="hidden sm:inline">Drž LMB / J</span>}
              </span>
            </div>
            <div className="relative mt-1 h-2.5 w-full overflow-hidden border border-[#c5a059]/35 bg-[#201610]">
              {/* Sweet-spot 80% marker */}
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-[80%] z-10 w-[2px] bg-[#f7d893]/80"
              />
              <div
                className={`h-full transition-none ${
                  isSweetSpot ? 'bg-[#f2b84b]' : hud.charging ? 'bg-[#b55a2c]' : 'bg-[#6b4d32]'
                }`}
                style={{ width: `${chargePct}%` }}
              />
            </div>
          </div>

          {/* Stamina Bar */}
          <div className="col-span-3 sm:col-span-4">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[#c5b293]">Výdrž</span>
              <span className="font-mono-num text-[#d8c8ad]">{hud.stamina}<span className="hidden sm:inline">/{hud.maxStamina}</span></span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden border border-[#c5a059]/30 bg-[#1c1612]">
              <div
                className="h-full bg-[#4e8f66]"
                style={{ width: `${staminaPct}%` }}
              />
            </div>
          </div>

          {/* Shield & Pause quick controls */}
          <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-1.5">
            {!havelDown && (
              <button
                type="button"
                data-testid="rt-weapons-away"
                aria-pressed={weaponsAway}
                aria-label={weaponsAway ? 'Vzít zbraň' : 'Zasunout zbraň'}
                onClick={() => onWeaponsAway(!weaponsAway)}
                title={weaponsAway ? 'Vzít zbraň a štít [G]. Úder nebo kryt je vytáhne sám.' : 'Zasunout zbraň a štít, ruka zůstane volná [G]'}
                className={`flex h-7 cursor-pointer items-center gap-1 border px-2 text-[10px] whitespace-nowrap shrink-0 transition-colors ${
                  weaponsAway
                    ? 'border-[#c5a059] bg-[#3b2817] text-[#f7e7c5]'
                    : 'border-[#c5a059]/35 bg-[#1b140f] text-[#ccbba0] hover:border-[#c5a059]'
                }`}
              >
                {weaponsAway ? <Hand size={12} /> : <Sword size={12} />}
                <kbd className="hidden font-mono-num text-[10px] text-[#c5a059] sm:inline">G</kbd>
              </button>
            )}
            {canGuard && (
              <button
                type="button"
                aria-pressed={hud.blocking}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') {
                    e.preventDefault();
                    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { return; }
                  }
                  onToggleBlock(true);
                }}
                onPointerUp={() => onToggleBlock(false)}
                onPointerCancel={() => onToggleBlock(false)}
                onLostPointerCapture={() => onToggleBlock(false)}
                onPointerLeave={(e) => { if (e.pointerType !== 'touch' || !e.currentTarget.hasPointerCapture(e.pointerId)) onToggleBlock(false); }}
                style={{ touchAction: 'none' }}
                title={hasShield?"Drž RMB pro kryt štítem (časovaný zved = dokonalý kryt)":"Drž RMB pro kryt zbraní (časovaný zved = dokonalý kryt)"}
                className={`flex h-7 cursor-pointer items-center gap-1 border px-2 text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  hud.parryFlash > 0.1
                    ? 'border-[#ffe29a] bg-[#5c3e18] text-[#fff2cd]'
                    : hud.blocking
                      ? 'border-[#c5a059] bg-[#3b2817] text-[#f7e7c5]'
                      : 'border-[#c5a059]/35 bg-[#1b140f] text-[#ccbba0] hover:border-[#c5a059]'
                }`}
              >
                <Shield size={12} />
                <span className="hidden sm:inline">{hud.blocking ? (hud.parryActive ? 'PARRY' : 'KRYT') : hasShield?'Štít':'Kryt'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTacticalPause}
              aria-pressed={hud.tacticalPaused}
              title="Taktická pauza [Tab]"
              className={`flex h-7 cursor-pointer items-center gap-1 border px-2 text-[10px] whitespace-nowrap shrink-0 transition-colors ${
                hud.tacticalPaused
                  ? 'border-[#c5a059] bg-[#3b2817] text-[#f7e7c5]'
                  : 'border-[#c5a059]/35 bg-[#1b140f] text-[#ccbba0] hover:border-[#c5a059]'
              }`}
            >
              {hud.tacticalPaused ? <Play size={11} /> : <Pause size={11} />}
              <span className="hidden sm:inline">Tab</span>
            </button>
          </div>
        </div>

        {/* Row 2: Stances [1][2][3] + Scribe Cooldown Skills [4][5][6][7] */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#c5a059]/20 pt-1.5">
          {/* Ultima Underworld II Attack Stances */}
          <div className="flex max-w-full flex-wrap items-center gap-1" role="group" aria-label="Druh úderu">
            {STYLES.map(([st,key,icon]) => {
              const spec = MELEE_MODE_SPECS[st];
              const active = hud.style === st;
              return (
                <button
                  key={st}
                  type="button"
                  data-testid={`rt-stance-${st}`}
                  aria-pressed={active}
                  title={spec.hint+' ['+key+']'}
                  aria-label={spec.label}
                  disabled={hud.charging}
                  onClick={() => onSelectStyle(st)}
                  className={`flex h-7 cursor-pointer items-center gap-1 border px-2 text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#c5a059] bg-[#392616] font-semibold text-[#f8e9cb]'
                      : 'border-[#c5a059]/25 bg-[#18120e] text-[#bba98c] hover:border-[#c5a059]/60'
                  }`}
                >
                  <span aria-hidden="true">{icon}</span><kbd className="hidden sm:inline font-mono-num text-[10px] text-[#c5a059]">{key}</kbd>
                  <span>{spec.short}</span>
                </button>
              );
            })}
            {!pointerLocked && !havelDown && (
              <button
                type="button"
                data-testid="rt-quick-strike-btn"
                onClick={onQuickStrike}
                title="Rychlý výpad (nebo zamkni myš kliknutím do 3D obrazu a drž LMB)"
                className="flex h-7 cursor-pointer items-center gap-1 border border-[#c5a059]/65 bg-[#4a2618] px-2 text-[11px] font-semibold text-[#f9e7c8] hover:bg-[#5e311f] whitespace-nowrap shrink-0"
              >
                <Swords size={12} />
                <span>Úder [J]</span>
              </button>
            )}
          </div>

          {/* Písař Tactical Real-Time Cooldowns */}
          <div className={`grid w-full ${tonicCount > 0 ? 'grid-cols-[1fr_1fr_1fr_auto_1fr] [&_kbd]:hidden sm:[&_kbd]:inline' : 'grid-cols-4'} gap-1 sm:flex sm:w-auto sm:items-center`} role="group" aria-label="Taktika Písaře">
            <ScribeSkillBtn
              hotkey="4"
              label="Podrazit"
              icon={<ItemIcon name="staff" />}
              cooldown={hud.scribeCooldowns.scribe_trip}
              disabled={!focus}
              title={focus ? 'Písař podrazí nohy a přeruší nápřah' : 'Zamiř na nepřítele'}
              onClick={() => onScribeAction('scribe_trip')}
            />
            <ScribeSkillBtn
              hotkey="5"
              label={`Dým (${smokeCount})`}
              icon={<ItemIcon name="smoke" />}
              cooldown={hud.scribeCooldowns.player_smoke}
              disabled={smokeCount <= 0}
              title="Oslepí nepřátele v dosahu (2× Zákeřný zásah)"
              onClick={() => onScribeAction('player_smoke')}
            />
            <ScribeSkillBtn
              hotkey="6"
              label={`Obvaz (${bandageCount})`}
              icon={<ItemIcon name="bandage" />}
              cooldown={hud.scribeCooldowns.player_bandage}
              disabled={
                bandageCount <= 0 ||
                (state.party.player.hp >= state.party.player.maxHp &&
                  state.party.havel.hp >= state.party.havel.maxHp &&
                  !state.deathSaves)
              }
              title="Ošetří zraněnějšího nebo zvedne Havla"
              onClick={() => onScribeAction('player_bandage')}
            />
            {tonicCount > 0 && (
              <ScribeSkillBtn
                hotkey="0"
                label={
                  <>
                    <span className="sm:hidden">×{tonicCount}</span>
                    <span className="hidden sm:inline">Tonikum ({tonicCount})</span>
                  </>
                }
                icon={<ItemIcon name="tonic" />}
                cooldown={hud.scribeCooldowns.player_tonic}
                disabled={!tonicTarget(state)}
                title="+30 HP zraněnějšímu z těch, kdo stojí"
                onClick={() => onScribeAction('player_tonic')}
              />
            )}
            <ScribeSkillBtn
              hotkey="7"
              label={tacticMeta ? tacticMeta.label : 'Taktika'}
              icon={tacticMeta ? <ItemIcon name={tacticMeta.icon} /> : <Flame size={13} />}
              cooldown={hud.scribeCooldowns.player_tactic}
              disabled={!focus || Boolean(tacticMeta?.disabledReason)}
              highlight={Boolean(tacticMeta?.highlight)}
              title={tacticMeta?.disabledReason ?? tacticMeta?.tooltip ?? 'Zamiř na nepřítele pro modlitbu, oheň či jednání'}
              onClick={() => onScribeAction('player_tactic')}
            />
          </div>
          <div className="formule-row w-full" role="group" aria-label="Formule" data-n={knownSpells(state).length}>
            {knownSpells(state).map((id) => {
              const cooling = hud.scribeCooldowns[`spell_${id}`];
              const why = id==='musca'?muscaWhy:id==='aranea'?araneaWhy:id==='vespertilio'||id==='monedula'?wingedWhy?.[id]:hud.focusedEnemy ? null : spellBlocker(state, id);
              const free = id==='musca'&&!!muscaFree||id==='aranea'&&!!araneaFree||!!wingedFree?.includes(id);
              return (
                <button key={id} type="button" data-testid={'rt-spell-' + id} disabled={cooling > 0.05} data-blocked={why ? 'true' : undefined} data-musca-ready={(id==='musca'||id==='aranea')&&!why?'true':undefined} title={why ?? (free ? 'Admin Cella: bez ceny, bez času, odkudkoli z místnosti' : hud.focusedEnemy ? SPELLS[id].fight : SPELLS[id].hint)} onClick={() => onScribeAction(`spell_${id}`)}>
                  <span>{cooling > 0.05 ? `${cooling.toFixed(1)}s` : SPELLS[id].latin}</span>
                  <small>{free ? '∞' : `−${SPELLS[id].cost}`}</small>
                  <kbd>{spellKeyLabel(id)}</kbd>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
};

function ScribeSkillBtn({
  hotkey,
  label,
  icon,
  cooldown,
  disabled,
  highlight,
  title,
  onClick,
}: {
  hotkey: string;
  label: React.ReactNode;
  icon: React.ReactNode;
  cooldown: number;
  disabled?: boolean;
  highlight?: boolean;
  title?: string;
  onClick: () => void;
}) {
  const cooling = cooldown > 0.05;
  return (
    <button
      type="button"
      disabled={disabled || cooling}
      title={title}
      onClick={onClick}
      className={`flex h-7 min-w-0 cursor-pointer items-center gap-1 border px-1 text-[11px] whitespace-nowrap transition-colors sm:shrink-0 sm:px-2 disabled:cursor-not-allowed disabled:opacity-45 ${
        highlight && !cooling
          ? 'border-[#e8ba62] bg-[#452e16] font-semibold text-[#fff0cf]'
          : 'border-[#c5a059]/30 bg-[#18120e] text-[#d5c5aa] hover:border-[#c5a059]/70'
      }`}
    >
      <span className="h-3.5 w-3.5 shrink-0 flex items-center justify-center">{icon}</span>
      <span className="min-w-0 max-w-[104px] truncate">{cooling ? `${cooldown.toFixed(1)}s` : label}</span>
      <kbd className="font-mono-num text-[10px] text-[#c5a059]">{hotkey}</kbd>
    </button>
  );
}
