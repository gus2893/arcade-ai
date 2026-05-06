import { z } from 'zod';

const InputBinding = z.object({
  action: z.string().min(1),
  keys: z.array(z.string().min(1)).min(1)
});

export const InputDefinition = z.object({
  bindings: z.array(InputBinding)
});

export type InputDefinition = z.infer<typeof InputDefinition>;
