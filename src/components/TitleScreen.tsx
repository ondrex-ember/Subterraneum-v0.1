import React, { useState } from 'react';
import { ArrowRight, BookOpen, Dices } from 'lucide-react';
import { ItemIcon } from './ItemIcon';
import titleBg from '../assets/subterraneum/interface/title-key-art.jpg';

interface TitleScreenProps {
  seed: number;
  canContinue: boolean;
  onContinue: () => void;
  onStart: () => void;
  onMonastery: () => void;
  onRerollSeed: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ seed, canContinue, onContinue, onStart, onMonastery, onRerollSeed }) => {
  // A new run overwrites the saved one, so it takes a second press
  const [confirming, setConfirming] = useState<'start' | 'monastery' | null>(null);
  const begin = (kind: 'start' | 'monastery', run: () => void) => () => {
    if (canContinue && confirming !== kind) setConfirming(kind);
    else run();
  };
  const overwrite = 'Přepsat uloženou výpravu?';
  return (
    <main className="ap05-title">
      <img className="ap05-title-art" src={titleBg} alt="" draggable={false}/>
      <div className="ap05-title-shade" aria-hidden="true"/>
      <div className="ap05-title-frame" aria-hidden="true"/>
      <div className="ap05-title-content">
        <header className="ap05-title-header">
          <div className="ap05-brand"><BookOpen strokeWidth={1.4} size={22}/> Scriptorium</div>
          <div className="ap05-title-place">Olomouc · L. P. 1465</div>
        </header>
        <section className="ap05-title-lockup">
          <p className="ap05-title-latin">Monasterium Sancti Carbunculi</p>
          <h1>Subterraneum</h1>
          <div className="ap05-title-rule"><span/><i/><span/></div>
          <p className="ap05-title-intro">Pod klášterem se skrývají staré chodby. Vezmi louč, vydej se s Hanušem do hlubin a odhal, co zde zanechaly minulé věky.</p>
          <div className="ap05-title-actions">
            {canContinue && (
              <button type="button" className="ap05-title-start" data-continue="true" onClick={onContinue}>
                <ItemIcon name="chronicle"/><span>Pokračovat ve výpravě</span><ArrowRight size={17} strokeWidth={1.6}/>
              </button>
            )}
            <button type="button" className="ap05-title-start" data-start="true" onClick={begin('start', onStart)}>
              <ItemIcon name="torch"/><span>{confirming === 'start' ? overwrite : canContinue ? 'Nová výprava' : 'Vstoupit do podzemí'}</span><ArrowRight size={17} strokeWidth={1.6}/>
            </button>
            <button type="button" className="ap05-title-start fc08-title-monastery" data-monastery="true" onClick={begin('monastery', onMonastery)}>
              <ItemIcon name="chronicle"/><span>{confirming === 'monastery' ? overwrite : 'Navštívit Foculus a kuchyni'}</span><ArrowRight size={17} strokeWidth={1.6}/>
            </button>
            <button type="button" className="ap05-title-seed" onClick={onRerollSeed} aria-label={'Vygenerovat novou žílu, aktuální '+seed}>
              <Dices size={17} strokeWidth={1.5}/><span>Nová žíla</span><b>#{seed}</b>
            </button>
          </div>
        </section>
        <footer className="ap05-title-footer">
          <div className="ap05-title-controls"><span><kbd>W</kbd> <kbd>S</kbd> Pohyb</span><span><kbd>Q</kbd> <kbd>E</kbd> Otočení</span><span><kbd>F</kbd> Interakce</span><span><kbd>T</kbd> Louč</span><span><kbd>I</kbd> Batoh</span><span><kbd>Esc</kbd> Pauza</span></div>
          <span className="ap05-title-version">Foculus · v0.8.2</span>
        </footer>
      </div>
    </main>
  );
};
