# arcade-ai Epic 001: Foundation Loop — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a runnable 2D arcade game engine that loads a `.game.json` file and renders a player-controlled entity on an HTML canvas.

**Architecture:** JSON-first engine — a `GameDefinition` Zod schema is the sole authoring contract; no TypeScript SDK for game authors. A reactive node-graph evaluator runs per-entity each tick inside a fixed-timestep accumulator loop, with a pure-function Canvas 2D renderer.

**Tech Stack:** TypeScript 5.x (strict + noUncheckedIndexedAccess + noImplicitOverride), Zod 3.x, Vite 5.x (dev server), Vitest 2.x (unit tests), pnpm

---

## File Map

```
arcade-ai/
  src/
    schema/
      tick.ts              TickDefinition Zod schema
      input.ts             InputDefinition + InputBinding Zod schemas
      node-graph.ts        NodeGraphDefinition Zod schema
      entity.ts            EntityDefinition + ShapeDefinition Zod schemas
      scene.ts             SceneDefinition Zod schema
      game.ts              GameDefinition root schema + validateGame()
      game.test.ts         Schema tests: Tick, Input, Entity, Scene, Game (built up over tasks 2/4/5/17)
      node-graph.test.ts   Schema tests: NodeGraphDefinition
    graph/
      types.ts             NodeType, NodeContext, PortValue, MutableEntityRef interfaces
      registry.ts          globalRegistry Map<string, NodeType>
      evaluator.ts         buildEvaluator — topological sort + reactive evaluation
      evaluator.test.ts    Topo sort, cycle detection, port propagation
    nodes/
      core.ts              core.timer, core.constant
      core.test.ts
      input.ts             input.action
      input.test.ts
      entity.ts            entity.setVelocityFromAxes, entity.applyForce
      entity.test.ts
    runtime/
      rng.ts               mulberry32 seeded RNG
      rng.test.ts
      state.ts             GameState, SceneState, EntityState interfaces
      loop.ts              createGameState(), tick()
      loop.test.ts         Determinism + position/clamp unit tests
    render/
      canvas/
        renderer.ts        drawFrame() — pure Canvas 2D draw pass
    index.ts               validateGame, loadGame, runGame public API + node registration
    dev.ts                 Dev-mode entry: loads hello.game.json, calls runGame
  examples/
    hello.game.json        Canonical reference game
  index.html               Dev page
  package.json
  tsconfig.json
  vitest.config.ts
```

**Dependency rule (enforced by file structure):**
- `schema/` imports nothing from `runtime/`, `graph/`, or `render/`
- `graph/` imports from `schema/` and `nodes/` only
- `runtime/` imports from `schema/` and `graph/`
- `render/` imports from `runtime/` only
- `index.ts` imports from everything

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `index.html`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "arcade-ai",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src", "examples"]
}
```

- [ ] **Step 3: Create vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node'
  }
});
```

