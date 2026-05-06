import { describe, it, expect } from 'vitest';
import { createRng } from './rng';

describe('createRng', () => {
  it('returns values in [0, 1)', () => {
    const rng = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces identical sequences from the same seed', () => {
    const rng1 = createRng(12345);
    const rng2 = createRng(12345);
    for (let i = 0; i < 100; i++) {
      expect(rng1()).toBe(rng2());
    }
  });

  it('produces different sequences from different seeds', () => {
    const rng1 = createRng(1);
    const rng2 = createRng(2);
    const v1 = Array.from({ length: 10 }, () => rng1());
    const v2 = Array.from({ length: 10 }, () => rng2());
    expect(v1).not.toEqual(v2);
  });

  it('advances state on each call', () => {
    const rng = createRng(99);
    expect(rng()).not.toBe(rng());
  });
});
