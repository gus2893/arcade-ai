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
