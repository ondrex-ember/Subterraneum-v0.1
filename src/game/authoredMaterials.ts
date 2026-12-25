/**
 * Subterraneum / Bertoldova chodba — authored texture source, art pass 01.
 * Each 256×256 PNG is an independent albedo map. No gameplay coupling.
 * Old generated materials remain intact if authored image loading fails.
 */

import { loadLocalImage } from './localArtLoader';
export const ART_MATERIAL_SIZE = 256;

export const ART_MATERIAL_URLS = {
  wall: new URL('../assets/subterraneum/materials/wall-ashlar.png', import.meta.url).href,
  wallDamp: new URL('../assets/subterraneum/materials/wall-damp.png', import.meta.url).href,
  floor: new URL('../assets/subterraneum/materials/flagstones.png', import.meta.url).href,
  vault: new URL('../assets/subterraneum/materials/vault-masonry.png', import.meta.url).href,
  limestone: new URL('../assets/subterraneum/materials/limestone-carved.png', import.meta.url).href,
  oak: new URL('../assets/subterraneum/materials/oak-old.png', import.meta.url).href,
} as const;

export type ArtMaterialName = keyof typeof ART_MATERIAL_URLS;
export type ArtMaterialPixels = Record<ArtMaterialName, Uint32Array>;

// The renderer uses packed RGBA in exactly this byte order.
export async function loadMaterialPixels(url: string): Promise<Uint32Array> {
  const img = await loadLocalImage(url);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ART_MATERIAL_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D unavailable for authored materials.');
  ctx.imageSmoothingEnabled = false;
  // Render the albedo as a 128×128 pixel field, expanded exactly 2×.
  const source = document.createElement('canvas');
  source.width = source.height = 128;
  const pixelCtx=source.getContext('2d');
  if (!pixelCtx) throw new Error('Canvas 2D unavailable for pixel sampling.');
  pixelCtx.imageSmoothingEnabled=false;
  pixelCtx.drawImage(img,0,0,128,128);
  ctx.drawImage(source, 0, 0, ART_MATERIAL_SIZE, ART_MATERIAL_SIZE);
  const bytes = ctx.getImageData(0, 0, ART_MATERIAL_SIZE, ART_MATERIAL_SIZE).data;
  const packed = new Uint32Array(ART_MATERIAL_SIZE * ART_MATERIAL_SIZE);
  for (let i = 0; i < packed.length; i++) {
    const j = i * 4;
    packed[i] = (bytes[j] | (bytes[j + 1] << 8) | (bytes[j + 2] << 16) | (255 << 24)) >>> 0;
  }
  return packed;
}

export async function loadAuthoredMaterials(): Promise<ArtMaterialPixels> {
  const pairs = await Promise.all(
    (Object.entries(ART_MATERIAL_URLS) as [ArtMaterialName, string][]).map(
      async ([name, url]) => [name, await loadMaterialPixels(url)] as const
    )
  );
  return Object.fromEntries(pairs) as ArtMaterialPixels;
}

/** Mirror successive floor tiles at their shared edges to remove abrupt full-tile seams. */
export function mirrorMaterial(pixels: Uint32Array, horizontal: boolean, vertical: boolean): Uint32Array {
  if (!horizontal && !vertical) return pixels;
  const size = ART_MATERIAL_SIZE;
  const result = new Uint32Array(pixels.length);
  for (let y = 0; y < size; y++) {
    const sy = vertical ? size - 1 - y : y;
    for (let x = 0; x < size; x++) {
      const sx = horizontal ? size - 1 - x : x;
      result[y * size + x] = pixels[sy * size + sx];
    }
  }
  return result;
}

// Keep the original secret-wall clue, with a much less conspicuous seam in the
// authored wall. This changes only the rendered texture, never tile or lock data.
export function markSecretStone(pixels: Uint32Array): Uint32Array {
  const result = new Uint32Array(pixels);
  const size = ART_MATERIAL_SIZE;
  // Follow the fourth masonry course in the ashlar swatch.
  const x0 = 85, x1 = 144, y0 = 111, y1 = 146;
  const adjust = (x: number, y: number, factor: number) => {
    const i = y * size + x, p = result[i];
    const c = (n: number) => Math.round(Math.min(255, n * factor));
    result[i] = (c(p & 255) | (c((p >>> 8) & 255) << 8) |
      (c((p >>> 16) & 255) << 16) | (255 << 24)) >>> 0;
  };
  for (let x = x0; x <= x1; x++) {
    adjust(x, y0, 1.17);
    adjust(x, y1, 0.62);
  }
  for (let y = y0 + 1; y < y1; y++) {
    adjust(x0, y, 1.15);
    adjust(x1, y, 0.64);
  }
  return result;
}

/** Texture masonry joints along the length of an otherwise smooth carved stone rib.
 * U runs along the existing TubeGeometry, V runs around its section.
 */
export function jointedRibMaterial(pixels: Uint32Array): Uint32Array {
  const size = ART_MATERIAL_SIZE;
  const result = new Uint32Array(pixels);
  for (let seam = 1; seam < 9; seam++) {
    const center = Math.round(seam * size / 9);
    for (let y = 0; y < size; y++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = y * size + center + dx;
        const p = result[i];
        const shade = dx === 0 ? 0.42 : dx < 0 ? 0.78 : 1.07;
        const c = (n: number) => Math.round(Math.min(255, n * shade));
        result[i] = (c(p & 255) | (c((p >>> 8) & 255) << 8) |
          (c((p >>> 16) & 255) << 16) | (255 << 24)) >>> 0;
      }
    }
  }
  return result;
}
