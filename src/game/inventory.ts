import { GEAR_SLOTS, GearSlot, isGear, ITEM_IDS, itemDef, ItemId } from './itemCatalog';
import type { GameState, PartyMember } from './types';

/** Pure bag and gear arithmetic. All functions change the given (already cloned) state. */
export const BAG_PLACES = 12;
export const QUICK_SLOTS = 2;

export const bagCount = (state: Pick<GameState, 'bag'>, id: ItemId): number => state.bag[id] ?? 0;

const placesFor = (id: ItemId, amount: number): number => {
  const { stack } = itemDef(id);
  return stack === 0 ? 0 : Math.ceil(amount / stack);
};

/** Everything the party has on it: bag + worn gear. */
export function carriedItems(state: Pick<GameState, 'bag' | 'party'>): Partial<Record<ItemId, number>> {
  const all = { ...state.bag };
  for (const m of [state.party.player, state.party.havel]) {
    for (const slot of GEAR_SLOTS) {
      const id = m.gear[slot];
      if (id) all[id] = (all[id] ?? 0) + 1;
    }
  }
  return all;
}

export const bagPlacesUsed = (state: Pick<GameState, 'bag'>): number =>
  ITEM_IDS.reduce((sum, id) => sum + placesFor(id, bagCount(state, id)), 0);

export function fitsInBag(state: Pick<GameState, 'bag'>, items: { item: ItemId | 'grose'; amount: number }[]): boolean {
  const bag = { ...state.bag };
  for (const { item, amount } of items) if (item !== 'grose') bag[item] = (bag[item] ?? 0) + amount;
  return bagPlacesUsed({ bag }) <= BAG_PLACES;
}

export function changeBag(state: Pick<GameState, 'bag'>, id: ItemId, delta: number): void {
  const n = bagCount(state, id) + delta;
  if (n > 0) state.bag[id] = n;
  else delete state.bag[id];
}

/** AC and stats shown and used everywhere = the member's own values + worn gear. */
export function refreshMember(m: PartyMember): void {
  m.ac = m.base.ac;
  m.stats = { ...m.base.stats };
  for (const slot of GEAR_SLOTS) {
    const id = m.gear[slot];
    if (!id) continue;
    m.ac += itemDef(id).ac ?? 0;
    m.stats.vul += itemDef(id).vul ?? 0;
  }
}

export const canWear = (m: PartyMember, id: ItemId): boolean =>
  isGear(id) && (itemDef(id).wearers ?? []).includes(m.id);

/** What the member would have with the item on (or with the slot empty). For the comparison in the book. */
export function previewGear(m: PartyMember, slot: GearSlot, id: ItemId | null): PartyMember {
  const copy: PartyMember = { ...m, gear: { ...m.gear, [slot]: id } };
  refreshMember(copy);
  return copy;
}
