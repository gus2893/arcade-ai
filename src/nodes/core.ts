import type { NodeType } from '../graph/types';

export const coreTimer: NodeType = {
  type: 'core.timer',
  inputs: {},
  outputs: {
    elapsed: { type: 'number' },
    tick: { type: 'number' }
  },
  evaluate(_inputs, ctx) {
    return {
      elapsed: ctx.tick * ctx.dt,
      tick: ctx.tick
    };
  }
};

export const coreConstant: NodeType = {
  type: 'core.constant',
  inputs: {},
  outputs: {
    value: { type: 'number' }
  },
  evaluate(_inputs, ctx) {
    const v = ctx.params['value'];
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      return { value: v };
    }
    return { value: 0 };
  }
};
