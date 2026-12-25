import { carriedItems } from './inventory';
import { ITEM_IDS, ItemId } from './itemCatalog';
import type { EndOutcome, GameState } from './types';

/** The most antimony one expedition may hold and bring out. */
export const ANTIMONY_LIMIT = 2;

export interface ExpeditionResult {
  v: 1;
  expeditionId: string;
  seed: number;
  outcome: EndOutcome;
  /** Difference against the start: + found, - used up. A defeat loses everything found. */
  items: Partial<Record<ItemId, number>>;
  grose: number;
  /** Days the mercenary spends in the Infirmarium. 0 = unhurt. */
  injuryDays: number;
}

/** Facts only. What a defeat costs the Scribe is decided by Scriptorium from `outcome`. */
export function buildExpeditionResult(state: GameState): ExpeditionResult {
  const now = carriedItems(state);
  const items: ExpeditionResult['items'] = {};
  const kept = (delta: number) => (state.outcome === 'defeat' ? Math.min(delta, 0) : delta);
  for (const id of ITEM_IDS) {
    let delta = kept((now[id] ?? 0) - (state.startedWith.items[id] ?? 0));
    if (id === 'antimony') delta = Math.min(delta, ANTIMONY_LIMIT);
    if (delta !== 0) items[id] = delta;
  }
  return {
    v: 1,
    expeditionId: state.expeditionId,
    seed: state.seed,
    outcome: state.outcome,
    items,
    grose: kept(state.grose - state.startedWith.grose),
    injuryDays: state.injuryDays,
  };
}
