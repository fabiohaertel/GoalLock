import { describe, expect, it } from 'vitest';
import type { Segment } from '../../src/geometry/segment';
import { isPhysicallyActive } from '../../src/physics/orb';
import {
  MIN_DIVERGENCE_RADIANS,
  resolveArenaBounds,
  resolveOrbCollisions,
  resolveWallCollision,
  stepPhysics,
  type PhysicsEnvironment,
} from '../../src/physics/simulation';
import { makeOrb, speedOf } from './helpers';

const arena = { width: 200, height: 100 };
const open: PhysicsEnvironment = { arena, walls: [] };

function wall(ax: number, ay: number, bx: number, by: number): Segment {
  return { a: { x: ax, y: ay }, b: { x: bx, y: by } };
}

describe('movement', () => {
  it('moves active orbs in a straight line using delta time', () => {
    const orb = makeOrb(50, 50, 30, -20);
    stepPhysics([orb], open, 0.5);
    expect(orb.position.x).toBeCloseTo(65, 9);
    expect(orb.position.y).toBeCloseTo(40, 9);
    expect(orb.velocity).toEqual({ x: 30, y: -20 });
  });

  it('does nothing for zero or negative steps', () => {
    const orb = makeOrb(50, 50, 30, 0);
    stepPhysics([orb], open, 0);
    stepPhysics([orb], open, -1);
    expect(orb.position).toEqual({ x: 50, y: 50 });
  });

  it('gives the same result for one large step as for many small ones', () => {
    const big = makeOrb(30, 30, 47, 23);
    const small = makeOrb(30, 30, 47, 23);
    stepPhysics([big], open, 0.4);
    for (let i = 0; i < 40; i++) {
      stepPhysics([small], open, 0.01);
    }
    expect(big.position.x).toBeCloseTo(small.position.x, 6);
    expect(big.position.y).toBeCloseTo(small.position.y, 6);
  });
});

describe('arena boundaries', () => {
  it.each([
    ['left', makeOrb(5, 50, -10, 0), { x: 10, y: 50 }, { x: 10, y: 0 }],
    ['right', makeOrb(195, 50, 10, 0), { x: 190, y: 50 }, { x: -10, y: 0 }],
    ['top', makeOrb(100, 3, 0, -10), { x: 100, y: 10 }, { x: 0, y: 10 }],
    ['bottom', makeOrb(100, 98, 0, 10), { x: 100, y: 90 }, { x: 0, y: -10 }],
  ])('bounces off the %s edge', (_edge, orb, position, velocity) => {
    resolveArenaBounds(orb, arena);
    expect(orb.position).toEqual(position);
    expect(orb.velocity).toEqual(velocity);
  });

  it('bounces off a corner on both axes', () => {
    const orb = makeOrb(2, 1, -10, -5);
    resolveArenaBounds(orb, arena);
    expect(orb.position).toEqual({ x: 10, y: 10 });
    expect(orb.velocity).toEqual({ x: 10, y: 5 });
  });

  it('does not flip velocity already pointing away from the edge', () => {
    const orb = makeOrb(5, 50, 10, 0);
    resolveArenaBounds(orb, arena);
    expect(orb.velocity).toEqual({ x: 10, y: 0 });
  });

  it('keeps a fast orb inside the arena over a long step', () => {
    const orb = makeOrb(100, 50, 5000, 3000);
    stepPhysics([orb], open, 1);
    expect(orb.position.x).toBeGreaterThanOrEqual(orb.radius);
    expect(orb.position.x).toBeLessThanOrEqual(arena.width - orb.radius);
    expect(orb.position.y).toBeGreaterThanOrEqual(orb.radius);
    expect(orb.position.y).toBeLessThanOrEqual(arena.height - orb.radius);
    expect(speedOf(orb)).toBeCloseTo(Math.hypot(5000, 3000), 6);
  });
});

