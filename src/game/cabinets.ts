/** The two cabinets in the Cella. What one takes from them is lent: it never leaves for Scriptorium, see expeditionResult. */
import { ITEM_IDS, itemDef, type ItemId } from './itemCatalog';

export type CabinetId = 'armory' | 'toolCabinet';
export const CABINET_STOCK: Record<CabinetId, ItemId[]> = {
  // Every weapon of the game hangs here by itself: a new one needs no line of its own
  armory: ITEM_IDS.filter((id) => itemDef(id).category === 'weapon' || id === 'sling'),
  // Things for work, which can serve in a fight when nothing better is at hand
  toolCabinet: ['iron_pickaxe', 'stone_pickaxe', 'worn_iron_pickaxe', 'torch_simple', 'torch_tallow', 'torch_ember', 'torch_resin'],
};
export const isCabinet = (id: string | undefined): id is CabinetId => id === 'armory' || id === 'toolCabinet';
