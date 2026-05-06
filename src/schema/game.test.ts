import { describe, it, expect } from 'vitest';
import { TickDefinition } from './tick';
import { InputDefinition } from './input';
import { EntityDefinition } from './entity';

describe('TickDefinition', () => {
  it('parses valid tick config', () => {
    const r = TickDefinition.parse({ hz: 60, seed: 12345 });
    expect(r.hz).toBe(60);
    expect(r.seed).toBe(12345);
  });

  it('applies default hz of 60 when omitted', () => {
    const r = TickDefinition.parse({ seed: 0 });
    expect(r.hz).toBe(60);
  });

  it('rejects hz above 120', () => {
    expect(() => TickDefinition.parse({ hz: 121, seed: 0 })).toThrow();
  });

  it('rejects hz below 1', () => {
    expect(() => TickDefinition.parse({ hz: 0, seed: 0 })).toThrow();
  });

  it('rejects missing seed', () => {
    expect(() => TickDefinition.parse({ hz: 60 })).toThrow();
  });
});

describe('InputDefinition', () => {
  it('parses valid bindings', () => {
    const r = InputDefinition.parse({
      bindings: [{ action: 'left', keys: ['ArrowLeft', 'KeyA'] }]
    });
    expect(r.bindings[0]?.action).toBe('left');
    expect(r.bindings[0]?.keys).toHaveLength(2);
  });

  it('accepts empty bindings array', () => {
    const r = InputDefinition.parse({ bindings: [] });
    expect(r.bindings).toHaveLength(0);
  });

  it('rejects binding with empty action name', () => {
    expect(() =>
      InputDefinition.parse({ bindings: [{ action: '', keys: ['ArrowLeft'] }] })
    ).toThrow();
  });

  it('rejects binding with empty keys array', () => {
    expect(() =>
      InputDefinition.parse({ bindings: [{ action: 'left', keys: [] }] })
    ).toThrow();
  });
});

describe('EntityDefinition', () => {
  it('parses a rect entity with no graph', () => {
    const r = EntityDefinition.parse({
      id: 'player',
      x: 100,
      y: 200,
      shape: { type: 'rect', w: 32, h: 32, color: '#ff0000' }
    });
    expect(r.id).toBe('player');
    expect(r.shape.type).toBe('rect');
    expect(r.graph).toBeUndefined();
  });

  it('parses a circle entity', () => {
    const r = EntityDefinition.parse({
      id: 'ball',
      x: 0,
      y: 0,
      shape: { type: 'circle', r: 16, color: '#00ff00' }
    });
    expect(r.shape.type).toBe('circle');
  });

  it('parses an entity with a node graph', () => {
    const r = EntityDefinition.parse({
      id: 'player',
      x: 400,
      y: 300,
      shape: { type: 'rect', w: 16, h: 16, color: '#fff' },
      graph: {
        nodes: [{ id: 'n', type: 'core.timer' }],
        edges: []
      }
    });
    expect(r.graph?.nodes).toHaveLength(1);
  });

  it('rejects unknown shape type', () => {
    expect(() =>
      EntityDefinition.parse({ id: 'x', x: 0, y: 0, shape: { type: 'triangle' } })
    ).toThrow();
  });

  it('rejects rect missing w field', () => {
    expect(() =>
      EntityDefinition.parse({ id: 'x', x: 0, y: 0, shape: { type: 'rect', h: 10, color: '#fff' } })
    ).toThrow();
  });
});
