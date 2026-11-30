import { describe, expect, it } from 'vitest';
import { locatePointInPolygon, type Polygon } from '../../src/geometry/polygon';
import { distancePointToSegment } from '../../src/geometry/segment';
import { vec, type Vec2 } from '../../src/geometry/vector';
import { netCords, type NetArea } from '../../src/render/goalNet';
import {
  NET_RIPPLE_AMPLITUDE,
  NET_RIPPLE_EDGE_MARGIN,
  NET_RIPPLE_SECONDS,
  NetRipple,
  rippleOffset,
} from '../../src/render/netRipple';

function square(x: number, y: number, size: number): Polygon {
  return [vec(x, y), vec(x + size, y), vec(x + size, y + size), vec(x, y + size)];
}

function distanceToBoundary(point: Vec2, ring: Polygon): number {
  return Math.min(
    ...ring.map((a, i) => distancePointToSegment(point, { a, b: ring[(i + 1) % ring.length] as Vec2 })),
  );
}

/** Largest distance between corresponding points of the moving net and the net at rest. */
function largestMove(ripple: NetRipple, area: NetArea): number {
  const moving = ripple.cords(area) ?? [];
  let largest = 0;
  for (const strand of moving) {
    // Strands follow the rest cords: the ends are the cord's ends, the rest evenly spaced between them.
    const a = strand[0] as Vec2;
    const b = strand.at(-1) as Vec2;
    strand.forEach((p, i) => {
      const t = i / (strand.length - 1);
      const rest = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      largest = Math.max(largest, Math.hypot(p.x - rest.x, p.y - rest.y));
    });
  }
  return largest;
}

const STEP = 1 / 60;

