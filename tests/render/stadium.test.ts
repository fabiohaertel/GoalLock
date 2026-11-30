import { describe, expect, it } from 'vitest';
import type { Rect } from '../../src/geometry/rect';
import { apronStripes, cornerFlags, FLAG_WAVE_HZ } from '../../src/render/stadium';
import { FIELD_STRIPE_COUNT } from '../../src/render/soccerField';

const arenaRect: Rect = { x: 100, y: 80, width: 1000, height: 625 };
const apronWidth = 8;
const apron: Rect = {
  x: arenaRect.x - apronWidth,
  y: arenaRect.y - apronWidth,
  width: arenaRect.width + 2 * apronWidth,
  height: arenaRect.height + 2 * apronWidth,
};

function insideRect(p: { x: number; y: number }, r: Rect, e = 1e-9): boolean {
  return p.x >= r.x - e && p.x <= r.x + r.width + e && p.y >= r.y - e && p.y <= r.y + r.height + e;
}

function strictlyInsideArena(p: { x: number; y: number }): boolean {
  return (
    p.x > arenaRect.x &&
    p.x < arenaRect.x + arenaRect.width &&
    p.y > arenaRect.y &&
    p.y < arenaRect.y + arenaRect.height
  );
}

describe('apronStripes: the outer grass continues the field stripes (REQUIREMENTS §5.4)', () => {
  const stripes = apronStripes(apron, arenaRect);

  it('covers the outer grass exactly, without gaps or overlaps', () => {
    expect(stripes[0]?.x).toBeCloseTo(apron.x, 9);
    const last = stripes.at(-1);
    expect((last?.x ?? 0) + (last?.width ?? 0)).toBeCloseTo(apron.x + apron.width, 9);
    for (let i = 1; i < stripes.length; i++) {
      const prev = stripes[i - 1];
      expect(stripes[i]?.x).toBeCloseTo((prev?.x ?? 0) + (prev?.width ?? 0), 9);
    }
  });

  it('lines up with the field stripes and keeps alternating', () => {
    const width = arenaRect.width / FIELD_STRIPE_COUNT;
    // One partial stripe on each side, plus the field's stripes.
    expect(stripes).toHaveLength(FIELD_STRIPE_COUNT + 2);
    stripes.slice(1, -1).forEach((stripe, k) => {
      expect(stripe.x).toBeCloseTo(arenaRect.x + k * width, 9);
      expect(stripe.shade).toBe(k % 2 === 0 ? 'light' : 'dark');
    });
    for (let i = 1; i < stripes.length; i++) expect(stripes[i]?.shade).not.toBe(stripes[i - 1]?.shade);
  });

  it('is empty for an empty arena', () => {
    expect(apronStripes(apron, { ...arenaRect, width: 0 })).toEqual([]);
  });
});

describe('cornerFlags (REQUIREMENTS §5.4)', () => {
  it('puts one flag at each corner, on the outer grass and never over the arena, at any time', () => {
    for (let t = 0; t < 2 / FLAG_WAVE_HZ; t += 0.05) {
      const flags = cornerFlags(arenaRect, apronWidth, t);
      expect(flags).toHaveLength(4);
      for (const flag of flags) {
        for (const p of [flag.pole, ...flag.flag]) {
          expect(insideRect(p, apron)).toBe(true);
          expect(strictlyInsideArena(p)).toBe(false);
        }
        // The pole's disc stays clear of the arena too.
        const dx = Math.min(
          Math.abs(flag.pole.x - arenaRect.x),
          Math.abs(flag.pole.x - arenaRect.x - arenaRect.width),
        );
        expect(dx).toBeGreaterThanOrEqual(flag.poleRadius);
      }
    }
  });

  it('waves: the flag moves over time, the pole does not', () => {
    const a = cornerFlags(arenaRect, apronWidth, 0);
    const b = cornerFlags(arenaRect, apronWidth, 0.3);
    expect(b[0]?.pole).toEqual(a[0]?.pole);
    expect(b[0]?.flag[1]).not.toEqual(a[0]?.flag[1]);
  });

  it('is the same for the same time', () => {
    expect(cornerFlags(arenaRect, apronWidth, 1.23)).toEqual(cornerFlags(arenaRect, apronWidth, 1.23));
  });
});
