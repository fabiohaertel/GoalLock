import { describe, expect, it } from 'vitest';
import { GRASS_GRAIN_MAX_ALPHA, GRASS_TEXTURE_SIZE, grassGrain } from '../../src/render/grassTexture';

describe('grassGrain: subtle grass texture (REQUIREMENTS §5.4)', () => {
  const data = grassGrain();
  const alphas = Array.from({ length: GRASS_TEXTURE_SIZE * GRASS_TEXTURE_SIZE }, (_, i) => data[i * 4 + 3] ?? 0);

  it('covers the whole square texture', () => {
    expect(data).toHaveLength(GRASS_TEXTURE_SIZE * GRASS_TEXTURE_SIZE * 4);
  });

  it('is faint: no texel is more opaque than the maximum, and most are far fainter', () => {
    const max = Math.round(GRASS_GRAIN_MAX_ALPHA * 255);
    expect(Math.max(...alphas)).toBeLessThanOrEqual(max);
    expect(GRASS_GRAIN_MAX_ALPHA).toBeLessThanOrEqual(0.1);
    const mean = alphas.reduce((a, b) => a + b, 0) / alphas.length;
    expect(mean).toBeLessThan(max / 2);
  });

  it('both lightens and darkens the grass, in white and black only', () => {
    let light = 0;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      expect(r === 0 || r === 255).toBe(true);
      expect(data[i + 1]).toBe(r);
      expect(data[i + 2]).toBe(r);
      if (r === 255) light++;
      else dark++;
    }
    expect(light).toBeGreaterThan(alphas.length / 5);
    expect(dark).toBeGreaterThan(alphas.length / 5);
  });

  it('is the same every time and differs with the seed', () => {
    expect(grassGrain()).toEqual(data);
    expect(grassGrain(GRASS_TEXTURE_SIZE, 1)).not.toEqual(data);
  });
});
