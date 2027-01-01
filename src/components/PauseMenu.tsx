import { useState } from 'react';
import type { DungeonAudio } from '../game/audio';
import type { AudioSettings } from '../game/audio/catalog';
import type { ControlSettings } from '../game/freeLook';
import type { GameState } from '../game/types';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { ControlSettingsPanel } from './ControlSettingsPanel';
import { MusicPlayer } from './MusicPlayer';
import { SaveFilePanel } from './SaveFilePanel';
import './PauseMenu.css';

const TABS = [
  ['play', 'Hra'],
  ['controls', 'Ovládání'],
  ['look', 'Vzhled'],
  ['sound', 'Zvuk'],
  ['save', 'Uložení'],
] as const;
type Tab = (typeof TABS)[number][0];
/** The window opens where it was left, until the page is loaded again. */
let lastTab: Tab = 'play';

interface Props {
  place: string;
  state: GameState;
  controls: ControlSettings;
  onControls: (settings: ControlSettings) => void;
  audio: DungeonAudio;
  sound: AudioSettings;
  onSound: (settings: AudioSettings) => void;
  onUnlock: () => void;
  /** The cave workshop writes no file. */
  showSave: boolean;
  /** Sent out by Scriptorium: no restart, no new run, no loading of another game. */
  linked: boolean;
  /** Given inside the Admin Cella: the way back, and no new run or file over the pocket. */
  onLeaveAdmin?: () => void;
  onLoaded: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNewRun: () => void;
  onTitle: () => void;
}

/** The pause window: tabs on the side where there is room, on top on a narrow screen. */
export function PauseMenu(p: Props) {
  const [tab, setTab] = useState<Tab>(lastTab);
  const open = (next: Tab) => { lastTab = next; setTab(next); };
  return (
    <div className="pm-shade fixed inset-0 z-50 flex items-center justify-center bg-black/75">
      <div className="ap05-dialog musica-pause-dialog pm-window" data-tab={tab} data-testid="pause-menu" role="dialog" aria-modal="true" aria-label="Pozastaveno">
        <div className="pm-head">
          <h2 className="font-display">Pozastaveno</h2>
          <p>
            {p.place} · Kroků: <span className="font-mono-num">{p.state.steps}</span> · Tajemství:{' '}
            <span className="font-mono-num">{p.state.secretsFound}/{p.state.totalSecrets}</span>
          </p>
        </div>

        <div className="pm-main">
          <div className="pm-tabs" role="tablist" aria-label="Nastavení">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" id={`pm-tab-${id}`} aria-selected={tab === id} aria-controls="pm-body" data-testid={`pm-tab-${id}`} onClick={() => open(id)}>
                {label}
              </button>
            ))}
          </div>
          {/* The key starts every tab at its top */}
          <div key={tab} className="pm-body" id="pm-body" role="tabpanel" aria-labelledby={`pm-tab-${tab}`}>
            {(tab === 'play' || tab === 'controls' || tab === 'look') && (
              <ControlSettingsPanel settings={p.controls} onChange={p.onControls} section={tab} />
            )}
            {tab === 'sound' && (<>
              <MusicPlayer audio={p.audio} settings={p.sound} onChange={p.onSound} onUnlock={p.onUnlock} />
              <AudioSettingsPanel settings={p.sound} onChange={p.onSound} musicConfigured={p.audio.musicConfigured} />
            </>)}
            {tab === 'save' && (p.showSave
              ? <SaveFilePanel place="pause" state={p.state} canLoad={!p.linked && !p.onLeaveAdmin} onLoaded={p.onLoaded} />
              : <p className="pm-note">V tomto režimu se hra do souboru neukládá.</p>)}
          </div>
        </div>

        <div className="pm-foot" data-linked={p.linked || undefined} data-admin={p.onLeaveAdmin ? true : undefined}>
          <button type="button" className="pm-go font-display" onClick={p.onResume}>Pokračovat</button>
          {!p.linked && (<>
            {p.onLeaveAdmin
              ? <button type="button" className="pm-more pm-leave" data-testid="pause-admin-leave" onClick={p.onLeaveAdmin}>Zpět do hry</button>
              : <>
                <button type="button" className="pm-more" onClick={p.onRestart}>Restartovat stejnou mapu</button>
                <button type="button" className="pm-more" onClick={p.onNewRun}>Nová výprava (nová žíla)</button>
              </>}
            <button type="button" className="pm-more" onClick={p.onTitle}>Zpět na úvod</button>
          </>)}
        </div>
      </div>
    </div>
  );
}
