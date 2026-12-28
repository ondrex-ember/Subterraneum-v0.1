import React from 'react';
import { Flame, PanelRightClose } from 'lucide-react';
import { TORCH_VIEW_LABELS, type SanctuaryMaterial, type TorchView } from '../game/freeLook';
import { TORCH_PROFILES, estimatedTorchSteps, torchKind, torchReserve } from '../game/torchSystem';
import { GameState } from '../game/types';
import { CompassGemState, UiMoodSnapshot } from '../game/uiMood';
import { BookTab } from './PartyBook';

const SANC_ART = {
  flaskHp: new URL('../assets/subterraneum/ui/sanctuary-flask-hp.png', import.meta.url).href,
  flaskHpEmpty: new URL('../assets/subterraneum/ui/sanctuary-flask-hp-empty.png', import.meta.url).href,
  flaskCalm: new URL('../assets/subterraneum/ui/sanctuary-flask-calm.png', import.meta.url).href,
  flaskCalmEmpty: new URL('../assets/subterraneum/ui/sanctuary-flask-calm-empty.png', import.meta.url).href,
};

const SANC_BAY_BY_MAT: Record<SanctuaryMaterial, string> = {
  mixed: new URL('../assets/subterraneum/ui/sanctuary-bay.png', import.meta.url).href,
  paper: new URL('../assets/subterraneum/ui/sanc-paper-bay.png', import.meta.url).href,
  stone: new URL('../assets/subterraneum/ui/sanc-stone-bay.png', import.meta.url).href,
  wood: new URL('../assets/subterraneum/ui/sanc-wood-bay.png', import.meta.url).href,
  metal: new URL('../assets/subterraneum/ui/sanc-metal-bay.png', import.meta.url).href,
};

const SANC_NEEDLE_BY_MAT: Record<SanctuaryMaterial, string> = {
  mixed: new URL('../assets/subterraneum/ui/sanctuary-needle.png', import.meta.url).href,
  paper: new URL('../assets/subterraneum/ui/sanc-paper-needle.png', import.meta.url).href,
  stone: new URL('../assets/subterraneum/ui/sanc-stone-needle.png', import.meta.url).href,
  wood: new URL('../assets/subterraneum/ui/sanc-wood-needle.png', import.meta.url).href,
  metal: new URL('../assets/subterraneum/ui/sanc-metal-needle.png', import.meta.url).href,
};

interface SanctuaryInstrumentsProps {
  game: GameState;
  mood: UiMoodSnapshot;
  material?: SanctuaryMaterial;
  torchView: TorchView;
  onTorchView: () => void;
  onOpenBook: (tab: BookTab, member?: 'player' | 'havel') => void;
  onCompassClick: () => void;
  onCollapseDock?: () => void;
}

const GEM_PALETTE: Record<CompassGemState, { core: string; mid: string; edge: string; glow: string }> = {
  safe: { core: '#c8ffd8', mid: '#4eb86e', edge: '#154424', glow: 'rgba(84, 208, 122, 0.72)' },
  spell: { core: '#d4fff4', mid: '#56d2b6', edge: '#144c54', glow: 'rgba(104, 228, 202, 0.8)' },
  caution: { core: '#fff1b8', mid: '#e89d2f', edge: '#6d390b', glow: 'rgba(244, 174, 58, 0.78)' },
  danger: { core: '#ffd0c4', mid: '#e23e2d', edge: '#5a0e0a', glow: 'rgba(240, 74, 56, 0.85)' },
  gas: { core: '#c8fff5', mid: '#2fd6b8', edge: '#0d473f', glow: 'rgba(64, 224, 198, 0.85)' },
};

/**
 * Computes the top inset percentage (0..100) for clipping the full pixel-art flask sprite
 * so liquid rises/falls accurately inside the round blown-glass bulb (ignoring cork & iron tripod).
 */
