# arcade-ai — Epic 001: Foundation Loop Design

**Date:** 2026-05-05  
**Status:** Approved  
**Scope:** Project scaffold + Zod schema layer + reactive node-graph evaluator + fixed-timestep loop + Canvas 2D renderer + canonical hello.game.json

---

## What arcade-ai Is

arcade-ai is a **JSON-first standalone 2D arcade game engine** where the entire game is authored as a single `.game.json` file. There is no TypeScript SDK for game authors in v1 — only schemas. AI agents read the schema, write conforming JSON, and the engine runs it.

This is architecturally distinct from arcade-engine (a TypeScript library consumed by game code). arcade-ai inverts the dependency: the engine is the consumer of JSON data; authors never write code.

---

## Architecture Overview

```
arcade-ai/
├── src/
│   ├── schema/          ← Zod schemas; the entire authoring contract
│   │   ├── game.ts          GameDefinition (root)
│   │   ├── scene.ts         SceneDefinition
│   │   ├── entity.ts        EntityDefinition
│   │   ├── input.ts         InputDefinition + InputBinding
│   │   ├── tick.ts          TickDefinition
│   │   └── node-graph.ts    NodeGraphDefinition, NodeInstance, EdgeDefinition
│   ├── runtime/
│   │   ├── loop.ts          fixed-timestep accumulator
│   │   ├── state.ts         GameState, EntityState, SceneState
│   │   └── rng.ts           mulberry32 seeded RNG
│   ├── graph/
│   │   ├── evaluator.ts     topological sort + reactive evaluation
│   │   ├── registry.ts      built-in node type catalog
│   │   └── types.ts         NodeType, Port, PortValue
│   ├── nodes/               built-in node implementations
│   │   ├── input.ts         input.action
│   │   ├── entity.ts        entity.setVelocityFromAxes, entity.applyForce
│   │   └── core.ts          core.timer, core.constant
│   ├── render/
│   │   └── canvas/
│   │       └── renderer.ts  Canvas 2D draw pass
│   └── index.ts             public API: loadGame(), runGame(), validateGame()
├── examples/
│   └── hello.game.json      canonical reference game
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

**Dependency rule:** `schema/` imports nothing from `runtime/`, `graph/`, or `render/`. `runtime/` imports `schema/` and `graph/`. `graph/` imports `schema/` and `nodes/`. `render/` imports `runtime/` state only.

---

## Schema Layer

All schemas are Zod objects. Parsing a `.game.json` file runs it through `GameDefinition.parse()` and throws a `ZodError` with field-level messages on failure. No custom validators in Epic 001 — pure Zod shape checks only.

### GameDefinition (root)

```ts
// Logical shape — implemented as z.object() in src/schema/game.ts
{
  version: "1",             // literal — bumped for breaking schema changes
  title: string,
  tick: TickDefinition,
  input: InputDefinition,
  scenes: SceneDefinition[] // min length 1
}
```

### TickDefinition

```ts
{
  hz: number,    // 1–120, default 60
  seed: number   // u32 seed for the game's RNG instance
}
```

### InputDefinition

```ts
{
  bindings: {
    action: string,   // logical name used in node graphs
    keys: string[]    // KeyboardEvent.code values, e.g. "ArrowLeft", "KeyA"
  }[]
}
```

### SceneDefinition

```ts
{
  id: string,
  background: string,   // CSS hex color, default "#000000"
  width: number,        // canvas width in px
  height: number,       // canvas height in px
  entities: EntityDefinition[]
}
```

### EntityDefinition

```ts
{
  id: string,
  x: number,   // px from left edge of scene
  y: number,   // px from top edge of scene (y increases downward)
  shape: ShapeDefinition,
  graph?: NodeGraphDefinition   // optional — static entities have no graph
}

// Discriminated union — Zod: z.discriminatedUnion("type", [...])
type ShapeDefinition =
  | { type: "rect";   w: number; h: number; color: string }
  | { type: "circle"; r: number;            color: string }
```

### NodeGraphDefinition

```ts
{
  nodes: {
    id: string,
    type: string,        // "namespace.name" — must exist in node registry
    params?: Record<string, unknown>
  }[],
  edges: {
    from: string,   // "nodeId:portName"
    to: string      // "nodeId:portName"
  }[]
}
```

Edge syntax `"nodeId:portName"` is the canonical reference format. The evaluator validates that both ends exist at runtime boot (before the first tick) and throws a descriptive error if a port is missing.

---

## Reactive Node Graph

### Concept

Each entity runs its own node graph. Every tick the evaluator:

1. Pulls **tick inputs** (keyboard held state, `dt`, tick count, RNG) into source nodes
2. **Topologically sorts** the node graph (cycle detection → error at load time)
3. **Evaluates** each node in sorted order: reads input ports → calls node handler → writes output ports
4. **Applies side effects** (velocity mutations) to the entity's runtime state

"Reactive" means: changing an upstream value propagates forward without explicit wiring in the runtime — the topological evaluation order ensures outputs are always computed from fresh inputs.

### Port Types

Ports carry one of: `boolean | number | string | null`. Unconnected input ports use the node type's declared default. Type coercion is intentionally minimal (no implicit boolean↔number conversion).

### Day-0 Built-in Nodes

| Type | Input Ports | Output Ports | Description |
|---|---|---|---|
| `input.action` | — | `held: boolean`, `justPressed: boolean` | Reads a named action from `input.bindings`. Param: `action: string` |
| `entity.setVelocityFromAxes` | `left: boolean`, `right: boolean`, `up: boolean`, `down: boolean` | — | Sets `vx`/`vy` on the owning entity. Param: `speed: number`. Canvas y-axis is inverted: `up=true` → `vy = -speed`, `down=true` → `vy = +speed`. |
| `entity.applyForce` | `active: boolean` | — | Adds a fixed impulse per tick. Params: `fx: number`, `fy: number` |
| `core.timer` | — | `elapsed: number`, `tick: number` | Counts elapsed seconds and ticks from scene start |
| `core.constant` | — | `value: number \| boolean` | Emits a fixed value. Param: `value` |

These 5 node types are sufficient to author `hello.game.json`.

### Node Type Contract (for the registry)

```ts
interface NodeType {
  type: string;
  inputs: Record<string, { type: "boolean" | "number" | "string"; default: PortValue }>;
  outputs: Record<string, { type: "boolean" | "number" | "string" }>;
  evaluate(inputs: Record<string, PortValue>, ctx: NodeContext): Record<string, PortValue>;
}
```

`NodeContext` carries: entity ID, entity state (read-only), scene RNG, dt, tick count.

---

## Runtime Loop

Fixed-timestep accumulator pattern (identical to arcade-engine's `src/core/loop.ts`):

```
accumulator += realDeltaMs
while (accumulator >= stepMs):
    tick(stepMs / 1000)   // dt in seconds
    accumulator -= stepMs
