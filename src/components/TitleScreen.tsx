import React, { useEffect, useState } from 'react';
import { ArrowRight, Dices, Flame, Volume1, Volume2, VolumeX } from 'lucide-react';
import scriptoriumLogo from '../assets/subterraneum/interface/scriptorium-logo.png';
import { ItemIcon } from './ItemIcon';
import { TitleTorchBackdrop } from './TitleTorchBackdrop';

interface TitleScreenProps {
  seed: number;
  canContinue: boolean;
  muted: boolean;
  audioActive: boolean;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onContinue: () => void;
  onStart: () => void;
  onMonastery: () => void;
  onRerollSeed: () => void;
  musicPlayer:React.ReactNode;
  archive:React.ReactNode;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  seed,
  canContinue,
  muted,
  audioActive,
  onToggleMute,
  onUnlockAudio,
  onContinue,
  onStart,
  onMonastery,
  onRerollSeed,
  musicPlayer,archive,
}) => {
  // A new run overwrites the saved one, so it takes a second press.
  const [confirming, setConfirming] = useState<'start' | 'monastery' | null>(null);

  // Wake crackling torch audio on the first real user gesture if autoplay was deferred.
  useEffect(() => {
    if (muted || audioActive) return;
    const wake = (ev: Event) => {
      const target = ev.target;
      if (target instanceof Element && target.closest('[data-sound-toggle="true"]')) return;
      onUnlockAudio();
    };
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [muted, audioActive, onUnlockAudio]);

  const begin = (kind: 'start' | 'monastery', run: () => void) => () => {
    if (canContinue && confirming !== kind) setConfirming(kind);
    else run();
  };

  const handleSoundClick = () => {
    if (muted) {
      onToggleMute();
    } else if (!audioActive) {
      onUnlockAudio();
    } else {
      onToggleMute();
    }
  };

  const soundOn = !muted && audioActive;
  const soundLabel = muted ? 'Zvuk: Vyp' : audioActive ? 'Zvuk: Zap' : 'Spustit zvuk';
  const soundHint = muted
    ? 'Zapnout praskání pochodní a zvuky hry (M)'
    : audioActive
      ? 'Ztlumit zvuky (M)'
      : 'Spustit praskání pochodní (M)';

  const overwriteShort = 'Přepsat výpravu?';
  const overwriteFull = 'Přepsat uloženou výpravu?';

  return (
    <main className="ap05-title">
      <TitleTorchBackdrop />
      <div className="ap05-title-shade" aria-hidden="true" />
      <div className="ap05-title-frame" aria-hidden="true" />

      <div className="ap05-title-content">
        <header className="ap05-title-header">
          <div className="ap05-brand">
            <img className="ap05-brand-logo" src={scriptoriumLogo} alt="" draggable={false} />
            <span>Scriptorium</span>
          </div>

          <div className="ap05-title-header-right">
            <span className="ap05-title-place">Olomouc · L. P. 1465</span>
            <span className="ap05-title-divider" aria-hidden="true" />
            <button
              type="button"
              className="ap05-title-sound"
              data-sound-toggle="true"
              data-state={muted ? 'muted' : audioActive ? 'on' : 'standby'}
              aria-pressed={soundOn}
              aria-label={soundHint}
              title={soundHint}
              onClick={handleSoundClick}
            >
              {muted ? (
                <VolumeX size={16} strokeWidth={1.7} aria-hidden="true" />
              ) : audioActive ? (
                <Volume2 size={16} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Volume1 size={16} strokeWidth={1.7} aria-hidden="true" />
              )}
              <span>{soundLabel}</span>
            </button>
          </div>
        </header>

        <section className="ap05-title-lockup">
          <p className="ap05-title-latin">Monasterium Sancti Carbunculi</p>
          <h1>Subterraneum</h1>
          <div className="ap05-title-rule" aria-hidden="true">
            <span />
            <i />
            <span />
          </div>
          <p className="ap05-title-intro">
            Pod klášterem se skrývají staré chodby. Vezmi louč, vydej se s Hanušem do hlubin a odhal, co zde zanechaly
            minulé věky.
          </p>

          <div className="ap05-title-actions">
            {canContinue ? (
              <button type="button" className="ap05-title-primary" data-continue="true" onClick={onContinue}>
                <span className="ap05-title-btn-lead">
                  <ItemIcon name="chronicle" />
                  <span>Pokračovat ve výpravě</span>
                </span>
                <ArrowRight size={17} strokeWidth={1.7} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="ap05-title-primary" data-start="true" onClick={onStart}>
                <span className="ap05-title-btn-lead">
                  <ItemIcon name="torch" />
                  <span>Vstoupit do podzemí</span>
                </span>
                <ArrowRight size={17} strokeWidth={1.7} aria-hidden="true" />
              </button>
            )}

            <div className="ap05-title-secondary" data-cols={canContinue ? '2' : '1'}>
              {canContinue && (
                <button
                  type="button"
                  className="ap05-title-btn-secondary"
                  data-start="true"
                  data-confirm={confirming === 'start' ? 'true' : undefined}
                  onClick={begin('start', onStart)}
                >
                  <ItemIcon name="torch" />
                  <span>{confirming === 'start' ? overwriteShort : 'Nová výprava'}</span>
                </button>
              )}

              <button
                type="button"
                className="ap05-title-btn-monastery fc08-title-monastery"
                data-monastery="true"
                data-confirm={confirming === 'monastery' ? 'true' : undefined}
                onClick={begin('monastery', onMonastery)}
              >
                <Flame size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  {confirming === 'monastery'
                    ? canContinue
                      ? overwriteShort
                      : overwriteFull
                    : canContinue
                      ? 'Foculus a kuchyně'
                      : 'Navštívit Foculus a kuchyni'}
                </span>
              </button>
            </div>

            <button
              type="button"
              className="ap05-title-seed"
              onClick={onRerollSeed}
              aria-label={'Vygenerovat novou žílu, aktuální ' + seed}
            >
              <span className="ap05-title-seed-left">
                <Dices size={15} strokeWidth={1.55} aria-hidden="true" />
                <span>Nová žíla</span>
              </span>
              <b>#{seed}</b>
            </button>
          </div>
        </section>

        <footer className="ap05-title-footer">
          <div className="ap05-title-footer-main">
          {musicPlayer}
          <div className="ap05-title-controls">
            <span>
              <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> Pohyb
            </span>
            <span>
              <kbd>LMB</kbd> Úder
            </span>
            <span>
              <kbd>RMB</kbd> Štít
            </span>
            <span>
              <kbd>Space</kbd> Úskok
            </span>
            <span>
              <kbd>1</kbd>–<kbd>3</kbd> Styl
            </span>
            <span>
              <kbd>4</kbd>–<kbd>7</kbd> Písař
            </span>
            <span>
              <kbd>F</kbd> Akce
            </span>
            <span>
              <kbd>Tab</kbd> Takt. pauza
            </span>
          </div>
          </div>
          <div className="ap05-title-footer-meta">{archive}<span className="ap05-title-version">UW2 Real-Time 3D Fork · v0.9.0</span></div>
        </footer>
      </div>
    </main>
  );
};
