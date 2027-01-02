import React from 'react';
import type { GameState } from '../game/types';
import { computeCatSensoryReadout } from '../game/uiMood';

const CAT_EYE_SPRITE = new URL('../assets/subterraneum/ui/sanctuary-cat-eye.png', import.meta.url).href;

interface CatEmbodimentHudProps {
  /** Seconds left in the cat's body. */
  soulLeft: number;
  /** Relative radian angle of an off-screen threat (right is positive), or null. */
  warn: number | null;
  /** Current authoritative GameState for feline scent/sound/cat-hole sensory cues. */
  state?: GameState;
  /** Pointer/tap handlers matching CatHud's [8] return-to-body trigger. */
  pressHandlers: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerUp: () => void;
    onPointerCancel: () => void;
    onPointerLeave: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
  };
  onStopPropagation: (e: React.SyntheticEvent) => void;
}

const MAX_SOUL_SECONDS = 24;

/**
 * Distinct non-human Entity Embodiment UI for Black Cat (Felis).
 * Uses realistic 3D pixel-art feline eye emblem, whisker directional predator/scent cues,
 * and an organic amber tether countdown while receding human party chrome.
 */
export const CatEmbodimentHud: React.FC<CatEmbodimentHudProps> = ({
  soulLeft,
  warn,
  state,
  pressHandlers,
  onStopPropagation,
}) => {
  const senses = state ? computeCatSensoryReadout(state) : null;
  // the author in the Admin Cella has no clock (docs/VTELENI.md)
  const endless = !Number.isFinite(soulLeft);
  const seconds = Math.max(0, Math.ceil(soulLeft));
  const tetherRatio = endless ? 1 : Math.max(0, Math.min(1, soulLeft / MAX_SOUL_SECONDS));
  const ringCircumference = 2 * Math.PI * 22;
  const ringOffset = ringCircumference * (1 - tetherRatio);
  const fading = soulLeft <= 4.5;

  const warnSide =
    warn === null ? null : Math.abs(warn) > 2.2 ? 'back' : warn > 0 ? 'right' : 'left';

  const senseFragments: string[] = ['Očima kočky'];
  if (senses?.gasNear) senseFragments.push('cítí zátuch');
  if (senses?.catHoleNear) senseFragments.push('průlez ve zdi');
  if (senses && senses.threatsNearby > 0) {
    senseFragments.push(
      senses.nearestThreatDist !== null && senses.nearestThreatDist <= 2.8
        ? 'blízký pohyb'
        : 'kroky v chodbě'
    );
  } else {
    senseFragments.push('bez rukou · tichý krok');
  }

  return (
    <div
      className="cat-embody"
      data-testid="cat-soul"
      data-fading={fading ? 'true' : undefined}
      data-gas-near={senses?.gasNear ? 'true' : undefined}
      onClick={onStopPropagation}
    >
      {/* Feline golden-amber nocturnal ocular framing (pointer-events-none, zero blur) */}
      <div className="cat-embody-vignette" aria-hidden="true" />

      {/* Top-center feline sensory whisper with pixel-art golden eye */}
      <div className="cat-embody-sense" role="status" aria-live="polite">
        <img
          src={CAT_EYE_SPRITE}
          alt=""
          aria-hidden="true"
          className="cat-embody-eye-sprite pixelated"
          draggable={false}
        />
        <span>{senseFragments.join(' · ')}</span>
      </div>

      {/* Directional whisker / ear-twitch threat arcs when something hunts off-screen */}
      {warnSide && (
        <div
          className="cat-embody-whisker"
          data-side={warnSide}
          role="status"
          aria-label={
            warnSide === 'back'
              ? 'Pohyb za zády'
              : warnSide === 'left'
                ? 'Pohyb vlevo'
                : 'Pohyb vpravo'
          }
        >
          <svg viewBox="0 0 64 42" aria-hidden="true">
            <path d="M6 12 Q32 4 58 12" fill="none" stroke="#f0b144" strokeWidth="2" strokeLinecap="round" opacity="0.92" />
            <path d="M10 21 Q32 14 54 21" fill="none" stroke="#e49b31" strokeWidth="1.5" strokeLinecap="round" opacity="0.74" />
            <path d="M16 30 Q32 24 48 30" fill="none" stroke="#c87d22" strokeWidth="1.2" strokeLinecap="round" opacity="0.54" />
          </svg>
        </div>
      )}

      {/* Bottom-center physical pixel-art feline iris tether ring + [8] return-to-body trigger */}
      <button
        type="button"
        className="cat-embody-return"
        {...pressHandlers}
        aria-label="Zpět do svého těla"
      >
        <span className="cat-embody-ring" aria-hidden="true">
          <img
            src={CAT_EYE_SPRITE}
            alt=""
            className="cat-embody-ring-eye pixelated"
            draggable={false}
          />
          <svg viewBox="0 0 52 52">
            <circle cx="26" cy="26" r="23" fill="none" stroke="#3c2912" strokeWidth="2.5" />
            <circle
              cx="26"
              cy="26"
              r="23"
              fill="none"
              stroke={fading ? '#f2784b' : '#f2b144'}
              strokeWidth="3"
              strokeLinecap="square"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 26 26)"
            />
          </svg>
          <b className="font-mono-num">{endless ? '∞' : `${seconds} s`}</b>
        </span>
        <span className="cat-embody-return-copy">
          <strong>Zpět do těla</strong>
          <small>Tělo čeká na místě</small>
        </span>
        <kbd>8</kbd>
      </button>
    </div>
  );
};
