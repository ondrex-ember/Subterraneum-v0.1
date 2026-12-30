/** Weapons made by a designer: one `<id>.vox` and `<id>.png` in src/assets/subterraneum/weapons. The files are used as they
 * came. Everything that shows such a weapon (the hand, a cabinet, later a rack or an enemy) takes it from here. */
import type { Voxels } from './voxelWeapons';
import { weaponFromVox } from './voxFile';

/** How each is held in the party's own hand. `secondHand` is the height of the other fist below the main one in voxels,
 * null for a weapon of one hand; `pose` moves and turns the piece from the common place of the right hand: x y z, then rx ry rz. */
export const WEAPON_HOLD = {
  axe: { secondHand: null, pose: [0.06, 0.05, -0.22, -0.14, -0.3, -0.04] },
  halberd: { secondHand: -12, pose: [0.14, 0.05, -0.44, -0.02, -0.25, 0.62] },
} as const satisfies Record<string, { secondHand: number | null; pose: readonly [number, number, number, number, number, number] }>;
export type WeaponModelId = keyof typeof WEAPON_HOLD;
export const WEAPON_MODEL_IDS = Object.keys(WEAPON_HOLD) as WeaponModelId[];

const urls: Record<string, string> = (() => {
  try {
    return import.meta.glob('../assets/subterraneum/weapons/*.vox', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  } catch {
    return {}; // outside Vite
  }
})();

const loading = new Map<WeaponModelId, Promise<Voxels | null>>();

/** Loaded once; null when the file cannot be had, then nothing is shown in its place. */
export function loadWeaponModel(id: WeaponModelId): Promise<Voxels | null> {
  let model = loading.get(id);
  if (!model) {
    const url = urls[`../assets/subterraneum/weapons/${id}.vox`];
    model = !url ? Promise.resolve(null) : fetch(url)
      .then((r) => r.arrayBuffer())
      .then(weaponFromVox)
      .catch((error) => {
        console.warn(`Subterraneum: weapon model ${id} unavailable.`, error);
        loading.delete(id);
        return null;
      });
    loading.set(id, model);
  }
  return model;
}
