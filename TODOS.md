# arcade-ai TODOs

## Authoring & Tooling

### JSON Schema export for game authoring tooling
**What:** Add a `pnpm run schema:export` script (or build step) that generates a standard JSON Schema from the Zod definitions. Output to `dist/game-schema.json`.

**Why:** Zod schemas are TypeScript. Authoring tools (VS Code autocomplete, external validators, AI agents operating without context on the TypeScript source) would benefit from a JSON Schema that can be referenced via `$schema`. Currently, the spec doc + hello.game.json provide enough context for Claude-class AI agents, but a formal schema would enable tool integration and schema validation outside the engine.

**Current state:** Not needed for AI-agent authoring in v1 (the spec doc is sufficient), but the right tool for v2+ when games are authored outside the arcade-ai project context.

**Depends on:** `zod-to-json-schema` package or manual Zod output format.

## Port & Type System

### Port type enforcement in the graph evaluator
**What:** When `buildEvaluator()` validates edges, also check that the from-port's declared type matches the to-port's declared input type. Throw a descriptive error on mismatch (e.g., "edge 'const:value' (number) → 'vel:left' (boolean) — type mismatch").

**Why:** Currently a `core.constant(value:0)` wired to a boolean port silently passes `0`, which JavaScript treats as falsy. This makes authoring confusing — numeric 0 stops movement, numeric 1 enables it, but the schema says the port expects boolean. No error is thrown.

**Current state:** Epic 001's hello.game.json wires everything correctly. No user-visible issue today.

**Depends on:** Implement alongside any epic that adds the plugin/custom node authoring story.

## Error Handling

### Error boundary in runGame() RAF loop
**What:** Wrap `tick(state, dt)` in a try/catch inside the `frame()` RAF callback. On error, stop the loop and render an error message on the canvas (red overlay + error text).

**Why:** Currently, if any node's `evaluate()` throws at runtime, the exception propagates up through the RAF callback, the browser catches it, and the game silently freezes. The user sees a frozen canvas with no feedback; the error is only visible in DevTools. This matters when custom/plugin nodes are added.

**Current state:** Epic 001's 5 built-in nodes are all unit-tested and cannot throw in normal operation. Add this when introducing a plugin node system in a future epic.

**Depends on:** A future "plugin nodes" or "node authoring" epic.

## Performance

### Pre-allocate port values Map per entity
**What:** Change `evaluator.evaluate()` to accept a reusable `Map<string, PortValue>` rather than allocating a new one each call. Pre-allocate one per entity at `createGameState` time and clear it at the start of each tick.

**Why:** Currently `tick()` calls `evaluator.evaluate(new Map(), ctx)` on every game tick — 60 short-lived Map allocations per entity per second. At scale (100+ entities at 60hz) this creates GC pressure. Zero impact for single-entity demos.

**Current state:** Requires an interface change to `EvaluatorInstance.evaluate()` signature. The evaluator's internal accumulation logic would need to work in-place rather than building a fresh map.

**Depends on:** A future perf epic. Not needed until there are multiple entities in a scene.
