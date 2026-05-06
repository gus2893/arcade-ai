import type { GameDefinition } from './schema/game';
import type { GameState } from './runtime/state';
import { validateGame as _validate } from './schema/game';
import { createGameState, tick } from './runtime/loop';
import { globalRegistry } from './graph/registry';
import { coreTimer, coreConstant } from './nodes/core';
import { inputAction } from './nodes/input';
import { entitySetVelocityFromAxes, entityApplyForce } from './nodes/entity';
import { drawFrame } from './render/canvas/renderer';
import { loadAtlases } from './render/canvas/atlas-loader';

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

export async function runGame(
  state: GameState,
  canvas: HTMLCanvasElement
): Promise<{ stop(): void }> {
  const ctxOrNull = canvas.getContext('2d');
  if (!ctxOrNull) throw new Error('runGame: could not acquire 2d rendering context');
  const ctx: CanvasRenderingContext2D = ctxOrNull;

  const atlasCache = await loadAtlases(state.def.atlases);

  const stepMs = 1000 / state.def.tick.hz;
  let accumulator = 0;
  let lastTime = performance.now();
  let rafId = 0;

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
      state.justPressedActions.clear(); // clear after first tick — justPressed fires exactly once per physical key press
    }

    frameCount++;
    fpsAccum += realDt;
    if (fpsAccum >= 1000) {
      fps = frameCount;
      frameCount = 0;
      fpsAccum -= 1000;
    }

    drawFrame(ctx, state.scene, fps, atlasCache, state.def.atlases);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  return {
    stop() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