- [ ] **Step 4: Create index.html**

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>arcade-ai</title>
    <style>
      body { margin: 0; background: #111; display: flex; justify-content: center; align-items: center; height: 100vh; }
      canvas { display: block; }
    </style>
  </head>
  <body>
    <canvas id="canvas"></canvas>
    <script type="module" src="/src/dev.ts"></script>
  </body>
</html>
```

- [ ] **Step 5: Install dependencies**

Run: `pnpm install`
Expected: `node_modules/` created, zod + vite + vitest + typescript installed.

- [ ] **Step 6: Commit**

```bash
git init
git add package.json tsconfig.json vitest.config.ts index.html
git commit -m "chore: scaffold project with vite, vitest, zod, typescript"
```

---

## Task 2: Schema — TickDefinition + InputDefinition

**Files:**
- Create: `src/schema/tick.ts`
- Create: `src/schema/input.ts`
- Create: `src/schema/game.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/schema/game.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: FAIL — `Cannot find module './tick'`

- [ ] **Step 3: Implement tick.ts**

Create `src/schema/tick.ts`:

```ts
import { z } from 'zod';

export const TickDefinition = z.object({
  hz: z.number().int().min(1).max(120).default(60),
  seed: z.number().int().min(0).max(4294967295)
});

export type TickDefinition = z.infer<typeof TickDefinition>;
```

- [ ] **Step 4: Implement input.ts**

Create `src/schema/input.ts`:

```ts
import { z } from 'zod';

const InputBinding = z.object({
  action: z.string().min(1),
  keys: z.array(z.string().min(1)).min(1)
});

export const InputDefinition = z.object({
  bindings: z.array(InputBinding)
});

export type InputDefinition = z.infer<typeof InputDefinition>;
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: PASS — 9 tests pass

- [ ] **Step 6: Commit**

```bash
git add src/schema/tick.ts src/schema/input.ts src/schema/game.test.ts
git commit -m "feat: add TickDefinition and InputDefinition schemas"
```

---

## Task 3: Schema — NodeGraphDefinition

**Files:**
- Create: `src/schema/node-graph.ts`
- Create: `src/schema/node-graph.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/schema/node-graph.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { NodeGraphDefinition } from './node-graph';

describe('NodeGraphDefinition', () => {
  it('parses a valid graph with nodes and edges', () => {
    const r = NodeGraphDefinition.parse({
      nodes: [
        { id: 'a', type: 'input.action', params: { action: 'left' } },
        { id: 'b', type: 'entity.setVelocityFromAxes', params: { speed: 200 } }
      ],
      edges: [{ from: 'a:held', to: 'b:left' }]
    });
    expect(r.nodes).toHaveLength(2);
    expect(r.edges[0]?.from).toBe('a:held');
  });

  it('parses a graph with no edges', () => {
    const r = NodeGraphDefinition.parse({
      nodes: [{ id: 'c', type: 'core.constant', params: { value: 1 } }],
      edges: []
    });
    expect(r.edges).toHaveLength(0);
  });

  it('parses a node without params field', () => {
    const r = NodeGraphDefinition.parse({
      nodes: [{ id: 't', type: 'core.timer' }],
      edges: []
    });
    expect(r.nodes[0]?.params).toBeUndefined();
  });

  it('rejects node with empty id', () => {
    expect(() =>
      NodeGraphDefinition.parse({ nodes: [{ id: '', type: 'core.timer' }], edges: [] })
    ).toThrow();
  });

  it('rejects edge with missing to field', () => {
    expect(() =>
      NodeGraphDefinition.parse({
        nodes: [{ id: 'a', type: 'core.timer' }],
        edges: [{ from: 'a:elapsed' }]
      })
    ).toThrow();
  });

  it('rejects edge with non-string from field', () => {
    expect(() =>
      NodeGraphDefinition.parse({
        nodes: [{ id: 'a', type: 'core.timer' }],
        edges: [{ from: 123, to: 'b:x' }]
      })
    ).toThrow();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm exec vitest run src/schema/node-graph.test.ts`
Expected: FAIL — `Cannot find module './node-graph'`

- [ ] **Step 3: Implement node-graph.ts**

Create `src/schema/node-graph.ts`:

```ts
import { z } from 'zod';

const NodeInstance = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  params: z.record(z.unknown()).optional()
});

const EdgeDefinition = z.object({
  from: z.string().min(1),
  to: z.string().min(1)
});

export const NodeGraphDefinition = z.object({
  nodes: z.array(NodeInstance),
  edges: z.array(EdgeDefinition)
});

export type NodeGraphDefinition = z.infer<typeof NodeGraphDefinition>;
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/schema/node-graph.test.ts`
Expected: PASS — 6 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/schema/node-graph.ts src/schema/node-graph.test.ts
git commit -m "feat: add NodeGraphDefinition schema"
```

---

## Task 4: Schema — EntityDefinition

**Files:**
- Create: `src/schema/entity.ts`
- Modify: `src/schema/game.test.ts` (append entity tests)

- [ ] **Step 1: Append failing entity tests to game.test.ts**

Add the following import at the top of `src/schema/game.test.ts` (after the existing imports):

```ts
import { EntityDefinition } from './entity';
```

Append to the bottom of `src/schema/game.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify the new tests fail**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: FAIL — `Cannot find module './entity'`

- [ ] **Step 3: Implement entity.ts**

Create `src/schema/entity.ts`:

```ts
import { z } from 'zod';
import { NodeGraphDefinition } from './node-graph';

const RectShape = z.object({
  type: z.literal('rect'),
  w: z.number().positive(),
  h: z.number().positive(),
  color: z.string().min(1)
});

const CircleShape = z.object({
  type: z.literal('circle'),
  r: z.number().positive(),
  color: z.string().min(1)
});

const ShapeDefinition = z.discriminatedUnion('type', [RectShape, CircleShape]);
export type ShapeDefinition = z.infer<typeof ShapeDefinition>;

export const EntityDefinition = z.object({
  id: z.string().min(1),
  x: z.number(),
  y: z.number(),
  shape: ShapeDefinition,
  graph: NodeGraphDefinition.optional()
});

export type EntityDefinition = z.infer<typeof EntityDefinition>;
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: PASS — 14 tests pass (9 prior + 5 new)

- [ ] **Step 5: Commit**

```bash
git add src/schema/entity.ts src/schema/game.test.ts
git commit -m "feat: add EntityDefinition schema with discriminated shape union"
```

---

## Task 5: Schema — SceneDefinition + GameDefinition

**Files:**
- Create: `src/schema/scene.ts`
- Create: `src/schema/game.ts`
- Modify: `src/schema/game.test.ts` (append full game integration tests)

- [ ] **Step 1: Append failing GameDefinition tests to game.test.ts**

Add the following imports at the top of `src/schema/game.test.ts`:

```ts
import { SceneDefinition } from './scene';
import { GameDefinition, validateGame } from './game';
```

Append to the bottom of `src/schema/game.test.ts` (before the GameDefinition describe block):

```ts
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
```

Then continue appending:

```ts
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
```

- [ ] **Step 2: Run to verify the new tests fail**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: FAIL — `Cannot find module './game'`

- [ ] **Step 3: Implement scene.ts**

Create `src/schema/scene.ts`:

```ts
import { z } from 'zod';
import { EntityDefinition } from './entity';

export const SceneDefinition = z.object({
  id: z.string().min(1),
  background: z.string().default('#000000'),
  width: z.number().positive(),
  height: z.number().positive(),
  entities: z.array(EntityDefinition)
});

export type SceneDefinition = z.infer<typeof SceneDefinition>;
```

- [ ] **Step 4: Implement game.ts**

Create `src/schema/game.ts`:

```ts
import { z } from 'zod';
import { TickDefinition } from './tick';
import { InputDefinition } from './input';
import { SceneDefinition } from './scene';

export const GameDefinition = z.object({
  version: z.literal('1'),
  title: z.string().min(1),
  tick: TickDefinition,
  input: InputDefinition,
  scenes: z.array(SceneDefinition).min(1)
});

export type GameDefinition = z.infer<typeof GameDefinition>;

export function validateGame(raw: unknown): GameDefinition {
  return GameDefinition.parse(raw);
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: PASS — 20 tests pass

Run: `pnpm exec vitest run src/schema/node-graph.test.ts`
Expected: PASS — still green

- [ ] **Step 6: Typecheck**

Run: `pnpm typecheck`
Expected: No errors

- [ ] **Step 7: Commit**

```bash
git add src/schema/scene.ts src/schema/game.ts src/schema/game.test.ts
git commit -m "feat: add SceneDefinition and GameDefinition schemas with validateGame"
```

---

## Task 6: Graph Types

**Files:**
- Create: `src/graph/types.ts`

No tests — pure interface definitions consumed by the graph, nodes, and runtime layers.

- [ ] **Step 1: Create types.ts**

Create `src/graph/types.ts`:

```ts
export type PortValue = boolean | number | string | null;

export interface MutableEntityRef {
  vx: number;
  vy: number;
}

export interface NodeContext {
  entityId: string;
  entity: MutableEntityRef;
  rng: () => number;
  dt: number;
  tick: number;
  actionHeld: (action: string) => boolean;
  actionJustPressed: (action: string) => boolean;
  params: Record<string, unknown>;
}

export interface NodeType {
  type: string;
  inputs: Record<string, { type: 'boolean' | 'number' | 'string'; default: PortValue }>;
  outputs: Record<string, { type: 'boolean' | 'number' | 'string' }>;
  evaluate(inputs: Record<string, PortValue>, ctx: NodeContext): Record<string, PortValue>;
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/graph/types.ts
git commit -m "feat: add NodeType and NodeContext interface definitions"
```

---

## Task 7: RNG

**Files:**
- Create: `src/runtime/rng.ts`
- Create: `src/runtime/rng.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/runtime/rng.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm exec vitest run src/runtime/rng.test.ts`
Expected: FAIL — `Cannot find module './rng'`

- [ ] **Step 3: Implement rng.ts**

Create `src/runtime/rng.ts`:

```ts
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return function (): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/runtime/rng.test.ts`
Expected: PASS — 4 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/runtime/rng.ts src/runtime/rng.test.ts
git commit -m "feat: add mulberry32 seeded RNG"
```

---

## Task 8: Node Registry

**Files:**
- Create: `src/graph/registry.ts`

No direct tests — exercised through the evaluator.

- [ ] **Step 1: Create registry.ts**

Create `src/graph/registry.ts`:

```ts
import type { NodeType } from './types';

export const globalRegistry = new Map<string, NodeType>();
```

- [ ] **Step 2: Commit**

```bash
git add src/graph/registry.ts
git commit -m "feat: add node type registry"
```

---

## Task 9: Built-in Nodes — core.timer + core.constant

**Files:**
- Create: `src/nodes/core.ts`
- Create: `src/nodes/core.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/nodes/core.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm exec vitest run src/nodes/core.test.ts`
Expected: FAIL — `Cannot find module './core'`

- [ ] **Step 3: Implement core.ts**

Create `src/nodes/core.ts`:

```ts
import type { NodeType } from '../graph/types';

export const coreTimer: NodeType = {
  type: 'core.timer',
  inputs: {},
  outputs: {
    elapsed: { type: 'number' },
    tick: { type: 'number' }
  },
  evaluate(_inputs, ctx) {
    return {
      elapsed: ctx.tick * ctx.dt,
      tick: ctx.tick
    };
  }
};

export const coreConstant: NodeType = {
  type: 'core.constant',
  inputs: {},
  outputs: {
    value: { type: 'number' }
  },
  evaluate(_inputs, ctx) {
    const v = ctx.params['value'];
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      return { value: v };
    }
    return { value: 0 };
  }
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/nodes/core.test.ts`
Expected: PASS — 5 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/nodes/core.ts src/nodes/core.test.ts
git commit -m "feat: add core.timer and core.constant node implementations"
```

---

## Task 10: Built-in Nodes — input.action

**Files:**
- Create: `src/nodes/input.ts`
- Create: `src/nodes/input.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/nodes/input.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm exec vitest run src/nodes/input.test.ts`
Expected: FAIL — `Cannot find module './input'`

- [ ] **Step 3: Implement input.ts**

Create `src/nodes/input.ts`:

```ts
import type { NodeType } from '../graph/types';

export const inputAction: NodeType = {
  type: 'input.action',
  inputs: {},
  outputs: {
    held: { type: 'boolean' },
    justPressed: { type: 'boolean' }
  },
  evaluate(_inputs, ctx) {
    const action = ctx.params['action'];
    if (typeof action !== 'string' || action.length === 0) {
      throw new Error('input.action: missing required param "action"');
    }
    return {
      held: ctx.actionHeld(action),
      justPressed: ctx.actionJustPressed(action)
    };
  }
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/nodes/input.test.ts`
Expected: PASS — 6 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/nodes/input.ts src/nodes/input.test.ts
git commit -m "feat: add input.action node"
```

---

## Task 11: Built-in Nodes — entity.setVelocityFromAxes + entity.applyForce

**Files:**
- Create: `src/nodes/entity.ts`
- Create: `src/nodes/entity.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/nodes/entity.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm exec vitest run src/nodes/entity.test.ts`
Expected: FAIL — `Cannot find module './entity'`

- [ ] **Step 3: Implement entity.ts**

Create `src/nodes/entity.ts`:

```ts
import type { NodeType } from '../graph/types';

export const entitySetVelocityFromAxes: NodeType = {
  type: 'entity.setVelocityFromAxes',
  inputs: {
    left:  { type: 'boolean', default: false },
    right: { type: 'boolean', default: false },
    up:    { type: 'boolean', default: false },
    down:  { type: 'boolean', default: false }
  },
  outputs: {},
  evaluate(inputs, ctx) {
    const speed = ctx.params['speed'];
    if (typeof speed !== 'number') {
      throw new Error('entity.setVelocityFromAxes: missing required param "speed"');
    }
    let vx = 0;
    let vy = 0;
    if (inputs['left'])  vx -= speed;
    if (inputs['right']) vx += speed;
    if (inputs['up'])    vy -= speed; // canvas y-axis: up = negative vy
    if (inputs['down'])  vy += speed;
    ctx.entity.vx = vx;
    ctx.entity.vy = vy;
    return {};
  }
};

export const entityApplyForce: NodeType = {
  type: 'entity.applyForce',
  inputs: {
    active: { type: 'boolean', default: false }
  },
  outputs: {},
  evaluate(inputs, ctx) {
    const fx = ctx.params['fx'];
    const fy = ctx.params['fy'];
    if (typeof fx !== 'number') throw new Error('entity.applyForce: missing required param "fx"');
    if (typeof fy !== 'number') throw new Error('entity.applyForce: missing required param "fy"');
    if (inputs['active']) {
      ctx.entity.vx += fx;
      ctx.entity.vy += fy;
    }
    return {};
  }
};
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/nodes/entity.test.ts`
Expected: PASS — 13 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/nodes/entity.ts src/nodes/entity.test.ts
git commit -m "feat: add entity.setVelocityFromAxes and entity.applyForce nodes"
```

---

## Task 12: Graph Evaluator

**Files:**
- Create: `src/graph/evaluator.ts`
- Create: `src/graph/evaluator.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/graph/evaluator.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildEvaluator } from './evaluator';
import type { NodeType, NodeContext, PortValue } from './types';

const doubleNode: NodeType = {
  type: 'test.double',
  inputs: { x: { type: 'number', default: 0 } },
  outputs: { out: { type: 'number' } },
  evaluate(inputs) {
    return { out: (inputs['x'] as number) * 2 };
  }
};

const addNode: NodeType = {
  type: 'test.add',
  inputs: {
    a: { type: 'number', default: 0 },
    b: { type: 'number', default: 0 }
  },
  outputs: { sum: { type: 'number' } },
  evaluate(inputs) {
    return { sum: (inputs['a'] as number) + (inputs['b'] as number) };
  }
};

const passNode: NodeType = {
  type: 'test.pass',
  inputs: { val: { type: 'boolean', default: false } },
  outputs: { out: { type: 'boolean' } },
  evaluate(inputs) {
    return { out: inputs['val'] ?? false };
  }
};

const testRegistry = new Map<string, NodeType>([
  ['test.double', doubleNode],
  ['test.add', addNode],
  ['test.pass', passNode]
]);

function makeCtx(): NodeContext {
  return {
    entityId: 'e1',
    entity: { vx: 0, vy: 0 },
    rng: () => 0,
    dt: 1 / 60,
    tick: 0,
    actionHeld: () => false,
    actionJustPressed: () => false,
    params: {}
  };
}

describe('buildEvaluator', () => {
  it('evaluates a single node using its default inputs', () => {
    const graph = { nodes: [{ id: 'a', type: 'test.double' }], edges: [] };
    const ev = buildEvaluator(graph, testRegistry);
    const vals = ev.evaluate(new Map(), makeCtx());
    expect(vals.get('a:out')).toBe(0);
  });

  it('propagates output of one node to input of another', () => {
    const graph = {
      nodes: [
        { id: 'dbl', type: 'test.double' },
        { id: 'add', type: 'test.add' }
      ],
      edges: [{ from: 'dbl:out', to: 'add:a' }]
    };
    const ev = buildEvaluator(graph, testRegistry);
    const initial = new Map<string, PortValue>([['dbl:x', 5]]);
    const vals = ev.evaluate(initial, makeCtx());
    expect(vals.get('dbl:out')).toBe(10); // 5 * 2
    expect(vals.get('add:sum')).toBe(10); // 10 + 0
  });

  it('uses initial values as source port overrides', () => {
    const graph = { nodes: [{ id: 'a', type: 'test.double' }], edges: [] };
    const ev = buildEvaluator(graph, testRegistry);
    const initial = new Map<string, PortValue>([['a:x', 7]]);
    const vals = ev.evaluate(initial, makeCtx());
    expect(vals.get('a:out')).toBe(14);
  });

  it('uses port default when input is unconnected and absent from initial values', () => {
    const graph = { nodes: [{ id: 'a', type: 'test.add' }], edges: [] };
    const ev = buildEvaluator(graph, testRegistry);
    const vals = ev.evaluate(new Map(), makeCtx());
    expect(vals.get('a:sum')).toBe(0);
  });

  it('evaluates a three-node chain in correct topological order', () => {
    const graph = {
      nodes: [
        { id: 'c', type: 'test.double' },
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.double' }
      ],
      edges: [
        { from: 'a:out', to: 'b:x' },
        { from: 'b:out', to: 'c:x' }
      ]
    };
    const ev = buildEvaluator(graph, testRegistry);
    const initial = new Map<string, PortValue>([['a:x', 1]]);
    const vals = ev.evaluate(initial, makeCtx());
    expect(vals.get('a:out')).toBe(2);
    expect(vals.get('b:out')).toBe(4);
    expect(vals.get('c:out')).toBe(8);
  });

  it('throws on unknown node type', () => {
    const graph = { nodes: [{ id: 'x', type: 'unknown.type' }], edges: [] };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/unknown node type/i);
  });

  it('throws with descriptive message when from-port does not exist', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.add' }
      ],
      edges: [{ from: 'a:nonexistent', to: 'b:a' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/a.*nonexistent/i);
  });

  it('throws with descriptive message when to-port does not exist', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.add' }
      ],
      edges: [{ from: 'a:out', to: 'b:nonexistent' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/b.*nonexistent/i);
  });

  it('throws with descriptive message when from-node does not exist', () => {
    const graph = {
      nodes: [{ id: 'b', type: 'test.add' }],
      edges: [{ from: 'ghost:out', to: 'b:a' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/ghost/i);
  });

  it('throws with descriptive message when to-node does not exist', () => {
    const graph = {
      nodes: [{ id: 'a', type: 'test.double' }],
      edges: [{ from: 'a:out', to: 'ghost:x' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/ghost/i);
  });

  it('throws on a cycle between two nodes', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.pass' },
        { id: 'b', type: 'test.pass' }
      ],
      edges: [
        { from: 'a:out', to: 'b:val' },
        { from: 'b:out', to: 'a:val' }
      ]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/cycle/i);
  });

  it('throws on duplicate wiring to the same input port', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.double' },
        { id: 'c', type: 'test.add' }
      ],
      edges: [
        { from: 'a:out', to: 'c:a' },
        { from: 'b:out', to: 'c:a' }
      ]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/duplicate/i);
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm exec vitest run src/graph/evaluator.test.ts`
Expected: FAIL — `Cannot find module './evaluator'`

- [ ] **Step 3: Implement evaluator.ts**

Create `src/graph/evaluator.ts`:

```ts
import type { NodeGraphDefinition } from '../schema/node-graph';
import type { NodeContext, NodeType, PortValue } from './types';

export interface EvaluatorInstance {
  evaluate(initialValues: Map<string, PortValue>, ctx: NodeContext): Map<string, PortValue>;
}

function parsePortKey(key: string): { nodeId: string; portName: string } {
  const colon = key.indexOf(':');
  if (colon === -1) {
    throw new Error(`Invalid port reference: "${key}" — expected "nodeId:portName"`);
  }
  return { nodeId: key.slice(0, colon), portName: key.slice(colon + 1) };
}

export function buildEvaluator(
  graph: NodeGraphDefinition,
  registry: Map<string, NodeType>
): EvaluatorInstance {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  for (const node of graph.nodes) {
    if (!registry.has(node.type)) {
      throw new Error(`Unknown node type "${node.type}" on node "${node.id}"`);
    }
  }

  // edgeMap: "toNodeId:portName" → "fromNodeId:portName"
  const edgeMap = new Map<string, string>();

  for (const edge of graph.edges) {
    const from = parsePortKey(edge.from);
    const to = parsePortKey(edge.to);

    const fromNode = nodeById.get(from.nodeId);
    if (!fromNode) {
      throw new Error(`Edge references unknown node "${from.nodeId}" (from: "${edge.from}")`);
    }
    const fromType = registry.get(fromNode.type)!;
    if (!(from.portName in fromType.outputs)) {
      throw new Error(`Node "${from.nodeId}" has no output port "${from.portName}" (from: "${edge.from}")`);
    }

    const toNode = nodeById.get(to.nodeId);
    if (!toNode) {
      throw new Error(`Edge references unknown node "${to.nodeId}" (to: "${edge.to}")`);
    }
    const toType = registry.get(toNode.type)!;
    if (!(to.portName in toType.inputs)) {
      throw new Error(`Node "${to.nodeId}" has no input port "${to.portName}" (to: "${edge.to}")`);
    }

    if (edgeMap.has(edge.to)) {
      throw new Error(`Duplicate wiring to input port "${edge.to}"`);
    }
    edgeMap.set(edge.to, edge.from);
  }

  // Kahn's topological sort
  const successors = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();
  for (const node of graph.nodes) {
    successors.set(node.id, new Set());
    inDegree.set(node.id, 0);
  }
  for (const edge of graph.edges) {
    const from = parsePortKey(edge.from);
    const to = parsePortKey(edge.to);
    const succs = successors.get(from.nodeId)!;
    if (!succs.has(to.nodeId)) {
      succs.add(to.nodeId);
      inDegree.set(to.nodeId, (inDegree.get(to.nodeId) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [nodeId, deg] of inDegree) {
    if (deg === 0) queue.push(nodeId);
  }
  const topoOrder: string[] = [];
  let qi = 0;
  while (qi < queue.length) {
    const nodeId = queue[qi++]!;
    topoOrder.push(nodeId);
    for (const succ of successors.get(nodeId) ?? []) {
      const deg = (inDegree.get(succ) ?? 0) - 1;
      inDegree.set(succ, deg);
      if (deg === 0) queue.push(succ);
    }
  }

  if (topoOrder.length !== graph.nodes.length) {
    throw new Error('Node graph contains a cycle — cannot evaluate');
  }

  return {
    evaluate(initialValues, ctx) {
      const portValues = new Map<string, PortValue>(initialValues);

      for (const nodeId of topoOrder) {
        const instance = nodeById.get(nodeId)!;
        const nodeType = registry.get(instance.type)!;
        const params = instance.params ?? {};

        const inputs: Record<string, PortValue> = {};
        for (const [portName, portDef] of Object.entries(nodeType.inputs)) {
          const portKey = `${nodeId}:${portName}`;
          const sourceKey = edgeMap.get(portKey);
          inputs[portName] = sourceKey !== undefined
            ? (portValues.get(sourceKey) ?? null)
            : portDef.default;
        }

        const outputs = nodeType.evaluate(inputs, { ...ctx, params });
        for (const [portName, value] of Object.entries(outputs)) {
          portValues.set(`${nodeId}:${portName}`, value);
        }
      }

      return portValues;
    }
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/graph/evaluator.test.ts`
Expected: PASS — 12 tests pass

- [ ] **Step 5: Commit**

```bash
git add src/graph/evaluator.ts src/graph/evaluator.test.ts
git commit -m "feat: add reactive node-graph evaluator with topological sort and cycle detection"
```

---

## Task 13: Runtime State

**Files:**
- Create: `src/runtime/state.ts`

No tests — interfaces consumed by the loop and renderer.

- [ ] **Step 1: Create state.ts**

Create `src/runtime/state.ts`:

```ts
import type { GameDefinition } from '../schema/game';
import type { EntityDefinition } from '../schema/entity';
import type { EvaluatorInstance } from '../graph/evaluator';

export interface EntityState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  def: EntityDefinition;
}

export interface SceneState {
  id: string;
  background: string;
  width: number;
  height: number;
  entities: EntityState[];
  tick: number;
  elapsed: number;
}

export interface GameState {
  def: GameDefinition;
  scene: SceneState;
  rng: () => number;
  heldActions: Set<string>;
  justPressedActions: Set<string>;
  evaluators: Map<string, EvaluatorInstance>;
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/runtime/state.ts
git commit -m "feat: add GameState, SceneState, EntityState interfaces"
```

---

## Task 14: Runtime Loop

**Files:**
- Create: `src/runtime/loop.ts`
- Create: `src/runtime/loop.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/runtime/loop.test.ts`:

```ts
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm exec vitest run src/runtime/loop.test.ts`
Expected: FAIL — `Cannot find module './loop'`

- [ ] **Step 3: Implement loop.ts**

Create `src/runtime/loop.ts`:

```ts
import type { GameDefinition } from '../schema/game';
import type { GameState, EntityState, SceneState } from './state';
import type { NodeType, NodeContext } from '../graph/types';
import { createRng } from './rng';
import { buildEvaluator } from '../graph/evaluator';

export function createGameState(
  def: GameDefinition,
  registry: Map<string, NodeType>
): GameState {
  const rng = createRng(def.tick.seed);
  const firstScene = def.scenes[0]!; // min(1) guaranteed by schema

  const entities: EntityState[] = firstScene.entities.map((e) => ({
    id: e.id,
    x: e.x,
    y: e.y,
    vx: 0,
    vy: 0,
    def: e
  }));

  const evaluators = new Map(
    firstScene.entities
      .filter((e) => e.graph != null)
      .map((e) => [e.id, buildEvaluator(e.graph!, registry)])
  );

  const scene: SceneState = {
    id: firstScene.id,
    background: firstScene.background,
    width: firstScene.width,
    height: firstScene.height,
    entities,
    tick: 0,
    elapsed: 0
  };

  return {
    def,
    scene,
    rng,
    heldActions: new Set(),
    justPressedActions: new Set(),
    evaluators
  };
}

export function tick(state: GameState, dt: number): void {
  const { scene, rng, heldActions, justPressedActions, evaluators } = state;

  for (const entity of scene.entities) {
    const evaluator = evaluators.get(entity.id);
    if (!evaluator) continue;

    const ctx: NodeContext = {
      entityId: entity.id,
      entity,
      rng,
      dt,
      tick: scene.tick,
      actionHeld: (a) => heldActions.has(a),
      actionJustPressed: (a) => justPressedActions.has(a),
      params: {}
    };

    evaluator.evaluate(new Map(), ctx);
  }

  for (const entity of scene.entities) {
    entity.x += entity.vx * dt;
    entity.y += entity.vy * dt;
    entity.x = Math.max(0, Math.min(scene.width, entity.x));
    entity.y = Math.max(0, Math.min(scene.height, entity.y));
  }

  scene.tick++;
  scene.elapsed += dt;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run src/runtime/loop.test.ts`
Expected: PASS — all tests pass

- [ ] **Step 5: Run full test suite**

Run: `pnpm test`
Expected: PASS — all tests in all files pass

- [ ] **Step 6: Commit**

```bash
git add src/runtime/loop.ts src/runtime/loop.test.ts
git commit -m "feat: add fixed-timestep game loop with velocity, clamping, and determinism"
```

---

## Task 15: Canvas Renderer

**Files:**
- Create: `src/render/canvas/renderer.ts`

No unit tests — pure function, verified manually via `pnpm dev`.

- [ ] **Step 1: Create renderer.ts**

Create `src/render/canvas/renderer.ts`:

```ts
import type { SceneState } from '../../runtime/state';

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  state: SceneState,
  fps: number
): void {
  ctx.fillStyle = state.background;
  ctx.fillRect(0, 0, state.width, state.height);

  for (const entity of state.entities) {
    const { shape } = entity.def;
    ctx.fillStyle = shape.color;

    if (shape.type === 'rect') {
      ctx.fillRect(
        entity.x - shape.w / 2,
        entity.y - shape.h / 2,
        shape.w,
        shape.h
      );
    } else {
      ctx.beginPath();
      ctx.arc(entity.x, entity.y, shape.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '12px monospace';
  ctx.fillText(`tick: ${state.tick}  fps: ${Math.round(fps)}`, 8, 16);
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/render/canvas/renderer.ts
git commit -m "feat: add Canvas 2D renderer — pure draw pass with HUD overlay"
```

---

## Task 16: Public API

**Files:**
- Create: `src/index.ts`

- [ ] **Step 1: Create index.ts**

Create `src/index.ts`:

```ts
import type { GameDefinition } from './schema/game';
import type { GameState } from './runtime/state';
import { validateGame as _validate } from './schema/game';
import { createGameState, tick } from './runtime/loop';
import { globalRegistry } from './graph/registry';
import { coreTimer, coreConstant } from './nodes/core';
import { inputAction } from './nodes/input';
import { entitySetVelocityFromAxes, entityApplyForce } from './nodes/entity';
import { drawFrame } from './render/canvas/renderer';

// Register all built-in node types into the global registry
globalRegistry.set(coreTimer.type, coreTimer);
globalRegistry.set(coreConstant.type, coreConstant);
globalRegistry.set(inputAction.type, inputAction);
globalRegistry.set(entitySetVelocityFromAxes.type, entitySetVelocityFromAxes);
globalRegistry.set(entityApplyForce.type, entityApplyForce);

export function validateGame(raw: unknown): GameDefinition {
  return _validate(raw);
}

export function loadGame(def: GameDefinition): GameState {
  return createGameState(def, globalRegistry);
}

export function runGame(
  state: GameState,
  canvas: HTMLCanvasElement
): { stop(): void } {
  const ctx = canvas.getContext('2d')!;
  const stepMs = 1000 / state.def.tick.hz;
  let accumulator = 0;
  let lastTime = performance.now();
  let rafId: number;

  const heldKeys = new Set<string>();
  const pressedThisFrame = new Set<string>();

  function onKeyDown(e: KeyboardEvent): void {
    if (!heldKeys.has(e.code)) pressedThisFrame.add(e.code);
    heldKeys.add(e.code);
  }

  function onKeyUp(e: KeyboardEvent): void {
    heldKeys.delete(e.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let frameCount = 0;
  let fpsAccum = 0;
  let fps = 60;

  function frame(now: number): void {
    const realDt = now - lastTime;
    lastTime = now;
    accumulator += realDt;

    // Resolve raw keys → logical actions for this frame
    state.heldActions.clear();
    state.justPressedActions.clear();
    for (const binding of state.def.input.bindings) {
      if (binding.keys.some((k) => heldKeys.has(k))) {
        state.heldActions.add(binding.action);
      }
      if (binding.keys.some((k) => pressedThisFrame.has(k))) {
        state.justPressedActions.add(binding.action);
      }
    }
    pressedThisFrame.clear();

    accumulator = Math.min(accumulator, stepMs * 5);
    while (accumulator >= stepMs) {
      tick(state, stepMs / 1000);
      accumulator -= stepMs;
    }

    frameCount++;
    fpsAccum += realDt;
    if (fpsAccum >= 1000) {
      fps = frameCount;
      frameCount = 0;
      fpsAccum -= 1000;
    }

    drawFrame(ctx, state.scene, fps);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  return {
    stop() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: No errors

- [ ] **Step 3: Run full test suite**

Run: `pnpm test`
Expected: PASS — all tests still pass

- [ ] **Step 4: Commit**

```bash
git add src/index.ts
git commit -m "feat: add validateGame, loadGame, runGame public API with node registration"
```

---

## Task 17: Canonical Example + Dev Page

**Files:**
- Create: `examples/hello.game.json`
- Create: `src/dev.ts`
- Modify: `src/schema/game.test.ts` (append hello.game.json parse test)

- [ ] **Step 1: Create hello.game.json**

Create `examples/hello.game.json`:

```json
{
  "version": "1",
  "title": "Hello Arcade",
  "tick": { "hz": 60, "seed": 12345 },
  "input": {
    "bindings": [
      { "action": "left",  "keys": ["ArrowLeft",  "KeyA"] },
      { "action": "right", "keys": ["ArrowRight", "KeyD"] },
      { "action": "up",    "keys": ["ArrowUp",    "KeyW"] },
      { "action": "down",  "keys": ["ArrowDown",  "KeyS"] }
    ]
  },
  "scenes": [
    {
      "id": "main",
      "background": "#1a1a2e",
      "width": 800,
      "height": 600,
      "entities": [
        {
          "id": "player",
          "x": 400,
          "y": 300,
          "shape": { "type": "rect", "w": 32, "h": 32, "color": "#4ade80" },
          "graph": {
            "nodes": [
              { "id": "left",  "type": "input.action", "params": { "action": "left" } },
              { "id": "right", "type": "input.action", "params": { "action": "right" } },
              { "id": "up",    "type": "input.action", "params": { "action": "up" } },
              { "id": "down",  "type": "input.action", "params": { "action": "down" } },
              { "id": "vel",   "type": "entity.setVelocityFromAxes", "params": { "speed": 200 } }
            ],
            "edges": [
              { "from": "left:held",  "to": "vel:left" },
              { "from": "right:held", "to": "vel:right" },
              { "from": "up:held",    "to": "vel:up" },
              { "from": "down:held",  "to": "vel:down" }
            ]
          }
        }
      ]
    }
  ]
}
```

- [ ] **Step 2: Add hello.game.json parse test**

Add this import at the top of `src/schema/game.test.ts`:

```ts
import helloGame from '../../examples/hello.game.json';
```

Append to the bottom of `src/schema/game.test.ts`:

```ts
describe('hello.game.json', () => {
  it('parses the canonical example without errors', () => {
    const r = validateGame(helloGame);
    expect(r.title).toBe('Hello Arcade');
    expect(r.scenes[0]?.entities[0]?.id).toBe('player');
    expect(r.scenes[0]?.entities[0]?.graph?.nodes).toHaveLength(5);
    expect(r.scenes[0]?.entities[0]?.graph?.edges).toHaveLength(4);
  });
});
```

- [ ] **Step 3: Run schema tests to verify hello.game.json parses**

Run: `pnpm exec vitest run src/schema/game.test.ts`
Expected: PASS — 21 tests pass

- [ ] **Step 4: Create src/dev.ts**

Create `src/dev.ts`:

```ts
import { validateGame, loadGame, runGame } from './index';
import helloGame from '../examples/hello.game.json';

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const def = validateGame(helloGame);
canvas.width = def.scenes[0]!.width;
canvas.height = def.scenes[0]!.height;

const state = loadGame(def);
runGame(state, canvas);
```

- [ ] **Step 5: Start dev server and verify manually**

Run: `pnpm dev`

Open browser at `http://localhost:5173`

Verify all acceptance criteria:
- Dark (#1a1a2e) 800×600 canvas renders in the browser
- Green 32×32 square appears at center (400, 300)
- Arrow keys / WASD move the square in all 4 directions
- Up/W moves the square toward the top of the canvas (vy decreases)
- Square stops at all four scene boundaries; does not escape the 800×600 area
- Tick counter and FPS overlay visible in the top-left corner

- [ ] **Step 6: Run final test suite and typecheck**

Run: `pnpm test`
Expected: PASS — all tests pass

Run: `pnpm typecheck`
Expected: No errors

- [ ] **Step 7: Commit**

```bash
git add examples/hello.game.json src/dev.ts src/schema/game.test.ts
git commit -m "feat: add hello.game.json canonical example and dev entry point"
```

---

## Self-Review

**Spec coverage:**

| Requirement | Task |
|---|---|
| `validateGame(raw)` throws ZodError with field-level message | Task 5 (test), Task 16 (impl) |
| `loadGame(def): GameState` | Task 16 |
| `runGame(state, canvas)` returns `{ stop() }` | Task 16 |
| Zod schemas for Game / Scene / Entity / Input / Tick | Tasks 2–5 |
| NodeGraphDefinition schema | Task 3 |
| Discriminated union for ShapeDefinition | Task 4 |
| Reactive node-graph evaluator | Task 12 |
| Topological sort, cycle detection at load time | Task 12 |
| Descriptive error for missing port on edge | Task 12 |
| Fixed-timestep accumulator loop | Task 14 |
| Velocity integration + boundary clamp | Task 14 |
| Determinism: identical seed → identical state at tick 100 | Task 14 |
| mulberry32 seeded RNG | Task 7 |
| `core.timer`, `core.constant` | Task 9 |
| `input.action` | Task 10 |
| `entity.setVelocityFromAxes` (canvas y-axis inversion) | Task 11 |
| `entity.applyForce` | Task 11 |
| Canvas 2D renderer — pure function of state | Task 15 |
| HUD overlay (tick, FPS) | Task 15 |
| `hello.game.json` canonical example | Task 17 |
| `pnpm dev` boots with working WASD movement | Task 17 |
| `pnpm test` green | Throughout |
| `pnpm typecheck` green | Throughout |

**Placeholder scan:** No TBD, TODO, "implement later", or "similar to Task N" — all code blocks are complete and runnable.

**Review amendments (applied by /plan-eng-review 2026-05-06):**
1. `tsconfig.json` — added `resolveJsonModule: true` (fixes `pnpm typecheck` on JSON imports)
2. `runGame()` — added accumulator cap `Math.min(accumulator, stepMs * 5)` (prevents tab-refocus fast-forward)
3. `loop.test.ts` — added `tick with live graph` integration tests (2 cases, uses fullRegistry)
4. `entity.test.ts` — added `up+down cancel → vy=0` test case
5. `game.test.ts` — added `SceneDefinition` describe block (background default, width/height constraints)
6. `evaluator.test.ts` — added 2 unknown-nodeId error path tests
7. `evaluator.ts` + `evaluator.test.ts` — added duplicate input port wiring guard (`throw on edgeMap.has(edge.to)`) and corresponding test (D1 decision: throw on duplicate)
8. `input.ts` + `input.test.ts` — added `action` param type guard (throw if not string) and 1 test (D2 decision: throw on bad params)
9. `entity.ts` + `entity.test.ts` — added `speed` guard to `setVelocityFromAxes` and `fx`/`fy` guards to `applyForce` (throw on bad params), plus 3 corresponding tests (D2 decision)
10. `evaluator.ts` — replaced `queue.shift()` with index-pointer (`let qi = 0; while (qi < queue.length) { const nodeId = queue[qi++]!; ... }`), making Kahn's sort O(n) as intended (P2 decision: fix with index pointer)

**Type consistency check:**
- `PortValue = boolean | number | string | null` — defined in `graph/types.ts`, used consistently in evaluator, nodes, and tests
- `NodeContext.params` — injected by evaluator via `{ ...ctx, params }` spread; consumed by all 5 node implementations
- `MutableEntityRef.vx/vy` — mutated directly by entity nodes; `EntityState` satisfies this interface structurally (no cast needed)
- `EvaluatorInstance.evaluate(Map<string, PortValue>, NodeContext): Map<string, PortValue>` — consistent between evaluator.ts definition, loop.ts usage, and evaluator.test.ts assertions
- `GameState.evaluators: Map<string, EvaluatorInstance>` — built in `createGameState`, consumed in `tick`, typed in `state.ts`
- `createGameState(def, registry)` — called as `loadGame(def)` in `index.ts` which passes `globalRegistry`; called with `emptyRegistry` in `loop.test.ts`

---

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | — | — |
| Outside Voice | `/plan-eng-review` (subagent) | Independent 2nd opinion | 1 | clean | 10 findings; 2 false positives; 4 deferred to TODOS.md; 4 addressed in amendments |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 6 | **CLEAR** | 10 amendments applied; 0 open issues |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | — | — |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | — | — |

**AMENDMENTS SUMMARY (1–10):**
1. `tsconfig.json` — `resolveJsonModule: true` (fixes typecheck on JSON imports)
2. `runGame()` — accumulator cap `Math.min(acc, stepMs * 5)` (prevents tab-refocus fast-forward)
3. `loop.test.ts` — 2 integration tests with fullRegistry (verifies nodes fire during tick)
4. `entity.test.ts` — up+down cancel → vy=0 test case
5. `game.test.ts` — SceneDefinition describe block (background default, width/height constraints)
6. `evaluator.test.ts` — 2 unknown-nodeId error path tests
7. `evaluator.ts` + `evaluator.test.ts` — duplicate input port wiring guard + test (D1 decision: throw on duplicate)
8. `input.ts` + `input.test.ts` — action param type guard + test (D2 decision: throw on bad params)
9. `entity.ts` + `entity.test.ts` — speed/fx/fy guards + 3 tests (D2 decision: throw on bad params)
10. `evaluator.ts` — Kahn's sort: `queue.shift()` → index pointer `qi++` (O(n) fix, P2 decision)

**DEFERRED (TODOS.md):** Port type enforcement, JSON Schema export, RAF error boundary, Map pre-allocation.

**ACCEPTED AS-IS:** `coreConstant` outputs declares `type: 'number'` but is polymorphic (boolean/string). The type field is documentation-only in v1 — evaluator does not validate port types at runtime. Behavior is fully tested.

**UNRESOLVED:** 0

**VERDICT:** ENG CLEARED — all 10 amendments applied, 0 open decisions, 0 critical gaps. Ready to implement.
