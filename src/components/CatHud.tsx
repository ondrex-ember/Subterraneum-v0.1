import React from 'react';
import type { CatOffer } from '../game/catPowers';

export interface CatHudSnapshot {
  tap: CatOffer | null;
  hold: CatOffer | null;
  become: CatOffer | null;
  /** Where somebody hunts from out of view, relative to the view in radians; right is positive. */
  warn: number | null;
  /** Seconds left in her body; null while the scribe is in his own. */
  soulLeft: number | null;
}
interface CatHudProps {
  hud: CatHudSnapshot;
  onPress: (down: boolean) => void;
  onBecome: () => void;
}

/** Felis in the real-time view: one button that names what fits, her warning at the edge, and the way back from her body. */
export const CatHud: React.FC<CatHudProps> = ({ hud, onPress, onBecome }) => {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const press = {
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      if (e.button === 0) onPress(true);
    },
    onPointerUp: () => onPress(false),
    onPointerCancel: () => onPress(false),
    onPointerLeave: () => onPress(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  if (hud.soulLeft !== null)
    return (
      <div className="cat-soul" data-testid="cat-soul" onClick={stop}>
        <div className="cat-soul-edge" aria-hidden="true" />
        <button type="button" {...press} aria-label="Zpět do svého těla">
          <b>{Math.ceil(hud.soulLeft)} s</b>
          <span>Zpět do těla</span>
          <kbd>8</kbd>
        </button>
      </div>
    );
  const tap = hud.tap;
  const side = hud.warn === null ? null : Math.abs(hud.warn) > 2.2 ? 'back' : hud.warn > 0 ? 'right' : 'left';
  return (
    <>
      {side && (
        <div className="cat-warn" data-side={side} data-testid="cat-warn" role="status" aria-label={side === 'back' ? 'Nepřítel za tebou' : side === 'left' ? 'Nepřítel vlevo' : 'Nepřítel vpravo'}>
          <svg viewBox="0 0 48 30" aria-hidden="true">
            <path d="M2 15 Q24 -7 46 15 Q24 37 2 15Z" fill="#1a130b" stroke="#c5a059" strokeWidth="1.5" />
            <circle cx="24" cy="15" r="9.5" fill="#e0a13c" />
            <path d="M24 5.5 Q28 15 24 24.5 Q20 15 24 5.5Z" fill="#120d0a" />
          </svg>
        </div>
      )}
      {tap && (
        <div className="cat-ask" onClick={stop}>
          <button type="button" {...press} data-testid="cat-ask" data-ready={tap.ready || undefined} title={tap.why ?? tap.hint} aria-label={`Požádat kočku: ${tap.label}`}>
            <i aria-hidden="true" style={{ width: tap.cooldown > 0.05 ? `${Math.max(0, 100 - (tap.cooldown / 35) * 100)}%` : '100%' }} />
            <span>{tap.cooldown > 0.05 ? `${tap.label} · ${Math.ceil(tap.cooldown)} s` : tap.label}</span>
            <kbd>8</kbd>
            {hud.hold?.ready && <small>drž: {hud.hold.label.toLocaleLowerCase('cs')}</small>}
          </button>
          {hud.become && !hud.become.why && (
            <button type="button" data-testid="cat-become" data-ready={hud.become.ready || undefined} title={hud.become.hint} onPointerDown={stop} onClick={onBecome}>
              <span>{hud.become.cooldown > 0.05 ? `${hud.become.label} · ${Math.ceil(hud.become.cooldown)} s` : hud.become.label}</span>
              <kbd>9</kbd>
            </button>
          )}
        </div>
      )}
    </>
  );
};
