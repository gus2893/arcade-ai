import { z } from 'zod';
import { NodeGraphDefinition } from './node-graph';

const RectShape = z.object({
  type: z.literal('rect'),
  w: z.number().positive(),
  h: z.number().positive(),
  color: z.string().min(1),
});

const CircleShape = z.object({
  type: z.literal('circle'),
  r: z.number().positive(),
  color: z.string().min(1),
});

const SpriteShape = z.object({
  type: z.literal('sprite'),
  atlas: z.string().min(1),
  frame: z.number().int().min(0),
  w: z.number().positive().optional(),
  h: z.number().positive().optional(),
  flipX: z.boolean().optional(),
  flipY: z.boolean().optional(),
});

const ShapeDefinition = z.discriminatedUnion('type', [RectShape, CircleShape, SpriteShape]);
export type ShapeDefinition = z.infer<typeof ShapeDefinition>;

export const EntityDefinition = z.object({
  id: z.string().min(1),
  x: z.number(),
  y: z.number(),
  shape: ShapeDefinition,
  graph: NodeGraphDefinition.optional(),
});
export type EntityDefinition = z.infer<typeof EntityDefinition>;