describe('wall collisions', () => {
  it('reflects off a wall segment hit head-on', () => {
    const orb = makeOrb(95, 50, 10, 0);
    resolveWallCollision(orb, wall(100, 0, 100, 100));
    expect(orb.position.x).toBeCloseTo(90, 9);
    expect(orb.velocity.x).toBeCloseTo(-10, 9);
    expect(orb.velocity.y).toBeCloseTo(0, 9);
  });

  it('reflects off a diagonal wall with angle in = angle out', () => {
    // Wall along y = x; an orb above it (screen y-down) moving down leaves moving right (+x).
    const orb = makeOrb(52, 45, 0, 10);
    resolveWallCollision(orb, wall(0, 0, 100, 100));
    expect(orb.velocity.x).toBeCloseTo(10, 9);
    expect(orb.velocity.y).toBeCloseTo(0, 9);
    expect(speedOf(orb)).toBeCloseTo(10, 9);
  });

  it('treats a wall end as a rounded corner', () => {
    // Orb approaching the end point (100, 50) of a wall from straight beyond it.
    const orb = makeOrb(100, 42, 0, 10);
    resolveWallCollision(orb, wall(100, 50, 100, 90));
    expect(orb.position.y).toBeCloseTo(40, 9);
    expect(orb.velocity.y).toBeCloseTo(-10, 9);
  });

  it('pushes the orb out without reflecting when it is moving away', () => {
    const orb = makeOrb(95, 50, -10, 0);
    resolveWallCollision(orb, wall(100, 0, 100, 100));
    expect(orb.position.x).toBeCloseTo(90, 9);
    expect(orb.velocity).toEqual({ x: -10, y: 0 });
  });

  it('pushes an orb centered exactly on a wall back against its motion', () => {
    const orb = makeOrb(100, 50, 10, 0);
    resolveWallCollision(orb, wall(100, 0, 100, 100));
    expect(orb.position.x).toBeCloseTo(90, 9);
    expect(orb.velocity.x).toBeCloseTo(-10, 9);
  });

  it('ignores walls the orb does not touch', () => {
    const orb = makeOrb(50, 50, 10, 0);
    resolveWallCollision(orb, wall(100, 0, 100, 100));
    expect(orb.position).toEqual({ x: 50, y: 50 });
    expect(orb.velocity).toEqual({ x: 10, y: 0 });
  });

  // The bounding-box early-out (Phase 10) must never skip a real contact.
  it('still hits a wall end diagonally off its bounding box', () => {
    // Center 7 units left of and 7 above the end (100, 50): 9.9 < radius 10.
    const orb = makeOrb(93, 43, 10, 10);
    expect(resolveWallCollision(orb, wall(100, 50, 150, 50))).toBe(true);
    expect(Math.hypot(orb.position.x - 100, orb.position.y - 50)).toBeCloseTo(10, 9);
  });

  it('still hits an axis-aligned wall it barely overlaps', () => {
    const orb = makeOrb(50, 40.5, 0, 10);
    expect(resolveWallCollision(orb, wall(0, 50, 100, 50))).toBe(true);
    expect(orb.position.y).toBeCloseTo(40, 9);
  });

  it('does not touch a wall exactly one radius away', () => {
    const orb = makeOrb(50, 40, 0, 10);
    expect(resolveWallCollision(orb, wall(0, 50, 100, 50))).toBe(false);
    expect(orb.velocity).toEqual({ x: 0, y: 10 });
  });

  it('ignores a wall whose bounding box is close but whose end is out of reach', () => {
    // Inside the box grown by the radius, but 8.5 units from (100, 50) on both axes: 12 > radius.
    const orb = makeOrb(91.5, 41.5, 10, 10);
    expect(resolveWallCollision(orb, wall(100, 50, 150, 50))).toBe(false);
    expect(orb.position).toEqual({ x: 91.5, y: 41.5 });
  });

  it('never tunnels through a thin wall, even at very high speed', () => {
    const environment: PhysicsEnvironment = { arena, walls: [wall(100, 0, 100, 100)] };
    for (const speed of [100, 1_000, 10_000, 100_000]) {
      const orb = makeOrb(50, 50, speed, speed * 0.1);
      for (let i = 0; i < 120; i++) {
        stepPhysics([orb], environment, 1 / 60);
        expect(orb.position.x).toBeLessThanOrEqual(100 - orb.radius + 1e-6);
      }
    }
  });

  it('stays out of a concave corner formed by two walls', () => {
    const environment: PhysicsEnvironment = {
      arena,
      walls: [wall(60, 20, 120, 80), wall(120, 80, 180, 20)],
    };
    const orb = makeOrb(120, 30, 0, 80);
    for (let i = 0; i < 240; i++) {
      stepPhysics([orb], environment, 1 / 120);
      for (const segment of environment.walls) {
        const ax = segment.b.x - segment.a.x;
        const ay = segment.b.y - segment.a.y;
        const t = Math.max(
          0,
          Math.min(
            1,
            ((orb.position.x - segment.a.x) * ax + (orb.position.y - segment.a.y) * ay) /
              (ax * ax + ay * ay),
          ),
        );
        const dx = orb.position.x - (segment.a.x + ax * t);
        const dy = orb.position.y - (segment.a.y + ay * t);
        expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(orb.radius - 1e-6);
      }
    }
    expect(speedOf(orb)).toBeCloseTo(80, 6);
  });
});

