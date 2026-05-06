import { describe, it, expect } from 'vitest';
import { TickDefinition } from './tick';
import { InputDefinition } from './input';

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
