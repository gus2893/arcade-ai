import { z } from 'zod';
import { NodeGraphDefinition } from './node-graph';

const RectShape = z.object({
  type: z.literal('rect'),
  w: z.number().positive(),
  h: z.number().positive(),
  color: z.string().min(1)
});

const CircleShape = z.object({
  type: z.literal('circle'),
  r: z.number().positive(),
  color: z.string().min(1)
});

const ShapeDefinition = z.discriminatedUnion('type', [RectShape, CircleShape]);
export type ShapeDefinition = z.infer<typeof ShapeDefinition>;

export const EntityDefinition = z.object({
  id: z.string().min(1),
  x: z.number(),
  y: z.number(),
  shape: ShapeDefinition,
  graph: NodeGraphDefinition.optional()
});

export type EntityDefinition = z.infer<typeof EntityDefinition>;
