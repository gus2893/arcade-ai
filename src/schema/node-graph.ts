import { z } from 'zod';

const NodeInstance = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  params: z.record(z.unknown()).optional()
});

const EdgeDefinition = z.object({
  from: z.string().min(1),
  to: z.string().min(1)
});

export const NodeGraphDefinition = z.object({
  nodes: z.array(NodeInstance),
  edges: z.array(EdgeDefinition)
});

export type NodeGraphDefinition = z.infer<typeof NodeGraphDefinition>;
