import type { Polygon } from '../geometry/polygon';
import { distancePointToSegment } from '../geometry/segment';
import type { Vec2 } from '../geometry/vector';
import { netCords, type NetArea } from './goalNet';

/** How long a net moves after its region is captured, in seconds. */
export const NET_RIPPLE_SECONDS = 0.8;
/** Largest distance a cord point moves from its rest position, in arena units. */
export const NET_RIPPLE_AMPLITUDE = 5;
/**
 * The net is fixed at its frame: a cord point this close to the region's
 * boundary (arena units) moves proportionally less, and not at all on it.
 * Never smaller than the amplitude, so a point always moves less than its
 * distance to the boundary and the net stays inside its region.
 */
export const NET_RIPPLE_EDGE_MARGIN = 10;
/** Swings per second of the net. */
const FREQUENCY_HZ = 3.5;
/** Speed at which the ripple spreads out from the ball, in arena units per second. */
const WAVE_SPEED = 350;
/** Distance over which the ripple weakens by a factor e, in arena units. */
const FALLOFF_DISTANCE = 90;
/** Cords are split into points about this far apart, so they can bend. */
const POINT_SPACING = 5;

/** A point of a cord at rest, and how freely it moves (0 on the frame, 1 well inside). */
interface NetPoint {
  readonly rest: Vec2;
  readonly freedom: number;
}

interface Ripple {
  readonly strands: readonly (readonly NetPoint[])[];
  readonly impacts: readonly Vec2[];
  elapsed: number;
}

/**
 * The movement of a goal net when its region is captured (REQUIREMENTS §5.4):
 * the cords bulge out from each captured ball and swing back and forth in a
 * damped wave spreading from the ball, fixed at the region's boundary, until
 * the net is back at rest. Purely visual and driven by elapsed time.
 */
export class NetRipple {
  private readonly ripples = new Map<NetArea, Ripple>();

  /** Starts moving the net of a newly captured area, hit by balls at `impacts`. */
  start(area: NetArea, impacts: readonly Vec2[]): void {
    if (impacts.length === 0) return;
    this.ripples.set(area, { strands: netStrands(area), impacts: impacts.map((p) => ({ x: p.x, y: p.y })), elapsed: 0 });
  }

  tick(seconds: number): void {
    if (!(seconds > 0)) return;
    for (const [area, ripple] of this.ripples) {
      ripple.elapsed += seconds;
      if (ripple.elapsed >= NET_RIPPLE_SECONDS) this.ripples.delete(area);
    }
  }

  /** Ends every movement in progress (restart, next level): all nets are at rest. */
  clear(): void {
    this.ripples.clear();
  }

  /** Number of nets currently moving. */
  get active(): number {
    return this.ripples.size;
  }

  /**
   * The area's net cords as polylines at their current position, or
   * `undefined` when the net is at rest (draw its straight cords instead).
   */
  cords(area: NetArea): Vec2[][] | undefined {
    const ripple = this.ripples.get(area);
    if (ripple === undefined) return undefined;
    return ripple.strands.map((strand) =>
      strand.map((point) => {
        const offset = rippleOffset(point.rest, ripple.impacts, ripple.elapsed);
        return { x: point.rest.x + offset.x * point.freedom, y: point.rest.y + offset.y * point.freedom };
      }),
    );
  }
}

/**
 * How far the ripple moves a free cord point at `point`, `elapsed` seconds
 * after balls hit the net at `impacts`. Each ball pushes the cords away from
 * itself, then they swing back and forth; the wave reaches farther points
 * later and weaker, and dies down to zero at `NET_RIPPLE_SECONDS`. The
 * combined movement is never longer than `NET_RIPPLE_AMPLITUDE`.
 */
export function rippleOffset(point: Vec2, impacts: readonly Vec2[], elapsed: number): Vec2 {
  if (!(elapsed > 0) || elapsed >= NET_RIPPLE_SECONDS) return { x: 0, y: 0 };
  const fade = (1 - elapsed / NET_RIPPLE_SECONDS) ** 2;
  let x = 0;
  let y = 0;
  for (const impact of impacts) {
    const dx = point.x - impact.x;
    const dy = point.y - impact.y;
    const distance = Math.hypot(dx, dy);
    const sinceArrival = elapsed - distance / WAVE_SPEED;
    if (distance <= 1e-9 || sinceArrival <= 0) continue;
    const swing = Math.sin(2 * Math.PI * FREQUENCY_HZ * sinceArrival);
    const size = (NET_RIPPLE_AMPLITUDE * fade * swing * Math.exp(-distance / FALLOFF_DISTANCE)) / distance;
    x += dx * size;
    y += dy * size;
  }
  const length = Math.hypot(x, y);
  if (length <= NET_RIPPLE_AMPLITUDE) return { x, y };
  const clamp = NET_RIPPLE_AMPLITUDE / length;
  return { x: x * clamp, y: y * clamp };
}

/** The area's net cords, split into points that know how close they are to the frame. */
function netStrands(area: NetArea): NetPoint[][] {
  const rings = [area.outline, ...area.holes];
  return netCords(area).map((cord) => {
    const dx = cord.b.x - cord.a.x;
    const dy = cord.b.y - cord.a.y;
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dy) / POINT_SPACING));
    const strand: NetPoint[] = [];
    for (let i = 0; i <= pieces; i++) {
      const rest = i === pieces ? cord.b : { x: cord.a.x + (dx * i) / pieces, y: cord.a.y + (dy * i) / pieces };
      strand.push({ rest, freedom: Math.min(1, distanceToRings(rest, rings) / NET_RIPPLE_EDGE_MARGIN) });
    }
    return strand;
  });
}

function distanceToRings(point: Vec2, rings: readonly Polygon[]): number {
  let nearest = Infinity;
  for (const ring of rings) {
    ring.forEach((a, index) => {
      const b = ring[(index + 1) % ring.length] as Vec2;
      nearest = Math.min(nearest, distancePointToSegment(point, { a, b }));
    });
  }
  return nearest;
}