describe('orb–orb collisions', () => {
  it('reverses two equal orbs colliding head-on', () => {
    const a = makeOrb(50, 50, 10, 0);
    const b = makeOrb(68, 50, -10, 0);
    resolveOrbCollisions([a, b]);
    expect(a.velocity.x).toBeCloseTo(-10, 9);
    expect(b.velocity.x).toBeCloseTo(10, 9);
    expect(b.position.x - a.position.x).toBeCloseTo(20, 9);
  });

  it('conserves momentum when equal orbs keep equal speeds', () => {
    const a = makeOrb(50, 50, 10, 0);
    const b = makeOrb(68, 50, -10, 0);
    resolveOrbCollisions([a, b]);
    expect(a.velocity.x + b.velocity.x).toBeCloseTo(0, 9);
    expect(a.velocity.y + b.velocity.y).toBeCloseTo(0, 9);
  });

  it('deflects orbs in an angled collision while each keeps its own speed', () => {
    const a = makeOrb(50, 50, 10, 0);
    const b = makeOrb(65, 60, -10, 0);
    const before = { a: a.velocity, b: b.velocity };
    resolveOrbCollisions([a, b]);
    expect(a.velocity).not.toEqual(before.a);
    expect(b.velocity).not.toEqual(before.b);
    expect(speedOf(a)).toBeCloseTo(10, 9);
    expect(speedOf(b)).toBeCloseTo(10, 9);
    // After the collision they are no longer approaching each other.
    const nx = b.position.x - a.position.x;
    const ny = b.position.y - a.position.y;
    const closing = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
    expect(closing).toBeGreaterThanOrEqual(0);
  });

  it('gives a stationary-target collision a direction change, not a speed change', () => {
    // b is moving slowly away at a right angle; a hits it from the side.
    const a = makeOrb(50, 50, 20, 0);
    const b = makeOrb(69, 50, 0, 5);
    resolveOrbCollisions([a, b]);
    expect(speedOf(a)).toBeCloseTo(20, 9);
    expect(speedOf(b)).toBeCloseTo(5, 9);
    expect(b.velocity.x).toBeGreaterThan(0);
  });

  it('separates overlapping orbs that are already moving apart without changing velocity', () => {
    const a = makeOrb(50, 50, -10, 0);
    const b = makeOrb(60, 50, 10, 0);
    resolveOrbCollisions([a, b]);
    expect(b.position.x - a.position.x).toBeCloseTo(20, 9);
    expect(a.velocity).toEqual({ x: -10, y: 0 });
    expect(b.velocity).toEqual({ x: 10, y: 0 });
  });

  it('moves a heavier orb less when separating', () => {
    const small = makeOrb(50, 50, 0, 0, 10);
    const large = makeOrb(70, 50, 0, 0, 20);
    resolveOrbCollisions([small, large]);
    expect(large.position.x - 70).toBeLessThan(50 - small.position.x);
    expect(large.position.x - small.position.x).toBeCloseTo(30, 9);
  });

  it('handles coincident centers deterministically', () => {
    const a = makeOrb(50, 50, 10, 0);
    const b = makeOrb(50, 50, -10, 0);
    resolveOrbCollisions([a, b]);
    expect(Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y)).toBeCloseTo(20, 9);
    expect(Number.isFinite(a.velocity.x) && Number.isFinite(b.velocity.x)).toBe(true);
  });

  describe('never leaves two orbs heading almost the same way (§3.2)', () => {
    const angleBetween = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.acos(Math.min(1, (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))));

    it('uses 12 degrees', () => {
      expect(MIN_DIVERGENCE_RADIANS).toBeCloseTo((12 * Math.PI) / 180, 12);
    });

    it('turns touching twins (one behind the other, nearly the same velocity) apart to exactly 12°', () => {
      // From a real game: touching, rear one a hair faster towards the front one.
      const a = makeOrb(517.4, 68.1, 266.8, 137.1, 12);
      const b = makeOrb(540.9, 73.0, 266.6, 137.2, 12);
      b.position = { x: a.position.x + 23.4, y: a.position.y + 4.8 }; // 23.89 apart: slight overlap
      const speeds = [speedOf(a), speedOf(b)];
      expect(resolveOrbCollisions([a, b])).toHaveLength(1);
      expect(angleBetween(a.velocity, b.velocity)).toBeCloseTo(MIN_DIVERGENCE_RADIANS, 9);
      expect(speedOf(a)).toBeCloseTo(speeds[0] ?? 0, 9);
      expect(speedOf(b)).toBeCloseTo(speeds[1] ?? 0, 9);
    });

    it('turns each orb to its own side, so they drift apart and stop bouncing', () => {
      // Side by side, both heading right, the lower one drifting up into the upper one.
      const top = makeOrb(100, 50, 250, 0, 12);
      const bottom = makeOrb(100, 73.9, 250, -2, 12);
      const env: PhysicsEnvironment = { arena: { width: 2000, height: 2000 }, walls: [] };
      top.position = { x: 100, y: 1000 };
      bottom.position = { x: 100, y: 1023.9 };
      let bounces = 0;
      for (let i = 0; i < 60; i++) bounces += stepPhysics([top, bottom], env, 1 / 60).length;
      expect(bounces).toBe(1);
      expect(top.velocity.y).toBeLessThan(0); // upper one turned up
      expect(bottom.velocity.y).toBeGreaterThan(0); // lower one turned down
      // About 2 × 250 × sin 6° ≈ 52 units/s apart: well clear after one second.
      const distance = Math.hypot(bottom.position.x - top.position.x, bottom.position.y - top.position.y);
      expect(distance).toBeGreaterThan(24 + 40);
    });

    it('leaves collisions that end at least 12° apart unchanged', () => {
      // Head-on: they swap directions exactly, as before.
      const a = makeOrb(50, 50, 10, 0);
      const b = makeOrb(68, 50, -10, 0);
      resolveOrbCollisions([a, b]);
      expect(a.velocity.x).toBeCloseTo(-10, 9);
      expect(a.velocity.y).toBeCloseTo(0, 9);
      expect(b.velocity.x).toBeCloseTo(10, 9);
      expect(b.velocity.y).toBeCloseTo(0, 9);
    });

    it('does not turn orbs that are not bouncing (already separating)', () => {
      const a = makeOrb(50, 50, 10, 0);
      const b = makeOrb(60, 50, 10, 0.1);
      b.position = { x: 69, y: 50 };
      // Overlapping, same way, but b is ahead and moving away: no bounce, no turn.
      a.velocity = { x: 10, y: 0 };
      b.velocity = { x: 10.5, y: 0 };
      expect(resolveOrbCollisions([a, b])).toEqual([]);
      expect(a.velocity).toEqual({ x: 10, y: 0 });
      expect(b.velocity).toEqual({ x: 10.5, y: 0 });
    });
  });

  it('collides orbs during a physics step', () => {
    const a = makeOrb(60, 50, 40, 0);
    const b = makeOrb(140, 50, -40, 0);
    for (let i = 0; i < 120; i++) {
      stepPhysics([a, b], open, 1 / 120);
    }
    expect(a.velocity.x).toBeLessThan(0);
    expect(b.velocity.x).toBeGreaterThan(0);
  });
});

