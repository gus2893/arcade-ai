import { describe, it, expect } from 'vitest';
import { inputAction } from './input';
import type { NodeContext } from '../graph/types';

function makeCtx(held: string[], justPressed: string[]): NodeContext {
  return {
    entityId: 'e1',
    entity: { vx: 0, vy: 0 },
    rng: () => 0,
    dt: 1 / 60,
    tick: 0,
    actionHeld: (a) => held.includes(a),
    actionJustPressed: (a) => justPressed.includes(a),
    params: { action: 'left' }
  };
}

describe('input.action', () => {
  it('outputs held=true when action is held', () => {
    const r = inputAction.evaluate({}, makeCtx(['left'], []));
    expect(r['held']).toBe(true);
    expect(r['justPressed']).toBe(false);
  });

  it('outputs held=false when action is not held', () => {
    const r = inputAction.evaluate({}, makeCtx([], []));
    expect(r['held']).toBe(false);
  });

  it('outputs justPressed=true when action was just pressed', () => {
    const r = inputAction.evaluate({}, makeCtx(['left'], ['left']));
    expect(r['justPressed']).toBe(true);
  });

  it('reads action name from ctx.params', () => {
    const ctx = makeCtx(['right'], []);
    ctx.params = { action: 'right' };
    const r = inputAction.evaluate({}, ctx);
    expect(r['held']).toBe(true);
  });

  it('outputs held=false for a different unheld action', () => {
    const ctx = makeCtx(['right'], []);
    ctx.params = { action: 'left' };
    const r = inputAction.evaluate({}, ctx);
    expect(r['held']).toBe(false);
  });

  it('throws when action param is missing', () => {
    const ctx = makeCtx(['left'], []);
    ctx.params = {};
    expect(() => inputAction.evaluate({}, ctx)).toThrow(/action/i);
  });
});
