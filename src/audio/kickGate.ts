import type { OrbCollision } from '../physics/simulation';

/**
 * A new bounce between the same two orbs within this many seconds of their
 * previous bounce is silent (REQUIREMENTS §5.5).
 */
export const REPEAT_BOUNCE_SILENCE_SECONDS = 0.25;

/**
 * Decides which collisions are heard (REQUIREMENTS §5.5). Two orbs stuck in
 * contact can bounce off each other on every frame, which would sound like
 * radio static: a pair that bounced less than `REPEAT_BOUNCE_SILENCE_SECONDS`
 * ago is silent, so a pair that keeps bouncing makes one kick at its first
 * contact. Boundary and wall bounces are always heard. Pure, apart from the
 * remembered bounce times.
 */
export class KickGate {
  /** Time of each pair's latest bounce, heard or not, keyed by `pairKey`. */
  private readonly lastBounce = new Map<string, number>();

  /**
   * The collisions of one batch (one frame) that make a sound, at `time`
   * seconds on a clock that never goes back. Remembers every orb–orb bounce.
   */
  audible(collisions: readonly OrbCollision[], time: number): OrbCollision[] {
    const heard: OrbCollision[] = [];
    const bouncedNow = new Set<string>();
    for (const collision of collisions) {
      if (collision.kind !== 'orb') {
        heard.push(collision);
        continue;
      }
      // Judged against bounces before this batch, so a pair reported several times in one batch is one contact.
      const key = pairKey(collision.orbIds);
      const previous = this.lastBounce.get(key);
      if (previous === undefined || time - previous >= REPEAT_BOUNCE_SILENCE_SECONDS) heard.push(collision);
      bouncedNow.add(key);
    }
    for (const key of bouncedNow) this.lastBounce.set(key, time);
    this.forgetOlderThan(time - REPEAT_BOUNCE_SILENCE_SECONDS);
    return heard;
  }

  /** Forgets every bounce (restart, next level: orb ids start over). */
  clear(): void {
    this.lastBounce.clear();
  }

  private forgetOlderThan(cutoff: number): void {
    for (const [key, time] of this.lastBounce) {
      if (time < cutoff) this.lastBounce.delete(key);
    }
  }
}

/** The same key for a pair whatever the order of its ids. */
function pairKey([a, b]: readonly [number, number]): string {
  return a < b ? `${String(a)}-${String(b)}` : `${String(b)}-${String(a)}`;
}
