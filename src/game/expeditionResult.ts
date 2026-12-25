import { carriedItems } from './inventory';
import { ITEM_IDS, ItemId } from './itemCatalog';
import type { EndOutcome, GameState } from './types';

/** The most antimony one expedition may bring out, whatever the map holds. */
export const ANTIMONY_LIMIT = 4;

export interface ExpeditionResult {
  v: 1;
  expeditionId: string;
  seed: number;
  outcome: EndOutcome;
  /** Difference against the start: + found, - used up. */
  items: Partial<Record<ItemId, number>>;
  grose: number;
  /** Days the mercenary spends in the Infirmarium. 0 = unhurt. */
  injuryDays: number;
}

/** Facts only. What a defeat costs the Scribe is decided by Scriptorium from `outcome`. */
export function buildExpeditionResult(state: GameState): ExpeditionResult {
  const now = carriedItems(state);
  const items: ExpeditionResult['items'] = {};
  for (const id of ITEM_IDS) {
    let delta = (now[id] ?? 0) - (state.startedWith.items[id] ?? 0);
    if (id === 'antimony') delta = Math.min(delta, ANTIMONY_LIMIT);
    if (delta !== 0) items[id] = delta;
  }
  return {
    v: 1,
    expeditionId: state.expeditionId,
    seed: state.seed,
    outcome: state.outcome,
    items,
    grose: state.grose - state.startedWith.grose,
    injuryDays: state.injuryDays,
  };
}