render(accumulator / stepMs)  // interpolation alpha
```

`tick(dt)`:
1. Read raw keyboard state → resolve held/justPressed per binding
2. For each entity with a graph: evaluate graph (graph evaluator)
3. Apply velocity: `entity.x += entity.vx * dt`, `entity.y += entity.vy * dt`
4. Boundary clamp: keep entities within scene dimensions
5. Increment tick counter; advance RNG state checkpoint

**Determinism guarantee:** Two `GameState` instances initialized with the same `game.json` seed and driven with the same input sequence produce identical state at every tick. Asserted in `src/runtime/loop.test.ts`.

---

## Canvas 2D Renderer

`src/render/canvas/renderer.ts` exports `drawFrame(ctx: CanvasRenderingContext2D, state: SceneState)`:

1. Fill background color
2. For each entity: draw its shape (fillRect / arc) at interpolated position
3. HUD overlay (top-left): tick counter, FPS

The renderer is a pure function of state — no side effects, no internal state. `requestAnimationFrame` is managed by the caller (`src/index.ts: runGame()`).

---

## Public API (`src/index.ts`)

```ts
/** Parse and validate a game.json object. Returns typed GameDefinition or throws ZodError. */
export function validateGame(raw: unknown): GameDefinition

/** Initialize runtime state from a validated GameDefinition. */
export function loadGame(def: GameDefinition): GameState

/** Start the game loop, attach input listeners, begin rendering to canvas. Returns a stop() handle. */
export function runGame(state: GameState, canvas: HTMLCanvasElement): { stop(): void }
```

Three exports. That is the entire public surface in Epic 001.

---

## Canonical Example: `examples/hello.game.json`

```json
{
  "version": "1",
  "title": "Hello Arcade",
  "tick": { "hz": 60, "seed": 12345 },
  "input": {
    "bindings": [
      { "action": "left",  "keys": ["ArrowLeft", "KeyA"] },
      { "action": "right", "keys": ["ArrowRight", "KeyD"] },
      { "action": "up",    "keys": ["ArrowUp", "KeyW"] },
      { "action": "down",  "keys": ["ArrowDown", "KeyS"] }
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

A player square that moves in 4 directions with keyboard input. No TypeScript. No SDK imports.

---

## Testing Strategy

All tests use **Vitest** (no browser required). Canvas is not tested directly — the renderer is a pure function, integration verified manually via `pnpm dev`.

| File | What it tests |
|---|---|
| `src/schema/game.test.ts` | Valid game.json parses; missing fields throw ZodError; wrong types throw |
| `src/schema/node-graph.test.ts` | Valid graph parses; bad edge format throws |
| `src/graph/evaluator.test.ts` | Topological sort; cycle detection; node evaluation order; port propagation |
| `src/runtime/rng.test.ts` | Seeded determinism; range; distribution |
| `src/runtime/loop.test.ts` | Two identical seeds + inputs produce identical state at tick 100 |
| `src/nodes/*.test.ts` | Each built-in node: correct output for every input combination |

Tests follow **test-first**: failing test files land in the diff before any implementation.

---

## Toolchain

| Tool | Role |
|---|---|
| Vite | Dev server + build |
| TypeScript strict | Type safety; `noUncheckedIndexedAccess` + `noImplicitOverride` |
| Zod 3.x | Schema validation |
| Vitest | Unit tests |
| pnpm | Package manager |

No Phaser. No external renderer. No peer dependencies in v1.

---

## Acceptance Criteria

- `pnpm dev` boots a browser page showing `hello.game.json` running: a green square moves in 4 directions with WASD/arrow keys on an 800×600 dark canvas.
- `pnpm test` is green: all schema, graph, runtime, and node unit tests pass.
- `pnpm typecheck` is green.
- `validateGame(raw)` throws a `ZodError` with at least one field-level message when given an object missing required fields.
- Two `loadGame()` instances from the same parsed JSON, driven with the same tick sequence, produce byte-identical entity positions at tick 100.
- The node graph evaluator throws a descriptive error (not a generic crash) when loaded with an edge whose `from` port does not exist on the referenced node.

---

## Out of Scope (v1)

- Sprite / atlas rendering (epic 002+)
- Audio
- Multi-scene transitions
- Cross-entity communication via events
- Save/load
- Collision detection
- TypeScript SDK for game authors
