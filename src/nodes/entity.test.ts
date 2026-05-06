import { describe, it, expect } from 'vitest';
import { entitySetVelocityFromAxes, entityApplyForce } from './entity';
import type { NodeContext, MutableEntityRef } from '../graph/types';

function makeCtx(entity: MutableEntityRef, params: Record<string, unknown>): NodeContext {
  return {
    entityId: 'e1',
    entity,
    rng: () => 0,
    dt: 1 / 60,
    tick: 0,
    actionHeld: () => false,
    actionJustPressed: () => false,
    params
  };
}

describe('entity.setVelocityFromAxes', () => {
  it('sets vx=+speed when right=true', () => {
    const entity = { vx: 0, vy: 0 };
    entitySetVelocityFromAxes.evaluate(
      { left: false, right: true, up: false, down: false },
      makeCtx(entity, { speed: 200 })
    );
    expect(entity.vx).toBe(200);
    expect(entity.vy).toBe(0);
  });

  it('sets vx=-speed when left=true', () => {
    const entity = { vx: 0, vy: 0 };
    entitySetVelocityFromAxes.evaluate(
      { left: true, right: false, up: false, down: false },
      makeCtx(entity, { speed: 150 })
    );
    expect(entity.vx).toBe(-150);
  });

  it('sets vy=-speed when up=true (canvas y-axis: up is negative)', () => {
    const entity = { vx: 0, vy: 0 };
    entitySetVelocityFromAxes.evaluate(
      { left: false, right: false, up: true, down: false },
      makeCtx(entity, { speed: 100 })
    );
    expect(entity.vy).toBe(-100);
  });

  it('sets vy=+speed when down=true', () => {
    const entity = { vx: 0, vy: 0 };
    entitySetVelocityFromAxes.evaluate(
      { left: false, right: false, up: false, down: true },
      makeCtx(entity, { speed: 100 })
    );
    expect(entity.vy).toBe(100);
  });

  it('sets vx=0 vy=0 when no direction is pressed (overrides existing velocity)', () => {
    const entity = { vx: 99, vy: 99 };
    entitySetVelocityFromAxes.evaluate(
      { left: false, right: false, up: false, down: false },
      makeCtx(entity, { speed: 200 })
    );
    expect(entity.vx).toBe(0);
    expect(entity.vy).toBe(0);
  });

  it('cancels to vx=0 when left+right both true', () => {
    const entity = { vx: 0, vy: 0 };
    entitySetVelocityFromAxes.evaluate(
      { left: true, right: true, up: false, down: false },
      makeCtx(entity, { speed: 200 })
    );
    expect(entity.vx).toBe(0);
  });

  it('cancels to vy=0 when up+down both true', () => {
    const entity = { vx: 0, vy: 0 };
    entitySetVelocityFromAxes.evaluate(
      { left: false, right: false, up: true, down: true },
      makeCtx(entity, { speed: 200 })
    );
    expect(entity.vy).toBe(0);
  });

  it('returns an empty outputs object', () => {
    const entity = { vx: 0, vy: 0 };
    const result = entitySetVelocityFromAxes.evaluate(
      { left: true, right: false, up: false, down: false },
      makeCtx(entity, { speed: 100 })
    );
    expect(result).toEqual({});
  });

  it('throws when speed param is missing', () => {
    const entity = { vx: 0, vy: 0 };
    expect(() =>
      entitySetVelocityFromAxes.evaluate(
        { left: true, right: false, up: false, down: false },
        makeCtx(entity, {})
      )
    ).toThrow(/speed/i);
  });
});

describe('entity.applyForce', () => {
  it('adds fx and fy to entity velocity when active=true', () => {
    const entity = { vx: 10, vy: 5 };
    entityApplyForce.evaluate({ active: true }, makeCtx(entity, { fx: 3, fy: -2 }));
    expect(entity.vx).toBe(13);
    expect(entity.vy).toBe(3);
  });

  it('does not modify velocity when active=false', () => {
    const entity = { vx: 10, vy: 5 };
    entityApplyForce.evaluate({ active: false }, makeCtx(entity, { fx: 100, fy: 100 }));
    expect(entity.vx).toBe(10);
    expect(entity.vy).toBe(5);
  });

  it('returns an empty outputs object', () => {
    const entity = { vx: 0, vy: 0 };
    const result = entityApplyForce.evaluate({ active: false }, makeCtx(entity, { fx: 0, fy: 0 }));
    expect(result).toEqual({});
  });

  it('throws when fx param is missing', () => {
    const entity = { vx: 0, vy: 0 };
    expect(() =>
      entityApplyForce.evaluate({ active: false }, makeCtx(entity, { fy: 1 }))
    ).toThrow(/fx/i);
  });

  it('throws when fy param is missing', () => {
    const entity = { vx: 0, vy: 0 };
    expect(() =>
      entityApplyForce.evaluate({ active: false }, makeCtx(entity, { fx: 1 }))
    ).toThrow(/fy/i);
  });
});
