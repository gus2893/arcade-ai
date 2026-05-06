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
