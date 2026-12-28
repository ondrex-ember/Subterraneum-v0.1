import { createEnemyPreset, speciesOf, type SpeciesId } from '../game/enemyCatalog';
import { asTraining, type CrateTrigger, type EnemyCrate } from '../game/enemyCrates';
import { buildFloorFromBlueprint, type StaticFloorsPack } from '../game/mapBlueprints';
import type { FloorId } from '../game/types';

/** What the map builder puts down with one click: the creature itself, the creature behind a grate, or a crate with it. */
export interface CreatureBrush {
  species: SpeciesId;
  as: 'free' | 'cage' | 'crate';
  count: number;
  trigger: CrateTrigger;
  training: boolean;
}
export const DEFAULT_CREATURE_BRUSH: CreatureBrush = { species: 'giant_rat', as: 'crate', count: 1, trigger: 'both', training: false };

const freeId = (taken: Set<string>, base: string) => {
  let n = 1;
  while (taken.has(`${base}_${n}`)) n++;
  return String(n);
};

/** Returns the new pack, or why nothing was placed. */
export function placeCreature(
  pack: StaticFloorsPack,
  floorId: FloorId,
  brush: CreatureBrush,
  x: number,
  y: number
): { pack: StaticFloorsPack; message: string } | { pack: null; message: string } {
  if(brush.species==='stone_giant')return {pack:null,message:'Kamenný obr potřebuje vysoký generovaný dóm Průlomu.'};
  const bp = pack.floors.find((f) => f.id === floorId);
  const kind = bp && buildFloorFromBlueprint(bp).tiles[y]?.[x]?.kind;
  if (kind !== 'floor') return { pack: null, message: 'Nepřítel i bedna patří na obyčejnou podlahu.' };
  const here = (o: { floor: FloorId; x: number; y: number }) => o.floor === floorId && o.x === x && o.y === y;
  if (pack.enemies.some(here) || pack.containers.some(here) || pack.crates?.some(here))
    return { pack: null, message: 'Pole je obsazené. Nejdřív z něj věc smaž v inspektoru.' };
  const label = speciesOf(brush.species).label;
  if (brush.as === 'crate') {
    const base = `crate_${floorId}_${x}_${y}`;
    const crate: EnemyCrate = {
      id: `${base}_${freeId(new Set(pack.crates?.map((c) => c.id)), base)}`,
      floor: floorId, x, y, species: brush.species, count: brush.count, trigger: brush.trigger, opened: false,
      ...(brush.training && { training: true as const }),
    };
    return { pack: { ...pack, crates: [...(pack.crates ?? []), crate] }, message: `Bedna: ${label}${brush.count > 1 ? ` ×${brush.count}` : ''}` };
  }
  const enemy = createEnemyPreset(brush.species, floorId, x, y, freeId(new Set(pack.enemies.map((e) => e.id)), `${brush.species}_${floorId}_${x}_${y}`));
  if (brush.as === 'cage') enemy.caged = true;
  if (brush.training) asTraining(enemy);
  return {
    pack: { ...pack, enemies: [...pack.enemies, enemy] },
    message: brush.as === 'cage' ? `V kleci: ${label}. Uzavři pole zdmi a mříží.` : `Umístěn: ${label}`,
  };
}
