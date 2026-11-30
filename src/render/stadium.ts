import type { Rect } from '../geometry/rect';
import type { Vec2 } from '../geometry/vector';
import { FIELD_STRIPE_COUNT, type FieldStripe } from './soccerField';

/** Corner flags wave this many times per second. */
export const FLAG_WAVE_HZ = 0.8;

/**
 * Mowing stripes across the outer grass (REQUIREMENTS §5.4), in the same
 * units as the rectangles: the field's stripes continued outwards, so they
 * line up with the field's and keep alternating. Clipped to `apron`.
 */
export function apronStripes(apron: Rect, arenaRect: Rect, count = FIELD_STRIPE_COUNT): FieldStripe[] {
  const width = arenaRect.width / count;
  if (!(width > 0)) return [];
  const first = Math.floor((apron.x - arenaRect.x) / width);
  const last = Math.ceil((apron.x + apron.width - arenaRect.x) / width) - 1;
  const stripes: FieldStripe[] = [];
  for (let k = first; k <= last; k++) {
    const left = Math.max(apron.x, arenaRect.x + k * width);
    const right = Math.min(apron.x + apron.width, arenaRect.x + (k + 1) * width);
    if (right <= left) continue;
    stripes.push({ x: left, width: right - left, shade: ((k % 2) + 2) % 2 === 0 ? 'light' : 'dark' });
  }
  return stripes;
}

/** A corner flag ready to draw: the pole's foot and the flag's outline. */
export interface CornerFlag {
  readonly pole: Vec2;
  readonly poleRadius: number;
  readonly flag: readonly Vec2[];
}

/**
 * The four corner flags at `time` seconds (REQUIREMENTS §5.4). Each sits in
 * the square of outer grass diagonally outside its corner of the arena,
 * `apronWidth` wide, and waves inside it, so it never covers the arena.
 */
export function cornerFlags(arenaRect: Rect, apronWidth: number, time: number): CornerFlag[] {
  const a = apronWidth;
  const corners: { corner: Vec2; out: Vec2 }[] = [
    { corner: { x: arenaRect.x, y: arenaRect.y }, out: { x: -1, y: -1 } },
    { corner: { x: arenaRect.x + arenaRect.width, y: arenaRect.y }, out: { x: 1, y: -1 } },
    { corner: { x: arenaRect.x + arenaRect.width, y: arenaRect.y + arenaRect.height }, out: { x: 1, y: 1 } },
    { corner: { x: arenaRect.x, y: arenaRect.y + arenaRect.height }, out: { x: -1, y: 1 } },
  ];
  return corners.map(({ corner, out }, index) => {
    const pole = { x: corner.x + out.x * 0.2 * a, y: corner.y + out.y * 0.2 * a };
    const wave = 0.12 * a * Math.sin(2 * Math.PI * FLAG_WAVE_HZ * time + index * 1.7);
    const at = (dx: number, dy: number): Vec2 => ({ x: pole.x + out.x * dx, y: pole.y + out.y * dy });
    return {
      pole,
      poleRadius: 0.12 * a,
      flag: [at(0, 0), at(0.7 * a, 0.2 * a + wave), at(0, 0.45 * a)],
    };
  });
}
