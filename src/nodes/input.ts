import type { NodeType } from '../graph/types';

export const inputAction: NodeType = {
  type: 'input.action',
  inputs: {},
  outputs: {
    held: { type: 'boolean' },
    justPressed: { type: 'boolean' }
  },
  evaluate(_inputs, ctx) {
    const action = ctx.params['action'];
    if (typeof action !== 'string' || action.length === 0) {
      throw new Error('input.action: missing required param "action"');
    }
    return {
      held: ctx.actionHeld(action),
      justPressed: ctx.actionJustPressed(action)
    };
  }
};
