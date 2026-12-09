export function serializeAndValidateGraph(workflowName, nodes, edges) {
  if (!nodes || nodes.length === 0) {
    throw new Error('Canvas is empty. Add at least one Sensor node and one Action node.');
  }

  const hasSensor = nodes.some((n) => n.type === 'sensorNode');
  const hasAction = nodes.some((n) => n.type === 'actionNode');

  if (!hasSensor || !hasAction) {
    throw new Error('Pipeline must include at least one Data Source and one Action Trigger.');
  }

  const connectedNodeIds = new Set();
  edges.forEach((edge) => {
    connectedNodeIds.add(edge.source);
    connectedNodeIds.add(edge.target);
  });

  const orphanNodes = nodes.filter((n) => !connectedNodeIds.has(n.id));
  if (orphanNodes.length > 0) {
    throw new Error(`Disconnected node detected: "${orphanNodes[0].id}". Connect or remove it before deploying.`);
  }

  return {
    name: workflowName || 'Untitled Rule Pipeline',
    isActive: true,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type,
      data: n.data,
      position: n.position,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    })),
  };
}

export function parseImportedGraph(rawJsonString) {
  let parsed;
  try {
    parsed = JSON.parse(rawJsonString);
  } catch {
    throw new Error('Invalid JSON file. Please upload a valid NexusFlow workflow JSON.');
  }

  if (!parsed || !Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
    throw new Error('Missing "nodes" or "edges" arrays in the uploaded workflow file.');
  }

  const restoredNodes = parsed.nodes.map((node, idx) => ({
    id: node.id || `imported_node_${idx + 1}`,
    type: node.type || 'mathNode',
    position: node.position || { x: 100 + idx * 240, y: 160 },
    data: node.data || {},
  }));

  const restoredEdges = parsed.edges.map((edge, idx) => ({
    id: edge.id || `edge_${edge.source}_to_${edge.target}_${idx}`,
    source: edge.source,
    target: edge.target,
    type: 'glowEdge',
  }));

  return {
    name: parsed.name || 'Imported Rule Pipeline',
    isActive: parsed.isActive ?? true,
    nodes: restoredNodes,
    edges: restoredEdges,
  };
}

function summarizeNode(node) {
  if (!node) return 'Missing node';
  const d = node.data || {};
  if (node.type === 'sensorNode') {
    return `Sensor(${d.sensorId || 'unassigned'} : ${d.metric || 'temperature'})`;
  }
  if (node.type === 'mathNode') {
    if (d.operation === 'movingAverage') {
      return `MovingAvg(window=${d.windowSize || 5})`;
    }
    return `Condition(${d.operator || '>'} ${d.threshold ?? 80})`;
  }
  if (node.type === 'actionNode') {
    return `Action(${(d.actionType || 'sms').toUpperCase()} -> ${d.target || 'n/a'})`;
  }
  return node.type;
}

export function compileRulePreview(workflowName, nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const orderedEdges = edges.map((edge) => {
    const sourceNode = nodeMap.get(edge.source);
    const targetNode = nodeMap.get(edge.target);
    return {
      edgeId: edge.id,
      from: {
        id: edge.source,
        type: sourceNode?.type || 'unknown',
        summary: summarizeNode(sourceNode),
      },
      to: {
        id: edge.target,
        type: targetNode?.type || 'unknown',
        summary: summarizeNode(targetNode),
      },
    };
  });

  return {
    ruleName: workflowName || 'Untitled Rule Pipeline',
    totalNodes: nodes.length,
    totalConnections: edges.length,
    pipelineSteps: orderedEdges,
  };
}

export function getGraphReadiness(nodes, edges) {
  const hasSensor = nodes.some((n) => n.type === 'sensorNode');
  const hasAction = nodes.some((n) => n.type === 'actionNode');
  const hasMath = nodes.some((n) => n.type === 'mathNode');

  const connectedNodeIds = new Set();
  edges.forEach((edge) => {
    connectedNodeIds.add(edge.source);
    connectedNodeIds.add(edge.target);
  });

  const orphanCount = nodes.filter((n) => !connectedNodeIds.has(n.id)).length;
  const isReadyToDeploy = nodes.length > 0 && hasSensor && hasAction && orphanCount === 0;

  return {
    hasSensor,
    hasMath,
    hasAction,
    orphanCount,
    isReadyToDeploy,
  };
}

export function layoutNodesHorizontally(nodes, edges) {
  if (!nodes || nodes.length === 0) return [];

  const inDegree = new Map();
  const adjacency = new Map();

  nodes.forEach((node) => {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  });

  edges.forEach((edge) => {
    if (adjacency.has(edge.source) && inDegree.has(edge.target)) {
      adjacency.get(edge.source).push(edge.target);
      inDegree.set(edge.target, inDegree.get(edge.target) + 1);
    }
  });

  const depthMap = new Map();
  const queue = [];

  nodes.forEach((node) => {
    if (inDegree.get(node.id) === 0) {
      depthMap.set(node.id, 0);
      queue.push(node.id);
    }
  });

  while (queue.length > 0) {
    const currentId = queue.shift();
    const currentDepth = depthMap.get(currentId) ?? 0;

    (adjacency.get(currentId) || []).forEach((nextId) => {
      const nextDepth = Math.max(depthMap.get(nextId) ?? 0, currentDepth + 1);
      depthMap.set(nextId, nextDepth);
      inDegree.set(nextId, inDegree.get(nextId) - 1);
      if (inDegree.get(nextId) === 0) {
        queue.push(nextId);
      }
    });
  }

  const columnCounts = new Map();
  const horizontalSpacing = 270;
  const verticalSpacing = 140;

  return nodes.map((node, index) => {
    const col = depthMap.get(node.id) ?? index;
    const rowIndex = columnCounts.get(col) ?? 0;
    columnCounts.set(col, rowIndex + 1);

    return {
      ...node,
      position: {
        x: 60 + col * horizontalSpacing,
        y: 120 + rowIndex * verticalSpacing,
      },
    };
  });
}

export function getGraphStats(nodes, edges) {
  const sensorCount = nodes.filter((n) => n.type === 'sensorNode').length;
  const mathCount = nodes.filter((n) => n.type === 'mathNode').length;
  const actionCount = nodes.filter((n) => n.type === 'actionNode').length;

  return {
    totalNodes: nodes.length,
    totalEdges: edges.length,
    sensorCount,
    mathCount,
    actionCount,
  };
}