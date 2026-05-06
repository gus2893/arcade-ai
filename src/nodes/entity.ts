import type { NodeType } from '../graph/types';

export const entitySetVelocityFromAxes: NodeType = {
  type: 'entity.setVelocityFromAxes',
  inputs: {
    left:  { type: 'boolean', default: false },
    right: { type: 'boolean', default: false },
    up:    { type: 'boolean', default: false },
    down:  { type: 'boolean', default: false }
  },
  outputs: {},
  evaluate(inputs, ctx) {
    const speed = ctx.params['speed'];
    if (typeof speed !== 'number') {
      throw new Error('entity.setVelocityFromAxes: missing required param "speed"');
    }
    let vx = 0;
    let vy = 0;
    if (inputs['left'])  vx -= speed;
    if (inputs['right']) vx += speed;
    if (inputs['up'])    vy -= speed; // canvas y-axis: up = negative vy
    if (inputs['down'])  vy += speed;
    ctx.entity.vx = vx;
    ctx.entity.vy = vy;
    return {};
  }
};

export const entityApplyForce: NodeType = {
  type: 'entity.applyForce',
  inputs: {
    active: { type: 'boolean', default: false }
  },
  outputs: {},
  evaluate(inputs, ctx) {
    const fx = ctx.params['fx'];
    const fy = ctx.params['fy'];
    if (typeof fx !== 'number') throw new Error('entity.applyForce: missing required param "fx"');
    if (typeof fy !== 'number') throw new Error('entity.applyForce: missing required param "fy"');
    if (inputs['active']) {
      ctx.entity.vx += fx;
      ctx.entity.vy += fy;
    }
    return {};
  }
};