describe('NetRipple: a captured net moves like a net hit by the ball (REQUIREMENTS §5.4)', () => {
  const area: NetArea = { outline: square(100, 100, 200), holes: [] };
  const ball = vec(200, 200);

  it('is at rest until a capture starts it, then moves, and is at rest again after the movement time', () => {
    const ripple = new NetRipple();
    expect(ripple.cords(area)).toBeUndefined();
    expect(ripple.active).toBe(0);

    ripple.start(area, [ball]);
    expect(ripple.active).toBe(1);
    ripple.tick(0.05);
    expect(largestMove(ripple, area)).toBeGreaterThan(1);

    ripple.tick(NET_RIPPLE_SECONDS);
    expect(ripple.cords(area)).toBeUndefined();
    expect(ripple.active).toBe(0);
  });

  it('follows the net cords: one bendable strand per cord, from the same end to the same end', () => {
    const ripple = new NetRipple();
    ripple.start(area, [ball]);
    ripple.tick(0.1);
    const strands = ripple.cords(area) ?? [];
    const cords = netCords(area);
    expect(strands).toHaveLength(cords.length);
    strands.forEach((strand, i) => {
      const cord = cords[i];
      if (cord === undefined) throw new Error('missing cord');
      // Long cords are split into points so they can bend.
      if (Math.hypot(cord.b.x - cord.a.x, cord.b.y - cord.a.y) > 20) expect(strand.length).toBeGreaterThan(2);
      expect(strand[0]).toEqual(cord.a);
      expect(strand.at(-1)).toEqual(cord.b);
    });
  });

  it('first bulges the cords outward, away from the ball', () => {
    const near = vec(210, 200);
    const offset = rippleOffset(near, [ball], 0.06);
    expect(offset.x).toBeGreaterThan(0);
    expect(Math.abs(offset.y)).toBeLessThan(1e-9);
  });

  it('then swings back and forth (the movement changes direction)', () => {
    const point = vec(220, 200);
    const signs = new Set<number>();
    for (let t = STEP; t < NET_RIPPLE_SECONDS; t += STEP) {
      const { x } = rippleOffset(point, [ball], t);
      if (Math.abs(x) > 1e-3) signs.add(Math.sign(x));
    }
    expect(signs).toEqual(new Set([1, -1]));
  });

  it('spreads out from the ball: farther cords start moving later and move less', () => {
    const close = vec(215, 200);
    const far = vec(290, 200);
    expect(rippleOffset(far, [ball], 0.08)).toEqual({ x: 0, y: 0 });
    expect(Math.abs(rippleOffset(close, [ball], 0.08).x)).toBeGreaterThan(0);

    const peak = (p: Vec2) => {
      let best = 0;
      for (let t = STEP; t < NET_RIPPLE_SECONDS; t += STEP) best = Math.max(best, Math.abs(rippleOffset(p, [ball], t).x));
      return best;
    };
    expect(peak(far)).toBeLessThan(peak(close));
  });

  it('dies down: the movement fades out and is exactly zero at the end', () => {
    const point = vec(225, 200);
    const early = Math.max(...[0.04, 0.08, 0.12].map((t) => Math.abs(rippleOffset(point, [ball], t).x)));
    const late = Math.max(...[0.66, 0.7, 0.74].map((t) => Math.abs(rippleOffset(point, [ball], t).x)));
    expect(late).toBeLessThan(early / 4);
    expect(rippleOffset(point, [ball], NET_RIPPLE_SECONDS)).toEqual({ x: 0, y: 0 });
    expect(rippleOffset(point, [ball], 0)).toEqual({ x: 0, y: 0 });
  });

  it('never moves a cord point by more than the amplitude, even with several balls', () => {
    const balls = [vec(190, 200), vec(210, 200), vec(200, 190)];
    for (let t = STEP; t < NET_RIPPLE_SECONDS; t += STEP) {
      for (const p of [vec(200, 230), vec(195, 195), vec(260, 140), vec(200, 200)]) {
        const o = rippleOffset(p, balls, t);
        expect(Math.hypot(o.x, o.y)).toBeLessThanOrEqual(NET_RIPPLE_AMPLITUDE + 1e-9);
      }
    }
  });

  it('combines the ripples of several captured balls', () => {
    const left = vec(150, 200);
    const right = vec(250, 200);
    const p = vec(170, 200);
    // Both ripples have reached the point by now.
    const both = rippleOffset(p, [left, right], 0.3);
    expect(Math.abs(both.x - rippleOffset(p, [left], 0.3).x)).toBeGreaterThan(0.01);
  });

  it('keeps the net fixed at its frame and inside its region, around holes too', () => {
    const outline = square(100, 100, 200);
    const hole = square(240, 240, 40);
    const withHole: NetArea = { outline, holes: [hole] };
    // Balls near the frame and near the hole, to push the cords hard towards them.
    const ripple = new NetRipple();
    ripple.start(withHole, [vec(110, 110), vec(230, 230)]);
    expect(NET_RIPPLE_EDGE_MARGIN).toBeGreaterThanOrEqual(NET_RIPPLE_AMPLITUDE);
    const rest = netCords(withHole);
    for (let t = 0; t < NET_RIPPLE_SECONDS; t += 0.04) {
      const strands = ripple.cords(withHole) ?? [];
      strands.forEach((strand, i) => {
        // The cord ends lie on the boundary and never move.
        const cord = rest[i];
        if (cord === undefined) throw new Error('missing cord');
        for (const [end, fixed] of [[strand[0], cord.a], [strand.at(-1), cord.b]] as const) {
          expect(end?.x).toBeCloseTo(fixed.x, 9);
          expect(end?.y).toBeCloseTo(fixed.y, 9);
        }
        for (const p of strand) {
          expect(locatePointInPolygon(p, outline)).not.toBe('outside');
          expect(locatePointInPolygon(p, hole)).not.toBe('inside');
        }
      });
      ripple.tick(0.04);
    }
  });

  it('moves points close to the frame less than points well inside', () => {
    const ripple = new NetRipple();
    ripple.start(area, [ball]);
    ripple.tick(0.1);
    for (const strand of ripple.cords(area) ?? []) {
      const a = strand[0] as Vec2;
      const b = strand.at(-1) as Vec2;
      strand.forEach((p, i) => {
        const t = i / (strand.length - 1);
        const rest = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        const moved = Math.hypot(p.x - rest.x, p.y - rest.y);
        const edge = distanceToBoundary(rest, area.outline);
        expect(moved).toBeLessThanOrEqual((NET_RIPPLE_AMPLITUDE * Math.min(1, edge / NET_RIPPLE_EDGE_MARGIN)) + 1e-9);
      });
    }
  });

  it('moves only the newly captured net; earlier nets stay at rest', () => {
    const earlier: NetArea = { outline: square(400, 100, 100), holes: [] };
    const ripple = new NetRipple();
    ripple.start(earlier, [vec(450, 150)]);
    ripple.tick(NET_RIPPLE_SECONDS);
    ripple.start(area, [ball]);
    ripple.tick(0.1);
    expect(ripple.cords(earlier)).toBeUndefined();
    expect(ripple.cords(area)).toBeDefined();
  });

  it('is reproducible and independent of the frame rate', () => {
    const coarse = new NetRipple();
    const fine = new NetRipple();
    coarse.start(area, [ball]);
    fine.start(area, [ball]);
    coarse.tick(0.3);
    for (let i = 0; i < 30; i++) fine.tick(0.01);
    const a = coarse.cords(area) ?? [];
    const b = fine.cords(area) ?? [];
    expect(a.length).toBeGreaterThan(0);
    a.forEach((strand, i) => { strand.forEach((p, j) => {
        const q = b[i]?.[j] as Vec2;
        expect(p.x).toBeCloseTo(q.x, 9);
        expect(p.y).toBeCloseTo(q.y, 9);
      }); },
    );
  });

  it('ignores zero or negative time and captures without balls; clear stops every net', () => {
    const ripple = new NetRipple();
    ripple.start(area, []);
    expect(ripple.active).toBe(0);
    ripple.start(area, [ball]);
    ripple.tick(-1);
    ripple.tick(0);
    expect(largestMove(ripple, area)).toBeLessThan(1e-9);
    ripple.clear();
    expect(ripple.cords(area)).toBeUndefined();
    expect(ripple.active).toBe(0);
  });
});
