import { describe, it, expect } from 'vitest';
import { buildEvaluator } from './evaluator';
import type { NodeType, NodeContext, PortValue } from './types';

const doubleNode: NodeType = {
  type: 'test.double',
  inputs: { x: { type: 'number', default: 0 } },
  outputs: { out: { type: 'number' } },
  evaluate(inputs) {
    return { out: (inputs['x'] as number) * 2 };
  }
};

const addNode: NodeType = {
  type: 'test.add',
  inputs: {
    a: { type: 'number', default: 0 },
    b: { type: 'number', default: 0 }
  },
  outputs: { sum: { type: 'number' } },
  evaluate(inputs) {
    return { sum: (inputs['a'] as number) + (inputs['b'] as number) };
  }
};

const passNode: NodeType = {
  type: 'test.pass',
  inputs: { val: { type: 'boolean', default: false } },
  outputs: { out: { type: 'boolean' } },
  evaluate(inputs) {
    return { out: inputs['val'] ?? false };
  }
};

const testRegistry = new Map<string, NodeType>([
  ['test.double', doubleNode],
  ['test.add', addNode],
  ['test.pass', passNode]
]);

function makeCtx(): NodeContext {
  return {
    entityId: 'e1',
    entity: { vx: 0, vy: 0 },
    rng: () => 0,
    dt: 1 / 60,
    tick: 0,
    actionHeld: () => false,
    actionJustPressed: () => false,
    params: {}
  };
}

describe('buildEvaluator', () => {
  it('evaluates a single node using its default inputs', () => {
    const graph = { nodes: [{ id: 'a', type: 'test.double' }], edges: [] };
    const ev = buildEvaluator(graph, testRegistry);
    const vals = ev.evaluate(new Map(), makeCtx());
    expect(vals.get('a:out')).toBe(0);
  });

  it('propagates output of one node to input of another', () => {
    const graph = {
      nodes: [
        { id: 'dbl', type: 'test.double' },
        { id: 'add', type: 'test.add' }
      ],
      edges: [{ from: 'dbl:out', to: 'add:a' }]
    };
    const ev = buildEvaluator(graph, testRegistry);
    const initial = new Map<string, PortValue>([['dbl:x', 5]]);
    const vals = ev.evaluate(initial, makeCtx());
    expect(vals.get('dbl:out')).toBe(10); // 5 * 2
    expect(vals.get('add:sum')).toBe(10); // 10 + 0
  });

  it('uses initial values as source port overrides', () => {
    const graph = { nodes: [{ id: 'a', type: 'test.double' }], edges: [] };
    const ev = buildEvaluator(graph, testRegistry);
    const initial = new Map<string, PortValue>([['a:x', 7]]);
    const vals = ev.evaluate(initial, makeCtx());
    expect(vals.get('a:out')).toBe(14);
  });

  it('uses port default when input is unconnected and absent from initial values', () => {
    const graph = { nodes: [{ id: 'a', type: 'test.add' }], edges: [] };
    const ev = buildEvaluator(graph, testRegistry);
    const vals = ev.evaluate(new Map(), makeCtx());
    expect(vals.get('a:sum')).toBe(0);
  });

  it('evaluates a three-node chain in correct topological order', () => {
    const graph = {
      nodes: [
        { id: 'c', type: 'test.double' },
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.double' }
      ],
      edges: [
        { from: 'a:out', to: 'b:x' },
        { from: 'b:out', to: 'c:x' }
      ]
    };
    const ev = buildEvaluator(graph, testRegistry);
    const initial = new Map<string, PortValue>([['a:x', 1]]);
    const vals = ev.evaluate(initial, makeCtx());
    expect(vals.get('a:out')).toBe(2);
    expect(vals.get('b:out')).toBe(4);
    expect(vals.get('c:out')).toBe(8);
  });

  it('throws on unknown node type', () => {
    const graph = { nodes: [{ id: 'x', type: 'unknown.type' }], edges: [] };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/unknown node type/i);
  });

  it('throws with descriptive message when from-port does not exist', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.add' }
      ],
      edges: [{ from: 'a:nonexistent', to: 'b:a' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/a.*nonexistent/i);
  });

  it('throws with descriptive message when to-port does not exist', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.add' }
      ],
      edges: [{ from: 'a:out', to: 'b:nonexistent' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/b.*nonexistent/i);
  });

  it('throws with descriptive message when from-node does not exist', () => {
    const graph = {
      nodes: [{ id: 'b', type: 'test.add' }],
      edges: [{ from: 'ghost:out', to: 'b:a' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/ghost/i);
  });

  it('throws with descriptive message when to-node does not exist', () => {
    const graph = {
      nodes: [{ id: 'a', type: 'test.double' }],
      edges: [{ from: 'a:out', to: 'ghost:x' }]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/ghost/i);
  });

  it('throws on a cycle between two nodes', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.pass' },
        { id: 'b', type: 'test.pass' }
      ],
      edges: [
        { from: 'a:out', to: 'b:val' },
        { from: 'b:out', to: 'a:val' }
      ]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/cycle/i);
  });

  it('throws on duplicate wiring to the same input port', () => {
    const graph = {
      nodes: [
        { id: 'a', type: 'test.double' },
        { id: 'b', type: 'test.double' },
        { id: 'c', type: 'test.add' }
      ],
      edges: [
        { from: 'a:out', to: 'c:a' },
        { from: 'b:out', to: 'c:a' }
      ]
    };
    expect(() => buildEvaluator(graph, testRegistry)).toThrow(/duplicate/i);
  });
});
