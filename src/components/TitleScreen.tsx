import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Dices,
  Flame,
  Moon,
  Sun,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { floorOpen } from '../game/edition';
import { MONASTERY_FLOOR } from '../game/monasteryData';
import scriptoriumLogo from '../assets/subterraneum/interface/scriptorium-logo.png';
import {
  ATMOSPHERE_PRESET_NAMES,
  AtmospherePresetId,
  formatTimePhaseLabel,
  getPresetAtmosphere,
  nextAtmospherePreset,
  nextTimeLabelMode,
  readTimeLabelMode,
  saveTimeLabelMode,
  TimeLabelMode,
  TitleAtmosphere,
} from '../game/titleAtmosphere';
import { ItemIcon } from './ItemIcon';
import { TitleTorchBackdrop } from './TitleTorchBackdrop';
import { APP_VERSION } from '../version';

interface TitleScreenProps {
  liveAtmosphere: TitleAtmosphere;
  seed: number;
  canContinue: boolean;
  muted: boolean;
  audioActive: boolean;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onAtmosphereChange?: (rain: number, wind: number) => void;
  onLightning?: () => void;
  onContinue: () => void;
  onStart: () => void;
  onMonastery: () => void;
  onRerollSeed: () => void;
  musicPlayer: React.ReactNode;
  archive: React.ReactNode;
  /** The worlds behind the Průlom of the saved game. */
  worlds?: React.ReactNode;
  /** Download and upload of the saved game. */
  saveFile?: React.ReactNode;
  /** The way into the Admin Cella: only for the browser that has been inside. */
  onAdmin?: () => void;
  /** Given while in the Admin Cella: the screen then offers only its own saved game and the way back. */
  onLeaveAdmin?: () => void;
}

const TIME_MODE_LABELS: Record<TimeLabelMode, string> = {
  both: 'Obojí (občanský i klášterní čas)',
  canonical: 'Klášterní hodinky',
  everyday: 'Občanský čas',
};

