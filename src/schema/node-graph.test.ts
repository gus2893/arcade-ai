import { describe, it, expect } from 'vitest';
import { NodeGraphDefinition } from './node-graph';

describe('NodeGraphDefinition', () => {
  it('parses a valid graph with nodes and edges', () => {
    const r = NodeGraphDefinition.parse({
      nodes: [
        { id: 'a', type: 'input.action', params: { action: 'left' } },
        { id: 'b', type: 'entity.setVelocityFromAxes', params: { speed: 200 } }
      ],
      edges: [{ from: 'a:held', to: 'b:left' }]
    });
    expect(r.nodes).toHaveLength(2);
    expect(r.edges[0]?.from).toBe('a:held');
  });

  it('parses a graph with no edges', () => {
    const r = NodeGraphDefinition.parse({
      nodes: [{ id: 'c', type: 'core.constant', params: { value: 1 } }],
      edges: []
    });
    expect(r.edges).toHaveLength(0);
  });

  it('parses a node without params field', () => {
    const r = NodeGraphDefinition.parse({
      nodes: [{ id: 't', type: 'core.timer' }],
      edges: []
    });
    expect(r.nodes[0]?.params).toBeUndefined();
  });

  it('rejects node with empty id', () => {
    expect(() =>
      NodeGraphDefinition.parse({ nodes: [{ id: '', type: 'core.timer' }], edges: [] })
    ).toThrow();
  });

  it('rejects edge with missing to field', () => {
    expect(() =>
      NodeGraphDefinition.parse({
        nodes: [{ id: 'a', type: 'core.timer' }],
        edges: [{ from: 'a:elapsed' }]
      })
    ).toThrow();
  });

  it('rejects edge with non-string from field', () => {
    expect(() =>
      NodeGraphDefinition.parse({
        nodes: [{ id: 'a', type: 'core.timer' }],
        edges: [{ from: 123, to: 'b:x' }]
      })
    ).toThrow();
  });
});