describe('captured and stopped orbs', () => {
  it('are not physically active', () => {
    expect(isPhysicallyActive(makeOrb(0, 0, 0, 0))).toBe(true);
    expect(isPhysicallyActive(makeOrb(0, 0, 0, 0, 10, { capture: 'captured' }))).toBe(false);
    expect(isPhysicallyActive(makeOrb(0, 0, 0, 0, 10, { movement: 'stopped' }))).toBe(false);
  });

  it('do not move', () => {
    const captured = makeOrb(50, 50, 30, 30, 10, { capture: 'captured', movement: 'stopped' });
    stepPhysics([captured], open, 1);
    expect(captured.position).toEqual({ x: 50, y: 50 });
  });

  it('do not collide with active orbs', () => {
    const captured = makeOrb(100, 50, 0, 0, 10, { capture: 'captured', movement: 'stopped' });
    const active = makeOrb(60, 50, 60, 0);
    for (let i = 0; i < 120; i++) {
      stepPhysics([captured, active], open, 1 / 120);
    }
    // The active orb passed straight through the captured orb's position.
    expect(active.position.x).toBeCloseTo(120, 6);
    expect(active.velocity).toEqual({ x: 60, y: 0 });
    expect(captured.position).toEqual({ x: 100, y: 50 });
  });
});

