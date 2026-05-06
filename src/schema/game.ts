import { z } from 'zod';
import { TickDefinition } from './tick';
import { InputDefinition } from './input';
import { SceneDefinition } from './scene';
import { AtlasDefinition } from './atlas';

export const GameDefinition = z.object({
  version: z.literal('1'),
  title: z.string().min(1),
  tick: TickDefinition,
  input: InputDefinition,
  scenes: z.array(SceneDefinition).min(1),
  atlases: z.array(AtlasDefinition).default([]),
});
export type GameDefinition = z.infer<typeof GameDefinition>;

export function validateGame(raw: unknown): GameDefinition {
  return GameDefinition.parse(raw);
}
