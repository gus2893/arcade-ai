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
