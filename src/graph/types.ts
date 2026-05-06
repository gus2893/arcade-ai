export type PortValue = boolean | number | string | null;

export interface MutableEntityRef {
  vx: number;
  vy: number;
}

export interface NodeContext {
  entityId: string;
  entity: MutableEntityRef;
  rng: () => number;
  dt: number;
  tick: number;
  actionHeld: (action: string) => boolean;
  actionJustPressed: (action: string) => boolean;
  params: Record<string, unknown>;
}

export interface NodeType {
  type: string;
  inputs: Record<string, { type: 'boolean' | 'number' | 'string'; default: PortValue }>;
  outputs: Record<string, { type: 'boolean' | 'number' | 'string' }>;
  evaluate(inputs: Record<string, PortValue>, ctx: NodeContext): Record<string, PortValue>;
}
