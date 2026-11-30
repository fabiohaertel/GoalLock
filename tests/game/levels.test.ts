import { describe, expect, it } from 'vitest';
import { ARENA, DEFAULT_GAMEPLAY_CONFIG, createGameplayConfig } from '../../src/config/gameConfig';
import {
  CAPTURE_AREA_STEP_AFTER_TABLE,
  FIRST_LEVEL,
  LEVEL_LIMITS,
  LEVEL_TABLE,
  levelConfig,
  levelDefinition,
} from '../../src/game/levels';
import { createSeededRandom } from '../../src/physics/random';
import { createOrbs } from '../../src/physics/spawn';

describe('levelDefinition', () => {
  it('follows the D10 table for levels 1–10', () => {
    const rows = [
      [3, 220, 0.075, 4],
      [4, 230, 0.075, 4],
      [5, 240, 0.07, 3],
      [6, 250, 0.065, 3],
      [7, 250, 0.06, 3],
      [8, 260, 0.055, 3],
      [9, 270, 0.05, 3],
      [10, 280, 0.05, 2],
      [11, 290, 0.045, 2],
      [12, 300, 0.04, 2],
    ];
    expect(LEVEL_TABLE).toHaveLength(rows.length);
    rows.forEach(([orbCount, orbSpeed, maxCaptureAreaRatio, maxFailedAttempts], i) => {
      expect(levelDefinition(i + 1)).toEqual({ level: i + 1, orbCount, orbSpeed, maxCaptureAreaRatio, maxFailedAttempts });
    });
  });

  it('starts at level 1', () => {
    expect(FIRST_LEVEL).toBe(1);
  });

  it('halves the maximum capture area of the 2026-11-25 table on every table level', () => {
    const approved = [0.15, 0.15, 0.14, 0.13, 0.12, 0.11, 0.1, 0.1, 0.09, 0.08];
    approved.forEach((ratio, i) => {
      expect(levelDefinition(i + 1).maxCaptureAreaRatio).toBeCloseTo(ratio / 2, 12);
    });
  });

  it('adds one orb and shrinks the capture area by 0.25 points per level after level 10', () => {
    expect(CAPTURE_AREA_STEP_AFTER_TABLE).toBe(0.0025);
    expect(levelDefinition(11)).toEqual({ level: 11, orbCount: 13, orbSpeed: 300, maxCaptureAreaRatio: 0.0375, maxFailedAttempts: 2 });
    expect([11, 12, 13, 14].map((level) => levelDefinition(level).maxCaptureAreaRatio)).toEqual([
      0.0375, 0.035, 0.0325, 0.03,
    ]);
    expect(levelDefinition(14).orbCount).toBe(16);
  });

  it('reaches every limit at level 14', () => {
    expect(levelDefinition(13).maxCaptureAreaRatio).toBeGreaterThan(LEVEL_LIMITS.minCaptureAreaRatio);
    expect(levelDefinition(14)).toEqual({
      level: 14,
      orbCount: LEVEL_LIMITS.maxOrbCount,
      orbSpeed: LEVEL_LIMITS.maxOrbSpeed,
      maxCaptureAreaRatio: LEVEL_LIMITS.minCaptureAreaRatio,
      maxFailedAttempts: 2,
    });
    expect(LEVEL_LIMITS.minCaptureAreaRatio).toBe(0.03);
  });

  it('never goes past the limits, even at very high levels', () => {
    for (const level of [15, 16, 17, 50, 1000, 1_000_000]) {
      const definition = levelDefinition(level);
      expect(definition.orbCount).toBe(LEVEL_LIMITS.maxOrbCount);
      expect(definition.orbSpeed).toBe(LEVEL_LIMITS.maxOrbSpeed);
      expect(definition.maxCaptureAreaRatio).toBe(LEVEL_LIMITS.minCaptureAreaRatio);
      expect(definition.maxFailedAttempts).toBe(2);
    }
  });

  it('never gets easier from one level to the next', () => {
    for (let level = 1; level < 30; level++) {
      const current = levelDefinition(level);
      const next = levelDefinition(level + 1);
      expect(next.orbCount).toBeGreaterThanOrEqual(current.orbCount);
      expect(next.orbSpeed).toBeGreaterThanOrEqual(current.orbSpeed);
      expect(next.maxCaptureAreaRatio).toBeLessThanOrEqual(current.maxCaptureAreaRatio);
      // The area keeps getting smaller until it reaches its limit.
      if (current.maxCaptureAreaRatio > LEVEL_LIMITS.minCaptureAreaRatio && level >= 10) {
        expect(next.maxCaptureAreaRatio).toBeLessThan(current.maxCaptureAreaRatio);
      }
      expect(next.maxFailedAttempts).toBeLessThanOrEqual(current.maxFailedAttempts);
    }
  });

  it('rejects anything but an integer >= 1', () => {
    for (const level of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => levelDefinition(level)).toThrow(RangeError);
    }
  });

  it('is deterministic and immutable', () => {
    expect(levelDefinition(7)).toEqual(levelDefinition(7));
    expect(Object.isFrozen(levelDefinition(7))).toBe(true);
  });
});

describe('levelConfig', () => {
  it("sets the level's four values and keeps the rest of the base config", () => {
    const base = createGameplayConfig({ orbRadius: 10, minDrawingLength: 30 });
    expect(levelConfig(3, base)).toEqual({
      initialOrbCount: 5,
      orbRadius: 10,
      orbSpeed: 240,
      maxCaptureAreaRatio: 0.07,
      minDrawingLength: 30,
      maxFailedAttempts: 3,
    });
  });

  it('gives a valid, frozen config for every level up to well past the limits', () => {
    for (let level = 1; level <= 40; level++) {
      const config = levelConfig(level, DEFAULT_GAMEPLAY_CONFIG);
      expect(Object.isFrozen(config)).toBe(true);
      expect(config.orbRadius).toBe(DEFAULT_GAMEPLAY_CONFIG.orbRadius);
    }
  });

  it('rejects invalid levels', () => {
    expect(() => levelConfig(0, DEFAULT_GAMEPLAY_CONFIG)).toThrow(RangeError);
  });
});

describe('spawning the hardest level', () => {
  it('always places the maximum number of orbs without overlap', () => {
    const config = levelConfig(100, DEFAULT_GAMEPLAY_CONFIG);
    expect(config.initialOrbCount).toBe(LEVEL_LIMITS.maxOrbCount);
    for (let seed = 1; seed <= 200; seed++) {
      expect(createOrbs(config, ARENA, createSeededRandom(seed))).toHaveLength(LEVEL_LIMITS.maxOrbCount);
    }
  });
});