function flaskLiquidClipTop(ratio: number): number {
  const clamped = Math.max(0, Math.min(1, ratio));
  // Full bulb spans roughly from y=30% (top of liquid) down to y=82% (bottom of bulb above tripod).
  return Math.round(82 - clamped * 52);
}

/**
 * Physical 3D pixel-art Gothic Reliquary instrument shrine crafted to match Subterraneum's title screen:
 * carved torchlit sandstone alcoves, wrought-iron scroll brackets, iron-banded dark oak,
 * two living pixel-art alchemical flasks (Zdraví + Klid/Bázeň), and a UU2-inspired forged brass compass.
 */
export const SanctuaryInstruments: React.FC<SanctuaryInstrumentsProps> = ({
  game,
  mood,
  material = 'mixed',
  torchView,
  onTorchView,
  onOpenBook,
  onCompassClick,
  onCollapseDock,
}) => {
  const { health, calm, compassGem, compassGemLabel, badges, torchPercent, torchFlame } = mood;
  const gem = GEM_PALETTE[compassGem];
  const hasHandTorch = game.floor !== -1 && game.torchFuel > 0;
  const torchSummary =
    game.floor === -1
      ? `Žár krbu · ${torchPercent} %`
      : torchFlame === 'gas'
        ? `Plamen zmodral · zátuch`
        : torchPercent > 0
          ? `${TORCH_PROFILES[torchKind(game)].label} · ${torchReserve(game) > 0 ? 'zhasnutá · ' : ''}~${estimatedTorchSteps(game)} kroků`
          : 'Pochodeň vyhořelá';

  const hpTopClip = flaskLiquidClipTop(health.ratio);
  const calmTopClip = flaskLiquidClipTop(calm.ratio);
  const baySrc = SANC_BAY_BY_MAT[material];
  const needleSrc = SANC_NEEDLE_BY_MAT[material];

  return (
    <div
      className="sanc-rack"
      data-testid="sanctuary-instruments"
      data-material={material}
      data-spell={mood.primarySpell ?? undefined}
      data-hazard={mood.hazard ?? undefined}
    >
      {/* Top forged-iron bar with active formula sigils & collapse latch */}
      <div className="sanc-rack-head">
        <span className="sanc-rack-title">Relikviář</span>
        <div className="sanc-rack-head-right">
          {badges.length > 0 && (
            <span className="sanc-sigil-line" aria-label="Aktivní účinky">
              {badges.map((b, i) => (
                <React.Fragment key={b.id}>
                  {i > 0 && <span className="sanc-sigil-sep" aria-hidden="true">·</span>}
                  <span className="sanc-sigil" data-tone={b.tone}>
                    {b.label} <b>{b.detail}</b>
                  </span>
                </React.Fragment>
              ))}
            </span>
          )}
          {onCollapseDock && (
            <button
              type="button"
              className="sanc-chain-latch"
              data-testid="collapse-desktop-hud"
              title="Zasunout pravý panel (zůstanou jen portréty v 3D okně) [H]"
              aria-label="Zasunout pravý HUD panel"
              onClick={onCollapseDock}
            >
              <PanelRightClose size={13} strokeWidth={2} />
              <kbd>H</kbd>
            </button>
          )}
        </div>
      </div>

      {/* Physical 3D Carved Sandstone Shrine with 3 Recessed Alcoves */}
      <div className="sanc-shrine">
        <img
          src={baySrc}
          alt=""
          aria-hidden="true"
          className="sanc-shrine-bg pixelated"
          draggable={false}
        />

        {/* Ambient torchlight / spell light wash reacting dynamically over the stone relief */}
        <div
          className="sanc-shrine-light"
          data-spell={mood.primarySpell ?? undefined}
          data-hazard={mood.hazard ?? undefined}
          aria-hidden="true"
        />

        {/* LEFT NICHE: Living Pixel-Art Alchemical Health Flask (Zdraví) */}
        <button
          type="button"
          className="sanc-niche sanc-niche-hp"
          data-kind="health"
          data-critical={health.critical ? 'true' : undefined}
          data-guarding={health.guarding ? 'true' : undefined}
          key={health.hitFxId ? `hp-hit-${health.hitFxId}` : 'hp-steady'}
          onClick={() => onOpenBook('gear', 'player')}
          title={`Zdraví družiny · ${game.party.player.name} ${health.playerHp}/${health.playerMaxHp}, ${game.party.havel.name} ${health.havelHp}/${health.havelMaxHp} (otevřít výbavu)`}
          aria-label={`Zdraví družiny ${Math.round(health.ratio * 100)} procent`}
        >
          <span className="sanc-flask-stage">
            <span className="sanc-flask-glow sanc-flask-glow-hp" aria-hidden="true" />
            <span className="sanc-flask-pose sanc-flask-pose-hp">
              <img
                src={SANC_ART.flaskHpEmpty}
                alt=""
                aria-hidden="true"
                className="sanc-flask-img sanc-flask-base pixelated"
                draggable={false}
              />
              <img
                src={SANC_ART.flaskHp}
                alt=""
                aria-hidden="true"
                className="sanc-flask-img sanc-flask-fill pixelated"
                style={{ clipPath: `inset(${hpTopClip}% 0 0 0)` }}
                draggable={false}
              />
            </span>
            {/* Living glowing pixel meniscus line right across the live HP surface */}
            {health.ratio > 0.04 && (
              <span
                className="sanc-flask-meniscus sanc-meniscus-hp"
                style={{ top: `${hpTopClip}%` }}
                aria-hidden="true"
              />
            )}
          </span>
          {/* Twin hero vitality pips carved into the stone sill */}
          <span className="sanc-sill-pips" aria-hidden="true">
            <span className="sanc-pip-track">
              <i style={{ width: `${Math.round(health.playerRatio * 100)}%` }} data-low={health.playerRatio <= 0.35 ? 'true' : undefined} />
            </span>
            <span className="sanc-pip-track">
              <i style={{ width: `${Math.round(health.havelRatio * 100)}%` }} data-low={health.havelRatio <= 0.35 ? 'true' : undefined} />
            </span>
          </span>
          <span className="sanc-niche-readout">
            <strong>Zdraví</strong>
            <b className="font-mono-num">{health.playerHp}/{health.havelHp}</b>
          </span>
        </button>

        {/* CENTER BASIN: UU2-Inspired Forged 3D Pixel-Art Brass Compass */}
        <button
          type="button"
          className="sanc-compass-well"
          data-testid="sanctuary-compass"
          data-gem={compassGem}
          onClick={onCompassClick}
          title={`${compassGemLabel} · Kliknutím přepneš mapu podzemí`}
          aria-label={`Kompas: ${compassGemLabel}. Otevřít nebo sbalit mapu`}
        >
          {/* Engraved Czech cardinal letters anchored on the hammered iron bezel */}
          <span className="sanc-bezel-mark sanc-bezel-n" aria-hidden="true">S</span>
          <span className="sanc-bezel-mark sanc-bezel-e" aria-hidden="true">V</span>
          <span className="sanc-bezel-mark sanc-bezel-s" aria-hidden="true">J</span>
          <span className="sanc-bezel-mark sanc-bezel-w" aria-hidden="true">Z</span>

          {/* Rotating 3D Pixel-Art Brass Needle with physical drop shadow inside the stone well */}
          <span className="sanc-needle-pivot" aria-hidden="true">
            <img
              src={needleSrc}
              alt=""
              className="sanc-needle-img pixelated"
              draggable={false}
            />
          </span>

          {/* Faceted Central Gemstone reacting to safety / spells / combat / gas */}
          <span
            className="sanc-cabochon"
            style={{
              background: `radial-gradient(circle at 36% 32%, ${gem.core} 0%, ${gem.mid} 45%, ${gem.edge} 100%)`,
              boxShadow: `0 0 8px ${gem.glow}, inset 0 -2px 3px rgba(0,0,0,0.65), 0 2px 4px rgba(0,0,0,0.9)`,
            }}
            aria-hidden="true"
          />
          <span className="sanc-compass-caption">{compassGemLabel}</span>
        </button>

        {/* RIGHT NICHE: Living Pixel-Art Alchemical Calm / Dread Flask (Klid / Bázeň) */}
        <button
          type="button"
          className="sanc-niche sanc-niche-calm"
          data-kind="calm"
          data-cracked={calm.cracked ? 'true' : undefined}
          data-spell={calm.spellGlow ?? undefined}
          onClick={() => onOpenBook('bag')}
          title={`Klid / Bázeň: ${calm.value}% · ${calm.label}${calm.spellGlow ? ` · aktivní formule (${calm.spellGlow})` : ''}`}
          aria-label={`Klid a bázeň ${calm.value} procent, ${calm.label}`}
        >
          <span className="sanc-flask-stage">
            <span className="sanc-flask-glow sanc-flask-glow-calm" aria-hidden="true" />
            <span className="sanc-flask-pose sanc-flask-pose-calm">
              <img
                src={SANC_ART.flaskCalmEmpty}
                alt=""
                aria-hidden="true"
                className="sanc-flask-img sanc-flask-base pixelated"
                draggable={false}
              />
              <img
                src={SANC_ART.flaskCalm}
                alt=""
                aria-hidden="true"
                className="sanc-flask-img sanc-flask-fill sanc-flask-calm-tint pixelated"
                style={{ clipPath: `inset(${calmTopClip}% 0 0 0)` }}
                draggable={false}
              />
            </span>
            {calm.ratio > 0.04 && (
              <span
                className="sanc-flask-meniscus sanc-meniscus-calm"
                style={{ top: `${calmTopClip}%` }}
                aria-hidden="true"
              />
            )}
          </span>
          <span className="sanc-niche-readout">
            <strong>{calm.cracked ? 'Bázeň' : 'Klid'}</strong>
            <b className="font-mono-num">{calm.value}%</b>
          </span>
        </button>
      </div>

      {/* Forged iron & dark-oak torch / hearth rail beneath the stone shrine */}
      <button
        type="button"
        className="sanc-torch-rail"
        data-flame={torchFlame}
        disabled={!hasHandTorch}
        onClick={hasHandTorch ? onTorchView : undefined}
        title={hasHandTorch ? `Louč v ruce: ${TORCH_VIEW_LABELS[torchView]}. Přepnout [L]` : torchSummary}
      >
        <span className="sanc-torch-icon" aria-hidden="true">
          <Flame size={13} strokeWidth={2.2} />
        </span>
        <span className="sanc-torch-text">{torchSummary}</span>
        <span className="sanc-torch-bar" aria-hidden="true">
          <i style={{ width: `${torchPercent}%` }} />
        </span>
        <b className="font-mono-num sanc-torch-pct">{torchPercent}%</b>
      </button>
    </div>
  );
};

interface SanctuaryViewportCrestProps {
  mood: UiMoodSnapshot;
  tacticalPaused?: boolean;
}

/**
 * Spell & hazard lighting glaze layered subtly on top of the 9-slice carved stone viewport frame.
 * Pure pointer-events-none CSS chiaroscuro (zero blur over WebGL).
 */
export const SanctuaryViewportCrest: React.FC<SanctuaryViewportCrestProps> = ({
  mood,
  tacticalPaused = false,
}) => {
  return (
    <div
      className="sanc-viewport-glaze"
      data-testid="sanctuary-viewport-crest"
      data-spell={mood.primarySpell ?? undefined}
      data-hazard={mood.hazard ?? undefined}
      data-paused={tacticalPaused ? 'true' : undefined}
      aria-hidden="true"
    />
  );
};
