import { z } from 'zod';

export const AtlasDefinition = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  frameW: z.number().int().positive(),
  frameH: z.number().int().positive(),
});
export type AtlasDefinition = z.infer<typeof AtlasDefinition>;
