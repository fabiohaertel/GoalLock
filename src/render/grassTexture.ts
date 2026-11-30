import type Phaser from 'phaser';
import { createSeededRandom } from '../physics/random';

export const GRASS_TEXTURE = 'grass-grain';
/** Side of the square, seamlessly tiling grain texture, in texels (one texel per arena unit). */
export const GRASS_TEXTURE_SIZE = 128;
/** Strongest opacity of a grain texel: faint, so markings and walls stay as legible as before. */
export const GRASS_GRAIN_MAX_ALPHA = 0.09;
/** Grain is the same every time (REQUIREMENTS §5.4). */
const GRASS_SEED = 0x6a55;
/** Cells of the coarse, soft variation, in texels. Divides the texture size, so the grain tiles. */
const COARSE_CELL = 16;

/**
 * RGBA texels of the grass grain (REQUIREMENTS §5.4): fine speckles plus a
 * soft, coarse variation, lighter or darker than the stripe underneath and
 * mostly transparent. Tiles seamlessly; pure and deterministic.
 */
export function grassGrain(size = GRASS_TEXTURE_SIZE, seed = GRASS_SEED): Uint8ClampedArray {
  const random = createSeededRandom(seed);
  const cells = Math.max(1, Math.round(size / COARSE_CELL));
  const coarse = Array.from({ length: cells * cells }, () => random() * 2 - 1);
  const coarseAt = (cx: number, cy: number) =>
    coarse[(((cy % cells) + cells) % cells) * cells + (((cx % cells) + cells) % cells)] ?? 0;

  const data = new Uint8ClampedArray(size * size * 4);
  const cellSize = size / cells;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Bilinear value noise, wrapping at the edges so the texture tiles.
      const gx = x / cellSize;
      const gy = y / cellSize;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const tx = smooth(gx - x0);
      const ty = smooth(gy - y0);
      const top = lerp(coarseAt(x0, y0), coarseAt(x0 + 1, y0), tx);
      const bottom = lerp(coarseAt(x0, y0 + 1), coarseAt(x0 + 1, y0 + 1), tx);
      const value = 0.45 * lerp(top, bottom, ty) + 0.55 * (random() * 2 - 1);

      const i = (y * size + x) * 4;
      const shade = value >= 0 ? 255 : 0;
      data[i] = shade;
      data[i + 1] = shade;
      data[i + 2] = shade;
      data[i + 3] = Math.round(Math.min(1, Math.abs(value)) * GRASS_GRAIN_MAX_ALPHA * 255);
    }
  }
  return data;
}

/** Creates the grass grain texture once per game and returns its key. */
export function ensureGrassTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(GRASS_TEXTURE)) return GRASS_TEXTURE;
  const texture = scene.textures.createCanvas(GRASS_TEXTURE, GRASS_TEXTURE_SIZE, GRASS_TEXTURE_SIZE);
  if (texture === null) return GRASS_TEXTURE;
  const ctx = texture.getContext();
  const image = ctx.createImageData(GRASS_TEXTURE_SIZE, GRASS_TEXTURE_SIZE);
  image.data.set(grassGrain());
  ctx.putImageData(image, 0, 0);
  texture.refresh();
  return GRASS_TEXTURE;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
