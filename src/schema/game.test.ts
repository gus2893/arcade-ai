import { describe, it, expect } from 'vitest';
import { TickDefinition } from './tick';
import { InputDefinition } from './input';
import { EntityDefinition } from './entity';
import { SceneDefinition } from './scene';
import { GameDefinition, validateGame } from './game';
import helloGame from '../../examples/hello.game.json';
import spriteGame from '../../examples/sprite.game.json';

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

describe('SceneDefinition', () => {
  it('applies background default #000000 when omitted', () => {
    const r = SceneDefinition.parse({ id: 's', width: 800, height: 600, entities: [] });
    expect(r.background).toBe('#000000');
  });

  it('rejects width <= 0', () => {
    expect(() =>
      SceneDefinition.parse({ id: 's', width: -1, height: 600, entities: [] })
    ).toThrow();
  });

  it('rejects height <= 0', () => {
    expect(() =>
      SceneDefinition.parse({ id: 's', width: 800, height: 0, entities: [] })
    ).toThrow();
  });
});

const minimalGame = {
  version: '1',
  title: 'Test Game',
  tick: { hz: 60, seed: 0 },
  input: { bindings: [] },
  scenes: [
    {
      id: 'main',
      background: '#000000',
      width: 800,
      height: 600,
      entities: []
    }
  ]
};

describe('GameDefinition', () => {
  it('parses a minimal valid game', () => {
    const r = validateGame(minimalGame);
    expect(r.version).toBe('1');
    expect(r.title).toBe('Test Game');
    expect(r.scenes).toHaveLength(1);
  });

  it('rejects wrong version literal', () => {
    expect(() => validateGame({ ...minimalGame, version: '2' })).toThrow();
  });

  it('rejects empty scenes array', () => {
    expect(() => validateGame({ ...minimalGame, scenes: [] })).toThrow();
  });

  it('rejects missing title', () => {
    const { title: _t, ...rest } = minimalGame;
    expect(() => validateGame(rest)).toThrow();
  });

  it('parses a game with an entity and graph', () => {
    const r = validateGame({
      ...minimalGame,
      scenes: [
        {
          ...minimalGame.scenes[0],
          entities: [
            {
              id: 'player',
              x: 400,
              y: 300,
              shape: { type: 'rect', w: 32, h: 32, color: '#4ade80' },
              graph: {
                nodes: [{ id: 'left', type: 'input.action', params: { action: 'left' } }],
                edges: []
              }
            }
          ]
        }
      ]
    });
    expect(r.scenes[0]?.entities[0]?.graph?.nodes).toHaveLength(1);
  });

  it('validateGame throws with a field-level message for invalid input', () => {
    try {
      validateGame({
        version: '1',
        title: 'T',
        tick: { seed: 0 },
        input: { bindings: [] },
        scenes: []
      });
      expect.fail('should have thrown');
    } catch (e: unknown) {
      expect(String(e)).toMatch(/scenes/i);
    }
  });
});

describe('hello.game.json', () => {
  it('parses the canonical example without errors', () => {
    const r = validateGame(helloGame);
    expect(r.title).toBe('Hello Arcade');
    expect(r.tick.hz).toBe(60);
    expect(r.tick.seed).toBe(12345);
    expect(r.input.bindings).toHaveLength(4);
    expect(r.scenes[0]?.entities[0]?.id).toBe('player');
    expect(r.scenes[0]?.entities[0]?.graph?.nodes).toHaveLength(5);
    expect(r.scenes[0]?.entities[0]?.graph?.edges).toHaveLength(4);
    expect(r.scenes[0]?.entities[0]?.graph?.edges[0]).toMatchObject({
      from: 'left:held',
      to: 'vel:left'
    });
  });
});

describe('sprite shape', () => {
  const validSprite = {
    id: 'hero',
    x: 100,
    y: 100,
    shape: { type: 'sprite', atlas: 'player', frame: 0 },
  };

  it('accepts valid sprite shape', () => {
    expect(() => EntityDefinition.parse(validSprite)).not.toThrow();
  });

  it('accepts sprite with optional w, h, flipX, flipY', () => {
    expect(() =>
      EntityDefinition.parse({
        ...validSprite,
        shape: { type: 'sprite', atlas: 'player', frame: 2, w: 48, h: 48, flipX: true, flipY: false },
      })
    ).not.toThrow();
  });

  it('rejects sprite with empty atlas', () => {
    expect(() =>
      EntityDefinition.parse({ ...validSprite, shape: { type: 'sprite', atlas: '', frame: 0 } })
    ).toThrow();
  });

  it('rejects sprite with negative frame', () => {
    expect(() =>
      EntityDefinition.parse({ ...validSprite, shape: { type: 'sprite', atlas: 'player', frame: -1 } })
    ).toThrow();
  });

  it('rejects sprite with fractional frame', () => {
    expect(() =>
      EntityDefinition.parse({ ...validSprite, shape: { type: 'sprite', atlas: 'player', frame: 0.5 } })
    ).toThrow();
  });

  it('rejects sprite with missing atlas field', () => {
    expect(() =>
      EntityDefinition.parse({
        id: 'hero', x: 100, y: 100,
        shape: { type: 'sprite', frame: 0 },
      })
    ).toThrow();
  });

  it('rejects sprite with missing frame field', () => {
    expect(() =>
      EntityDefinition.parse({
        id: 'hero', x: 100, y: 100,
        shape: { type: 'sprite', atlas: 'player' },
      })
    ).toThrow();
  });
});

describe('GameDefinition atlases field', () => {
  const baseGame = {
    version: '1',
    title: 'Sprite Test',
    tick: { hz: 60, seed: 0 },
    input: { bindings: [] },
    scenes: [{ id: 'main', width: 800, height: 600, entities: [] }],
  };

  it('accepts game without atlases and defaults to empty array', () => {
    const result = GameDefinition.parse(baseGame);
    expect(result.atlases).toEqual([]);
  });

  it('accepts game with valid atlases array', () => {
    const result = GameDefinition.parse({
      ...baseGame,
      atlases: [{ id: 'player', url: '/sprites/player.png', frameW: 32, frameH: 32 }],
    });
    expect(result.atlases).toHaveLength(1);
    expect(result.atlases[0]?.id).toBe('player');
  });

  it('rejects atlas with zero frameW', () => {
    expect(() =>
      GameDefinition.parse({
        ...baseGame,
        atlases: [{ id: 'p', url: '/p.png', frameW: 0, frameH: 32 }],
      })
    ).toThrow();
  });

  it('rejects atlas with empty id', () => {
    expect(() =>
      GameDefinition.parse({
        ...baseGame,
        atlases: [{ id: '', url: '/p.png', frameW: 32, frameH: 32 }],
      })
    ).toThrow();
  });
});

describe('sprite.game.json canonical example', () => {
  it('parses successfully with atlas and sprite entity', () => {
    const result = GameDefinition.parse(spriteGame);
    expect(result.atlases).toHaveLength(1);
    expect(result.atlases[0]!.id).toBe('player');
    const hero = result.scenes[0]!.entities[0]!;
    expect(hero.shape.type).toBe('sprite');
  });
});
