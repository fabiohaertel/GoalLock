import { describe, expect, it } from 'vitest';
import { KickGate, REPEAT_BOUNCE_SILENCE_SECONDS } from '../../src/audio/kickGate';
import type { OrbCollision } from '../../src/physics/simulation';

const FRAME = 1 / 60;
const pair = (a: number, b: number): OrbCollision => ({ kind: 'orb', orbIds: [a, b] });
const wall = (orbId: number): OrbCollision => ({ kind: 'wall', orbId });
const boundary = (orbId: number): OrbCollision => ({ kind: 'boundary', orbId });

describe('KickGate: repeated bounces of the same two orbs are silent (REQUIREMENTS §5.5)', () => {
  it('waits 0.25 s', () => {
    expect(REPEAT_BOUNCE_SILENCE_SECONDS).toBe(0.25);
  });

  it('hears the first bounce of a pair', () => {
    expect(new KickGate().audible([pair(1, 2)], 0)).toEqual([pair(1, 2)]);
  });

  it('plays one kick for a pair that keeps bouncing on every frame', () => {
    const gate = new KickGate();
    let heard = 0;
    for (let frame = 0; frame < 180; frame++) heard += gate.audible([pair(1, 2)], frame * FRAME).length;
    expect(heard).toBe(1);
  });

  it('hears the pair again once it has gone 0.25 s without bouncing', () => {
    const gate = new KickGate();
    gate.audible([pair(1, 2)], 0);
    expect(gate.audible([pair(1, 2)], 0.2)).toEqual([]);
    // 0.2 s was a bounce too: the quiet time counts from it.
    expect(gate.audible([pair(1, 2)], 0.4)).toEqual([]);
    expect(gate.audible([pair(1, 2)], 0.65)).toEqual([pair(1, 2)]);
  });

  it('treats a pair the same whatever the order of its ids', () => {
    const gate = new KickGate();
    gate.audible([pair(1, 2)], 0);
    expect(gate.audible([pair(2, 1)], FRAME)).toEqual([]);
  });

  it('does not silence other pairs, walls or boundaries', () => {
    const gate = new KickGate();
    gate.audible([pair(1, 2)], 0);
    expect(gate.audible([pair(1, 2), pair(1, 3), wall(1), boundary(2)], FRAME)).toEqual([
      pair(1, 3),
      wall(1),
      boundary(2),
    ]);
    // Walls and boundaries are always heard, however often.
    expect(gate.audible([wall(1), boundary(1)], 2 * FRAME)).toEqual([wall(1), boundary(1)]);
  });

  it('counts a pair reported several times in one batch as one contact', () => {
    const gate = new KickGate();
    expect(gate.audible([pair(1, 2), pair(1, 2)], 0)).toEqual([pair(1, 2), pair(1, 2)]);
    expect(gate.audible([pair(1, 2), pair(1, 2)], FRAME)).toEqual([]);
  });

  it('forgets every bounce on clear (restart, next level)', () => {
    const gate = new KickGate();
    gate.audible([pair(1, 2)], 0);
    gate.clear();
    expect(gate.audible([pair(1, 2)], FRAME)).toEqual([pair(1, 2)]);
  });
});
