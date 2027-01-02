import { useState } from 'react';
import { X } from 'lucide-react';
import { enemyPortrait } from '../game/authoredEnemies';
import { getIntelligenceProfile } from '../game/dndRules';
import { ENEMY_SPECIES, speciesOf, speciesOfEnemy, speciesStrength, type SpeciesId } from '../game/enemyCatalog';
import { isCaged } from '../game/enemyCrates';
import type { EnemyDamageTrait, GameState } from '../game/types';
import { knownSpells } from '../game/spells';

const TRAITS: Record<EnemyDamageTrait, string> = { steel: 'ocel', silver: 'stříbro', fire: 'oheň', sacred: 'modlitba' };
const KINDS = { beast: 'zvíře', humanoid: 'člověk', undead: 'neživý' } as const;

function Figure({ id, size }: { id: SpeciesId; size: 'mark' | 'plate' }) {
  const src = enemyPortrait(id);
  return (
    <span className={`bst-figure bst-${size}`} aria-hidden="true">
      {src ? (
        <img src={src} alt="" draggable={false} />
      ) : (
        <svg viewBox="0 0 40 30" fill="none" stroke="currentColor" strokeWidth={id === 'spider_mother' ? 2.2 : 1.6} strokeLinecap="round">
          <path d="M16 14 6 5 2 13M16 16 5 15 1 23M17 18 8 24 7 29M24 14l10-9 4 8M24 16l11-1 4 8M23 18l9 6 1 5" />
          <ellipse cx="20" cy={id === 'spider_mother' ? 20 : 18} rx={id === 'spider_mother' ? 7 : 4.5} ry={id === 'spider_mother' ? 8 : 5} fill="currentColor" />
          <circle cx="20" cy="10.5" r="3.4" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}

/** Liber bestiarum on the lectern of the Bestiary: every species of the catalog with the numbers the game really uses. */
export function BestiaryBook({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [id, setId] = useState<SpeciesId>(ENEMY_SPECIES[0]);
  const s = speciesStrength(id);
  const inCage = state.enemies.find((e) => e.caged && speciesOfEnemy(e).id === id);
  const cage = id==='stone_giant'?'Žije jen ve vysokých dómech Průlomu, do klece se nevejde.':!inCage ? undefined : inCage.defeated ? 'Klec je prázdná.' : isCaged(state, inCage) ? 'Sedí v kleci v tomhle sále.' : 'Klec je otevřená!';
  const names = (list: EnemyDamageTrait[]) => (list.length ? list.map((t) => TRAITS[t]).join(', ') : 'žádná');
  return (
    <div className="pb09-scrim bst-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pb09-book bst-book" role="dialog" aria-modal="true" aria-label="Kniha zvířat" data-testid="bestiary-book">
        <header>
          <h3>Liber bestiarum</h3>
          <button type="button" className="pb09-close" onClick={onClose} aria-label="Zavřít knihu"><X size={18} /></button>
        </header>
        <div className="bst-spread">
          <nav aria-label="Druhy">
            {ENEMY_SPECIES.map((k) => (
              <button key={k} type="button" aria-pressed={k === id} onClick={() => setId(k)}>
                <Figure id={k} size="mark" />
                <span>{speciesOf(k).label}</span>
              </button>
            ))}
          </nav>
          <article className="pb09-body" key={id}>
            <Figure id={id} size="plate" />
            <h2>{speciesOf(id).label}</h2>
            <p className="bst-kind">{KINDS[s.dnd.archetype]} · {getIntelligenceProfile(s.dnd.abilities.int).label}</p>
            <p>{speciesOf(id).lore}</p>
            <div className="pb09-vitals">
              <span>Zdraví<b>{s.hp}</b></span>
              <span>AC<b>{s.ac}</b></span>
              <span>Útok<b>+{s.atkBonus}</b></span>
              <span>Zkušenosti<b>{s.xpReward}</b></span>
            </div>
            <h4>Útoky</h4>
            <ul className="pb09-effects">
              {s.intents.map((i) => <li key={i.label}>{i.label}: {i.damageRange[0]}–{i.damageRange[1]} HP{i.disruptable ? ' · jde přerušit' : ''}</li>)}
            </ul>
            <p className="bst-traits">Slabina: <b>{names(s.dnd.vulnerabilities)}</b><br />Odolnost: <b>{names(s.dnd.resistances)}</b></p>
            {cage && <p className="pb09-muted">{cage}</p>}
            {id==='giant_fly' && <p className="pb09-muted">{inCage?'Klec v jižním křídle, za pravou mříží u knihy. Další mouchy žijí ve 2. patře.':'Žije v Zatopené kryptě (2. patro).'}{knownSpells(state).includes('musca')&&' Formule Musca funguje mimo boj.'}</p>}
          </article>
        </div>
      </div>
    </div>
  );
}
