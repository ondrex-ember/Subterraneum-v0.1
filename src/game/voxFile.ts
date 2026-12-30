import { Voxels } from './voxelWeapons';

/** Reader of MagicaVoxel files, for models made by a designer. It reads one model and its palette. */
export interface VoxModel {
  size: [number, number, number];
  /** x, y, z and the palette index 1-255, as they lie in the file (Z is up). */
  cells: [number, number, number, number][];
  /** Colour of the palette index i is palette[i - 1], 0xrrggbb. */
  palette: number[];
}

export function parseVox(buffer: ArrayBuffer): VoxModel {
  const d = new DataView(buffer);
  const tag = (o: number) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
  if (buffer.byteLength < 20 || tag(0) !== 'VOX ' || tag(8) !== 'MAIN') throw new Error('Not a .vox file');
  let size: VoxModel['size'] | null = null, cells: VoxModel['cells'] | null = null;
  const palette: number[] = [];
  let models = 0;
  for (let o = 20; o + 12 <= buffer.byteLength;) {
    const name = tag(o), length = d.getUint32(o + 4, true), children = d.getUint32(o + 8, true), body = o + 12;
    if (name === 'SIZE') size = [d.getUint32(body, true), d.getUint32(body + 4, true), d.getUint32(body + 8, true)];
    if (name === 'XYZI') {
      models++;
      cells = Array.from({ length: d.getUint32(body, true) }, (_, i) => {
        const at = body + 4 + i * 4;
        return [d.getUint8(at), d.getUint8(at + 1), d.getUint8(at + 2), d.getUint8(at + 3)];
      });
    }
    if (name === 'RGBA') for (let i = 0; i < 255; i++) palette.push((d.getUint8(body + i * 4) << 16) | (d.getUint8(body + i * 4 + 1) << 8) | d.getUint8(body + i * 4 + 2));
    o = body + length + children;
  }
  if (models !== 1 || !size || !cells || !palette.length) throw new Error('A weapon .vox needs exactly one model and its palette');
  return { size, cells, palette };
}

/** The canvas every weapon is drawn on (ZADANI.pdf): the main hand is at X 32, Y 16, Z 70 and the blade looks to the left. */
export const WEAPON_CANVAS = { size: [65, 33, 200], x: 32, y: 16, z: 70 } as const;
/** Palette indices which only mark the place of the hands in the template; they are never a part of a weapon. */
const HAND_MARKS = 254;

/** The model as the game holds it: origin in the main hand, the weapon rising along +Y. */
export function weaponFromVox(buffer: ArrayBuffer): Voxels {
  const { size, cells, palette } = parseVox(buffer);
  if (size.some((n, i) => n !== WEAPON_CANVAS.size[i])) throw new Error('A weapon .vox must be ' + WEAPON_CANVAS.size.join(' × '));
  const v = new Voxels();
  for (const [x, y, z, c] of cells) if (c < HAND_MARKS) v.set(x - WEAPON_CANVAS.x, z - WEAPON_CANVAS.z, WEAPON_CANVAS.y - y, palette[c - 1]);
  return v;
}