describe('collision reporting (REQUIREMENTS §5.5)', () => {
  it('reports a boundary bounce only when the orb was moving into the edge', () => {
    expect(resolveArenaBounds(makeOrb(5, 50, -10, 0), arena)).toBe(true);
    expect(resolveArenaBounds(makeOrb(195, 50, 10, 0), arena)).toBe(true);
    expect(resolveArenaBounds(makeOrb(100, 98, 0, 10), arena)).toBe(true);
    // Overlapping the edge but already moving away: pushed back in, no bounce.
    expect(resolveArenaBounds(makeOrb(5, 50, 10, 0), arena)).toBe(false);
    // Not touching any edge.
    expect(resolveArenaBounds(makeOrb(100, 50, 10, 10), arena)).toBe(false);
  });

  it('reports a corner hit as a single bounce', () => {
    expect(resolveArenaBounds(makeOrb(2, 1, -10, -5), arena)).toBe(true);
  });

  it('reports a wall bounce only when the orb was moving into the wall', () => {
    const w = wall(100, 0, 100, 100);
    expect(resolveWallCollision(makeOrb(95, 50, 10, 0), w)).toBe(true);
    expect(resolveWallCollision(makeOrb(95, 50, -10, 0), w)).toBe(false);
    expect(resolveWallCollision(makeOrb(50, 50, 10, 0), w)).toBe(false);
  });

  it('reports orb pairs that bounce, but not pairs already separating', () => {
    const a = makeOrb(50, 50, 10, 0);
    const b = makeOrb(65, 50, -10, 0);
    expect(resolveOrbCollisions([a, b])).toEqual([{ kind: 'orb', orbIds: [a.id, b.id] }]);

    const c = makeOrb(50, 50, -10, 0);
    const d = makeOrb(65, 50, 10, 0);
    expect(resolveOrbCollisions([c, d])).toEqual([]);
  });

  it('returns the bounces of a step, with the orb ids', () => {
    const toEdge = makeOrb(15, 50, -100, 0);
    const toWall = makeOrb(80, 30, 200, 0);
    const free = makeOrb(150, 50, 0, 10);
    const collisions = stepPhysics([toEdge, toWall, free], { arena, walls: [wall(100, 0, 100, 60)] }, 0.1);
    expect(collisions).toEqual(
      expect.arrayContaining([
        { kind: 'boundary', orbId: toEdge.id },
        { kind: 'wall', orbId: toWall.id },
      ]),
    );
    expect(collisions).toHaveLength(2);
  });

  it('reports nothing for orbs moving freely, or for captured orbs', () => {
    const captured = makeOrb(5, 50, -10, 0, 10, { capture: 'captured' });
    expect(stepPhysics([makeOrb(100, 50, 10, 0), captured], open, 0.1)).toEqual([]);
    expect(stepPhysics([makeOrb(5, 50, -10, 0)], open, 0)).toEqual([]);
  });

  it('does not report an orb resting against a wall again and again', () => {
    // Bounces once, then moves away: one collision over a whole second.
    const orb = makeOrb(80, 50, 50, 0);
    let count = 0;
    for (let i = 0; i < 60; i++) count += stepPhysics([orb], { arena: { width: 1000, height: 100 }, walls: [wall(100, 0, 100, 100)] }, 1 / 60).length;
    expect(count).toBe(1);
  });
});
