import { describe, it, expect } from 'vitest';
import { coreTimer, coreConstant } from './core';
import type { NodeContext } from '../graph/types';

function makeCtx(overrides: Partial<NodeContext> = {}): NodeContext {
  return {
    entityId: 'e1',
    entity: { vx: 0, vy: 0 },
    rng: () => 0,
    dt: 1 / 60,
    tick: 0,
    actionHeld: () => false,
    actionJustPressed: () => false,
    params: {},
    ...overrides
  };
}

describe('core.timer', () => {
  it('outputs tick=0 and elapsed=0 on first tick', () => {
    const r = coreTimer.evaluate({}, makeCtx({ tick: 0, dt: 1 / 60 }));
    expect(r['tick']).toBe(0);
    expect(r['elapsed']).toBeCloseTo(0);
  });

  it('outputs tick=60 and elapsed≈1.0 after one second of simulation', () => {
    const r = coreTimer.evaluate({}, makeCtx({ tick: 60, dt: 1 / 60 }));
    expect(r['tick']).toBe(60);
    expect(r['elapsed']).toBeCloseTo(1.0);
  });
});

describe('core.constant', () => {
  it('emits a numeric param value', () => {
    const r = coreConstant.evaluate({}, makeCtx({ params: { value: 42 } }));
    expect(r['value']).toBe(42);
  });

  it('emits a boolean param value', () => {
    const r = coreConstant.evaluate({}, makeCtx({ params: { value: true } }));
    expect(r['value']).toBe(true);
  });

  it('emits 0 when param value is absent', () => {
    const r = coreConstant.evaluate({}, makeCtx({ params: {} }));
    expect(r['value']).toBe(0);
  });
});