function WeatherGlyph({ atmo }: { atmo: TitleAtmosphere }) {
  const props = { size: 13, strokeWidth: 1.7, 'aria-hidden': true as const };
  if (atmo.weather === 'storm') return <CloudLightning {...props} />;
  if (atmo.weather === 'rain') return <CloudRain {...props} />;
  if (atmo.weather === 'snow') return <CloudSnow {...props} />;
  if (atmo.weather === 'fog') return <CloudFog {...props} />;
  if (atmo.weather === 'cloudy') return <Cloud {...props} />;
  if (atmo.dayPhase === 'night') return <Moon {...props} />;
  return <Sun {...props} />;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  liveAtmosphere,
  seed,
  canContinue,
  muted,
  audioActive,
  onToggleMute,
  onUnlockAudio,
  onAtmosphereChange,
  onLightning,
  onContinue,
  onStart,
  onMonastery,
  onRerollSeed,
  musicPlayer,
  archive,
  worlds,
  saveFile,
  onAdmin,
  onLeaveAdmin,
}) => {
  // A new run overwrites the saved one, so it takes a second press.
  const [confirming, setConfirming] = useState<'start' | 'monastery' | null>(null);
  const [presetId, setPresetId] = useState<AtmospherePresetId>('live');
  const [timeMode, setTimeMode] = useState<TimeLabelMode>(() => readTimeLabelMode());

  const atmosphere = useMemo<TitleAtmosphere>(
    () => (presetId === 'live' ? liveAtmosphere : getPresetAtmosphere(presetId)),
    [presetId, liveAtmosphere]
  );

  useEffect(() => {
    onAtmosphereChange?.(atmosphere.rainIntensity, atmosphere.windIntensity);
  }, [atmosphere.rainIntensity, atmosphere.windIntensity, onAtmosphereChange]);

  const cycleAtmosphere = useCallback(() => {
    setPresetId((cur) => nextAtmospherePreset(cur));
  }, []);

  const cycleTimeMode = useCallback(() => {
    setTimeMode((cur) => {
      const next = nextTimeLabelMode(cur);
      saveTimeLabelMode(next);
      return next;
    });
  }, []);

  // Wake crackling torch & window rain audio on the first real user gesture if autoplay was deferred.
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

  const timePhaseText = formatTimePhaseLabel(atmosphere, timeMode);
  const tempText = atmosphere.temperatureC !== null ? `${atmosphere.temperatureC} °C` : null;
  const isPreview = presetId !== 'live';

  return (
    <main className="ap05-title">
      <TitleTorchBackdrop atmosphere={atmosphere} onLightning={onLightning} />
      <div className="ap05-title-shade" aria-hidden="true" />
      <div className="ap05-title-frame" aria-hidden="true" />

      <div className="ap05-title-content">
        <header className="ap05-title-header">
          <div>
            <div className="ap05-brand">
              <img className="ap05-brand-logo" src={scriptoriumLogo} alt="" draggable={false} />
              <span>Scriptorium</span>
            </div>
            <nav className="ap05-brand-links" aria-label="Scriptorium na webu">
              <a href="https://myscriptorium.cz" target="_blank" rel="noopener" title="Hra Scriptorium (nová záložka)">
                <span className="ap05-brand-link-full">myscriptorium.cz</span>
                <span className="ap05-brand-link-short">Hra</span>
              </a>
              <span aria-hidden="true">·</span>
              <a href="https://blog.myscriptorium.cz" target="_blank" rel="noopener" title="Blog Scriptoria (nová záložka)">
                <span className="ap05-brand-link-full">blog.myscriptorium.cz</span>
                <span className="ap05-brand-link-short">Blog</span>
              </a>
            </nav>
          </div>

          <div className="ap05-title-header-right">
            <div className="ap05-title-place-wrap">
              <div className="ap05-title-place-row">
                <span className="ap05-title-place">Olomouc · L. P. 1465</span>
                <button
                  type="button"
                  className="ap05-title-cross-toggle"
                  data-testid="title-time-mode-toggle"
                  data-mode={timeMode}
                  aria-label={`Přepnout označení denní doby (nyní: ${TIME_MODE_LABELS[timeMode]})`}
                  title={`Přepnout čas na křížku · ${TIME_MODE_LABELS[timeMode]}`}
                  onClick={cycleTimeMode}
                >
                  ✟
                </button>
              </div>
              <button
                type="button"
                className="ap05-title-atmo-btn"
                data-testid="title-atmosphere-cycle"
                data-preview={isPreview ? 'true' : undefined}
                aria-label={`${ATMOSPHERE_PRESET_NAMES[presetId]}: ${timePhaseText}, ${atmosphere.weatherLabel}${tempText ? `, ${tempText}` : ''}. Kliknutím přepneš náhled atmosféry.`}
                title={`${ATMOSPHERE_PRESET_NAMES[presetId]} — kliknutím přepneš náhled počasí a denní doby`}
                onClick={cycleAtmosphere}
              >
                <WeatherGlyph atmo={atmosphere} />
                <span>{timePhaseText}</span>
                <span aria-hidden="true">·</span>
                <span>{atmosphere.weatherLabel}</span>
                {tempText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{tempText}</span>
                  </>
                )}
                {isPreview && <span className="ap05-title-atmo-tag">náhled</span>}
              </button>
            </div>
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
                  <span>{onLeaveAdmin ? 'Pokračovat v Admin Celle' : 'Pokračovat ve výpravě'}</span>
                </span>
                <ArrowRight size={17} strokeWidth={1.7} aria-hidden="true" />
              </button>
            ) : onLeaveAdmin ? null : (
              <button type="button" className="ap05-title-primary" data-start="true" onClick={onStart}>
                <span className="ap05-title-btn-lead">
                  <ItemIcon name="torch" />
                  <span>Vstoupit do podzemí</span>
                </span>
                <ArrowRight size={17} strokeWidth={1.7} aria-hidden="true" />
              </button>
            )}

            {onLeaveAdmin ? (
              <div className="ap05-title-secondary" data-cols="1">
                <button type="button" className="ap05-title-btn-secondary" data-testid="title-admin-leave" onClick={onLeaveAdmin}>
                  <span>Zpět do hry</span>
                </button>
              </div>
            ) : (<>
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

              {floorOpen(MONASTERY_FLOOR)&&<button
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
              </button>}
            </div>

            {worlds}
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
            {onAdmin && (
              <button type="button" className="ap05-title-seed" data-testid="title-admin" onClick={onAdmin}>
                <span className="ap05-title-seed-left">
                  <ItemIcon name="chronicle" />
                  <span>Admin Cella</span>
                </span>
                <ArrowRight size={15} strokeWidth={1.55} aria-hidden="true" />
              </button>
            )}
            {saveFile}
            </>)}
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
          <div className="ap05-title-footer-meta">
            {archive}
            <span className="ap05-title-version">UW2 Real-Time 3D Fork · v{APP_VERSION}</span>
          </div>
        </footer>
      </div>
    </main>
  );
};
