import { z } from 'zod';

export const TickDefinition = z.object({
  hz: z.number().int().min(1).max(120).default(60),
  seed: z.number().int().min(0).max(4294967295)
});

export type TickDefinition = z.infer<typeof TickDefinition>;
