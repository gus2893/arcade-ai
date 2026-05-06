import { describe, it, expect } from 'vitest';
import { AtlasDefinition } from './atlas';

const valid = { id: 'player', url: '/sprites/player.png', frameW: 32, frameH: 32 };

describe('AtlasDefinition', () => {
  it('accepts a valid atlas definition', () => {
    expect(() => AtlasDefinition.parse(valid)).not.toThrow();
  });

  it('rejects empty id', () => {
    expect(() => AtlasDefinition.parse({ ...valid, id: '' })).toThrow();
  });

  it('rejects empty url', () => {
    expect(() => AtlasDefinition.parse({ ...valid, url: '' })).toThrow();
  });

  it('rejects zero frameW', () => {
    expect(() => AtlasDefinition.parse({ ...valid, frameW: 0 })).toThrow();
  });

  it('rejects negative frameW', () => {
    expect(() => AtlasDefinition.parse({ ...valid, frameW: -1 })).toThrow();
  });

  it('rejects negative frameH', () => {
    expect(() => AtlasDefinition.parse({ ...valid, frameH: -1 })).toThrow();
  });

  it('rejects fractional frameW', () => {
    expect(() => AtlasDefinition.parse({ ...valid, frameW: 32.5 })).toThrow();
  });

  it('rejects fractional frameH', () => {
    expect(() => AtlasDefinition.parse({ ...valid, frameH: 16.1 })).toThrow();
  });
});
