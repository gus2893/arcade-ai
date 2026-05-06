import { describe, it, expect } from 'vitest';
import { createGameState, tick } from './loop';
import { validateGame } from '../schema/game';
import type { NodeType } from '../graph/types';
import { entitySetVelocityFromAxes } from '../nodes/entity';
import { inputAction } from '../nodes/input';

const emptyRegistry = new Map<string, NodeType>();

const minimalGameRaw = {
  version: '1',
  title: 'Det Test',
  tick: { hz: 60, seed: 42 },
  input: { bindings: [] },
  scenes: [
    {
      id: 'main',
      background: '#000000',
      width: 800,
      height: 600,
      entities: [
        {
          id: 'e1',
          x: 400,
          y: 300,
          shape: { type: 'rect', w: 16, h: 16, color: '#ffffff' }
        }
      ]
    }
  ]
};

describe('createGameState', () => {
  it('initializes entity position from definition', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    expect(state.scene.entities[0]?.x).toBe(400);
    expect(state.scene.entities[0]?.y).toBe(300);
  });

  it('initializes entity velocity to zero', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    expect(state.scene.entities[0]?.vx).toBe(0);
    expect(state.scene.entities[0]?.vy).toBe(0);
  });

  it('initializes tick counter to zero', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    expect(state.scene.tick).toBe(0);
  });
});

describe('tick', () => {
  it('increments tick counter', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    tick(state, 1 / 60);
    tick(state, 1 / 60);
    expect(state.scene.tick).toBe(2);
  });

  it('accumulates elapsed time', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    tick(state, 1 / 60);
    tick(state, 1 / 60);
    expect(state.scene.elapsed).toBeCloseTo(2 / 60);
  });

  it('applies velocity to entity position', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    state.scene.entities[0]!.vx = 60;
    tick(state, 1);
    expect(state.scene.entities[0]!.x).toBe(460);
  });

  it('clamps entity x to scene width', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    state.scene.entities[0]!.vx = 10000;
    tick(state, 1);
    expect(state.scene.entities[0]!.x).toBe(800);
  });

  it('clamps entity y to scene height', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    state.scene.entities[0]!.vy = 10000;
    tick(state, 1);
    expect(state.scene.entities[0]!.y).toBe(600);
  });

  it('clamps entity position to minimum 0', () => {
    const state = createGameState(validateGame(minimalGameRaw), emptyRegistry);
    state.scene.entities[0]!.vx = -10000;
    state.scene.entities[0]!.vy = -10000;
    tick(state, 1);
    expect(state.scene.entities[0]!.x).toBe(0);
    expect(state.scene.entities[0]!.y).toBe(0);
  });
});

describe('determinism', () => {
  it('two instances from the same def produce identical state at tick 100', () => {
    const def = validateGame(minimalGameRaw);
    const state1 = createGameState(def, emptyRegistry);
    const state2 = createGameState(def, emptyRegistry);
    const dt = 1 / 60;

    for (let i = 0; i < 100; i++) {
      tick(state1, dt);
      tick(state2, dt);
    }

    expect(state1.scene.entities[0]!.x).toBe(state2.scene.entities[0]!.x);
    expect(state1.scene.entities[0]!.y).toBe(state2.scene.entities[0]!.y);
    expect(state1.scene.tick).toBe(100);
    expect(state2.scene.tick).toBe(100);
  });
});

const fullRegistry = new Map<string, NodeType>([
  [entitySetVelocityFromAxes.type, entitySetVelocityFromAxes],
  [inputAction.type, inputAction],
]);

const gameWithGraphRaw = {
  version: '1',
  title: 'Graph Integration Test',
  tick: { hz: 60, seed: 0 },
  input: { bindings: [{ action: 'right', keys: ['ArrowRight'] }] },
  scenes: [
    {
      id: 'main',
      background: '#000000',
      width: 800,
      height: 600,
      entities: [
        {
          id: 'player',
          x: 400,
          y: 300,
          shape: { type: 'rect', w: 32, h: 32, color: '#fff' },
          graph: {
            nodes: [
              { id: 'r', type: 'input.action', params: { action: 'right' } },
              { id: 'vel', type: 'entity.setVelocityFromAxes', params: { speed: 200 } }
            ],
            edges: [{ from: 'r:held', to: 'vel:right' }]
          }
        }
      ]
    }
  ]
};

describe('tick with live graph', () => {
  it('entity moves right when the right action is held', () => {
    const state = createGameState(validateGame(gameWithGraphRaw), fullRegistry);
    state.heldActions.add('right');
    tick(state, 1 / 60);
    expect(state.scene.entities[0]!.x).toBeGreaterThan(400);
    expect(state.scene.entities[0]!.y).toBe(300);
  });

  it('entity does not move when no action is held', () => {
    const state = createGameState(validateGame(gameWithGraphRaw), fullRegistry);
    tick(state, 1 / 60);
    expect(state.scene.entities[0]!.x).toBe(400);
  });
});
