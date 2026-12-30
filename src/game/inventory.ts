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

/** How many of these came from a cabinet in the Cella, and how many are the party's own. */
export const lentCount = (state: Pick<GameState, 'borrowed'>, id: ItemId): number => state.borrowed?.[id] ?? 0;
export const ownCount = (state: Pick<GameState, 'bag' | 'party' | 'borrowed'>, id: ItemId): number =>
  Math.max(0, (carriedItems(state)[id] ?? 0) - lentCount(state, id));

/** One piece out of a cabinet into the bag, and one back. */
export function lend(state: Pick<GameState, 'bag' | 'borrowed'>, id: ItemId): void {
  changeBag(state, id, 1);
  state.borrowed = { ...state.borrowed, [id]: lentCount(state, id) + 1 };
}
export function takeBack(state: Pick<GameState, 'bag' | 'borrowed' | 'slingReady'>, id: ItemId): void {
  changeBag(state, id, -1);
  forgetLent(state, id);
  if (id === 'sling' && !bagCount(state, id)) delete state.slingReady;
}
/** A lent piece that is gone, given back or used up, is owed no longer. Burnt torches are the lent ones first. */
export function forgetLent(state: Pick<GameState, 'borrowed'>, id: ItemId): void {
  const left = lentCount(state, id) - 1;
  if (left > 0) state.borrowed![id] = left;
  else if (left === 0) delete state.borrowed![id];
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

/** Which other slot has to be emptied: a two-handed weapon and something in the other hand cannot be worn together. */
export function handGivenUp(m: PartyMember, slot: GearSlot, id: ItemId | null): GearSlot | null {
  if (!id) return null;
  if (itemDef(id).twoHanded) return m.gear.offhand ? 'offhand' : null;
  const { weapon } = m.gear;
  return slot === 'offhand' && weapon && itemDef(weapon).twoHanded ? 'weapon' : null;
}

/** What the member would have with the item on (or with the slot empty). For the comparison in the book. */
export function previewGear(m: PartyMember, slot: GearSlot, id: ItemId | null): PartyMember {
  const gives = handGivenUp(m, slot, id);
  const copy: PartyMember = { ...m, gear: { ...m.gear, [slot]: id, ...(gives && { [gives]: null }) } };
  refreshMember(copy);
  return copy;
}
