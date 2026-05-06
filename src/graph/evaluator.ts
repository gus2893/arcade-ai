import type { NodeGraphDefinition } from '../schema/node-graph';
import type { NodeContext, NodeType, PortValue } from './types';

export interface EvaluatorInstance {
  evaluate(initialValues: Map<string, PortValue>, ctx: NodeContext): Map<string, PortValue>;
}

function parsePortKey(key: string): { nodeId: string; portName: string } {
  const colon = key.indexOf(':');
  if (colon === -1) {
    throw new Error(`Invalid port reference: "${key}" — expected "nodeId:portName"`);
  }
  return { nodeId: key.slice(0, colon), portName: key.slice(colon + 1) };
}

export function buildEvaluator(
  graph: NodeGraphDefinition,
  registry: Map<string, NodeType>
): EvaluatorInstance {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  for (const node of graph.nodes) {
    if (!registry.has(node.type)) {
      throw new Error(`Unknown node type "${node.type}" on node "${node.id}"`);
    }
  }

  // edgeMap: "toNodeId:portName" → "fromNodeId:portName"
  const edgeMap = new Map<string, string>();

  for (const edge of graph.edges) {
    const from = parsePortKey(edge.from);
    const to = parsePortKey(edge.to);

    const fromNode = nodeById.get(from.nodeId);
    if (!fromNode) {
      throw new Error(`Edge references unknown node "${from.nodeId}" (from: "${edge.from}")`);
    }
    const fromType = registry.get(fromNode.type)!;
    if (!(from.portName in fromType.outputs)) {
      throw new Error(`Node "${from.nodeId}" has no output port "${from.portName}" (from: "${edge.from}")`);
    }

    const toNode = nodeById.get(to.nodeId);
    if (!toNode) {
      throw new Error(`Edge references unknown node "${to.nodeId}" (to: "${edge.to}")`);
    }
    const toType = registry.get(toNode.type)!;
    if (!(to.portName in toType.inputs)) {
      throw new Error(`Node "${to.nodeId}" has no input port "${to.portName}" (to: "${edge.to}")`);
    }

    if (edgeMap.has(edge.to)) {
      throw new Error(`Duplicate wiring to input port "${edge.to}"`);
    }
    edgeMap.set(edge.to, edge.from);
  }

  // Kahn's topological sort — O(n) with index pointer
  const successors = new Map<string, Set<string>>();
  const inDegree = new Map<string, number>();
  for (const node of graph.nodes) {
    successors.set(node.id, new Set());
    inDegree.set(node.id, 0);
  }
  for (const edge of graph.edges) {
    const from = parsePortKey(edge.from);
    const to = parsePortKey(edge.to);
    const succs = successors.get(from.nodeId)!;
    if (!succs.has(to.nodeId)) {
      succs.add(to.nodeId);
      inDegree.set(to.nodeId, (inDegree.get(to.nodeId) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [nodeId, deg] of inDegree) {
    if (deg === 0) queue.push(nodeId);
  }
  const topoOrder: string[] = [];
  let qi = 0;
  while (qi < queue.length) {
    const nodeId = queue[qi++]!;
    topoOrder.push(nodeId);
    for (const succ of successors.get(nodeId) ?? []) {
      const deg = (inDegree.get(succ) ?? 0) - 1;
      inDegree.set(succ, deg);
      if (deg === 0) queue.push(succ);
    }
  }

  if (topoOrder.length !== graph.nodes.length) {
    throw new Error('Node graph contains a cycle — cannot evaluate');
  }

  return {
    evaluate(initialValues, ctx) {
      const portValues = new Map<string, PortValue>(initialValues);

      for (const nodeId of topoOrder) {
        const instance = nodeById.get(nodeId)!;
        const nodeType = registry.get(instance.type)!;
        const params = instance.params ?? {};

        const inputs: Record<string, PortValue> = {};
        for (const [portName, portDef] of Object.entries(nodeType.inputs)) {
          const portKey = `${nodeId}:${portName}`;
          const sourceKey = edgeMap.get(portKey);
          if (sourceKey !== undefined) {
            inputs[portName] = portValues.get(sourceKey) ?? null;
          } else if (portValues.has(portKey)) {
            inputs[portName] = portValues.get(portKey)!;
          } else {
            inputs[portName] = portDef.default;
          }
        }

        const outputs = nodeType.evaluate(inputs, { ...ctx, params });
        for (const [portName, value] of Object.entries(outputs)) {
          portValues.set(`${nodeId}:${portName}`, value);
        }
      }

      return portValues;
    }
  };
}
