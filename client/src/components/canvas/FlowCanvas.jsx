import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import ReactFlow, {
  ReactFlowProvider,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
} from 'reactflow';
import 'reactflow/dist/style.css';
import axios from 'axios';
import { Braces, Unlink, LayoutGrid, Crosshair, Undo2, Redo2, Wifi, WifiOff } from 'lucide-react';

import SensorNode from './nodes/SensorNode';
import MathNode from './nodes/MathNode';
import ActionNode from './nodes/ActionNode';
import GlowEdge from './edges/GlowEdge';
import NodeSidebar from './NodeSidebar';
import PropertiesPanel from './PropertiesPanel';
import WorkflowToolbar from './WorkflowToolbar';
import RulePreviewDrawer from './RulePreviewDrawer';
import CanvasActivityLog from './CanvasActivityLog';
import {
  serializeAndValidateGraph,
  parseImportedGraph,
  compileRulePreview,
  getGraphReadiness,
  layoutNodesHorizontally,
  getGraphStats,
} from '../../utils/graphSerializer';
import '../../styles/canvas.css';

const nodeTypes = {
  sensorNode: SensorNode,
  mathNode: MathNode,
  actionNode: ActionNode,
};

const edgeTypes = {
  glowEdge: GlowEdge,
};

let idCounter = 1;
const getNextId = () => `node_${Date.now()}_${idCounter++}`;

export default function FlowCanvas({ activeEdgeIds = new Set() }) {
  const reactFlowWrapper = useRef(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [nodeFilter, setNodeFilter] = useState('');

  const [savedWorkflows, setSavedWorkflows] = useState([]);
  const [activeWorkflowId, setActiveWorkflowId] = useState('');
  const [workflowName, setWorkflowName] = useState('Turbine Overheat Rule');
  const [isActive, setIsActive] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [backendOnline, setBackendOnline] = useState(false);
  const [simulatedEdgeIds, setSimulatedEdgeIds] = useState(new Set());
  const [showPreviewDrawer, setShowPreviewDrawer] = useState(false);
  const [autoStream, setAutoStream] = useState(false);
  const [eventLogs, setEventLogs] = useState([]);

  const [pastSnapshots, setPastSnapshots] = useState([]);
  const [futureSnapshots, setFutureSnapshots] = useState([]);

  const recordEvent = useCallback((message) => {
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setEventLogs((prev) => [
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, message, time },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const pushHistorySnapshot = useCallback(
    (currentNodes = nodes, currentEdges = edges) => {
      setPastSnapshots((prev) => [
        ...prev.slice(-19),
        {
          nodes: currentNodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } })),
          edges: currentEdges.map((e) => ({ ...e })),
        },
      ]);
      setFutureSnapshots([]);
    },
    [nodes, edges]
  );

  const handleUndo = () => {
    if (pastSnapshots.length === 0) return;
    const previous = pastSnapshots[pastSnapshots.length - 1];
    setFutureSnapshots((prev) => [
      ...prev,
      {
        nodes: nodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } })),
        edges: edges.map((e) => ({ ...e })),
      },
    ]);
    setPastSnapshots((prev) => prev.slice(0, -1));
    setNodes(previous.nodes);
    setEdges(previous.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setStatusMsg('Undid last canvas change');
    recordEvent('Undid last canvas graph change');
  };

  const handleRedo = () => {
    if (futureSnapshots.length === 0) return;
    const next = futureSnapshots[futureSnapshots.length - 1];
    setPastSnapshots((prev) => [
      ...prev,
      {
        nodes: nodes.map((n) => ({ ...n, position: { ...n.position }, data: { ...n.data } })),
        edges: edges.map((e) => ({ ...e })),
      },
    ]);
    setFutureSnapshots((prev) => prev.slice(0, -1));
    setNodes(next.nodes);
    setEdges(next.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setStatusMsg('Redid canvas change');
    recordEvent('Redid canvas graph change');
  };

  const fetchWorkflows = useCallback(async () => {
    try {
      const res = await axios.get('/api/workflows');
      setBackendOnline(true);
      if (Array.isArray(res.data)) {
        setSavedWorkflows(res.data);
      }
    } catch {
      setBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkflows();
  }, [fetchWorkflows]);

  const isValidConnection = useCallback((connection) => {
    return connection.source !== connection.target;
  }, []);

  const onConnect = useCallback(
    (params) => {
      pushHistorySnapshot();
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            id: `edge_${params.source}_to_${params.target}`,
            type: 'glowEdge',
          },
          eds
        )
      );
      recordEvent(`Connected ${params.source} → ${params.target}`);
    },
    [setEdges, pushHistorySnapshot, recordEvent]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const rawData = event.dataTransfer.getData('application/reactflow');
      if (!rawData || !reactFlowInstance) return;

      const template = JSON.parse(rawData);
      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode = {
        id: getNextId(),
        type: template.type,
        position,
        data: { ...template.defaultData },
      };

      pushHistorySnapshot();
      setNodes((nds) => nds.concat(newNode));
      recordEvent(`Added ${template.label} (${newNode.id})`);
    },
    [reactFlowInstance, setNodes, pushHistorySnapshot, recordEvent]
  );

  const updateNodeData = (nodeId, newData) => {
    setNodes((nds) =>
      nds.map((node) => (node.id === nodeId ? { ...node, data: newData } : node))
    );
  };

  const handleDuplicateNode = (nodeId) => {
    const sourceNode = nodes.find((n) => n.id === nodeId);
    if (!sourceNode) return;

    const clonedNode = {
      id: getNextId(),
      type: sourceNode.type,
      position: {
        x: sourceNode.position.x + 45,
        y: sourceNode.position.y + 55,
      },
      data: { ...sourceNode.data },
    };

    pushHistorySnapshot();
    setNodes((nds) => nds.concat(clonedNode));
    setSelectedNodeId(clonedNode.id);
    setSelectedEdgeId(null);
    setStatusMsg(`Duplicated ${nodeId} → ${clonedNode.id}`);
    recordEvent(`Duplicated ${nodeId} as ${clonedNode.id}`);
  };

  const handleDeleteNode = (nodeId) => {
    pushHistorySnapshot();
    setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
    setSelectedNodeId(null);
    setStatusMsg(`Removed ${nodeId}`);
    recordEvent(`Deleted node ${nodeId}`);
  };

  const handleDeleteSelectedEdge = () => {
    if (!selectedEdgeId) return;
    pushHistorySnapshot();
    setEdges((eds) => eds.filter((e) => e.id !== selectedEdgeId));
    recordEvent(`Disconnected wire ${selectedEdgeId}`);
    setStatusMsg(`Disconnected ${selectedEdgeId}`);
    setSelectedEdgeId(null);
  };

  const handleClearEdges = () => {
    pushHistorySnapshot();
    setEdges([]);
    setSelectedEdgeId(null);
    setAutoStream(false);
    setStatusMsg('Cleared all wire connections');
    recordEvent('Cleared all canvas wire connections');
  };

  const handleAutoLayout = () => {
    if (nodes.length === 0) return;
    pushHistorySnapshot();
    const arranged = layoutNodesHorizontally(nodes, edges);
    setNodes(arranged);
    setStatusMsg('Aligned nodes left-to-right');
    recordEvent(`Auto-aligned ${nodes.length} nodes horizontally`);
    if (reactFlowInstance) {
      setTimeout(() => reactFlowInstance.fitView({ padding: 0.25, duration: 300 }), 50);
    }
  };

  const handleFocusNode = (nodeId) => {
    if (!nodeId) return;
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return;
    setSelectedNodeId(nodeId);
    setSelectedEdgeId(null);
    if (reactFlowInstance) {
      reactFlowInstance.setCenter(
        target.position.x + 100,
        target.position.y + 50,
        { zoom: 1.1, duration: 350 }
      );
    }
  };

  const handleLoadDemoPreset = () => {
    const demoNodes = [
      { id: 'node_1', type: 'sensorNode', position: { x: 60, y: 160 }, data: { sensorId: 'turbine-01', metric: 'temperature' } },
      { id: 'node_2', type: 'mathNode', position: { x: 320, y: 160 }, data: { operation: 'movingAverage', windowSize: 5 } },
      { id: 'node_3', type: 'mathNode', position: { x: 580, y: 160 }, data: { operation: 'threshold', operator: '>', threshold: 80 } },
      { id: 'node_4', type: 'actionNode', position: { x: 840, y: 160 }, data: { actionType: 'sms', target: '+919999999999' } },
    ];
    const demoEdges = [
      { id: 'edge_node_1_to_node_2', source: 'node_1', target: 'node_2', type: 'glowEdge' },
      { id: 'edge_node_2_to_node_3', source: 'node_2', target: 'node_3', type: 'glowEdge' },
      { id: 'edge_node_3_to_node_4', source: 'node_3', target: 'node_4', type: 'glowEdge' },
    ];

    pushHistorySnapshot();
    setActiveWorkflowId('');
    setWorkflowName('Turbine Overheat Protection');
    setNodes(demoNodes);
    setEdges(demoEdges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setNodeFilter('');
    setStatusMsg('Loaded Turbine Overheat demo pipeline');
    recordEvent('Loaded Turbine Overheat demo pipeline (4 nodes, 3 edges)');
  };

  const handleExportJson = () => {
    try {
      const payload = serializeAndValidateGraph(workflowName, nodes, edges);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (workflowName || 'nexusflow-rule').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      link.href = url;
      link.download = `${slug}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Exported ${slug}.json`);
      recordEvent(`Exported workflow JSON (${slug}.json)`);
    } catch (err) {
      setStatusMsg(`Export failed: ${err.message}`);
      recordEvent(`Export error: ${err.message}`);
    }
  };

  const handleImportJson = (rawText) => {
    try {
      const restored = parseImportedGraph(rawText);
      pushHistorySnapshot();
      setActiveWorkflowId('');
      setWorkflowName(restored.name);
      setIsActive(restored.isActive);
      setNodes(restored.nodes);
      setEdges(restored.edges);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setNodeFilter('');
      setStatusMsg(`Imported "${restored.name}" (${restored.nodes.length} nodes)`);
      recordEvent(`Imported workflow "${restored.name}"`);
    } catch (err) {
      setStatusMsg(`Import failed: ${err.message}`);
      recordEvent(`Import error: ${err.message}`);
    }
  };

  const handleSelectWorkflow = (wfId) => {
    if (!wfId) {
      handleNewWorkflow();
      return;
    }
    const found = savedWorkflows.find((w) => (w._id || w.workflowId) === wfId);
    if (!found) return;

    pushHistorySnapshot();
    setActiveWorkflowId(wfId);
    setWorkflowName(found.name);
    setIsActive(found.isActive ?? true);
    setNodes(found.nodes || []);
    setEdges(
      (found.edges || []).map((e) => ({
        ...e,
        type: 'glowEdge',
      }))
    );
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setNodeFilter('');
    setStatusMsg(`Loaded "${found.name}"`);
    recordEvent(`Loaded saved workflow "${found.name}"`);
  };

  const handleNewWorkflow = () => {
    pushHistorySnapshot();
    setActiveWorkflowId('');
    setWorkflowName('New IoT Rule');
    setIsActive(true);
    setAutoStream(false);
    setNodes([]);
    setEdges([]);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setNodeFilter('');
    setStatusMsg('');
    recordEvent('Started a fresh blank canvas');
  };

  const handleToggleActive = async () => {
    if (!activeWorkflowId) return;
    try {
      const nextState = !isActive;
      await axios.put(`/api/workflows/${activeWorkflowId}/toggle`, { isActive: nextState });
      setIsActive(nextState);
      setStatusMsg(nextState ? 'Rule Activated' : 'Rule Paused');
      recordEvent(`${nextState ? 'Activated' : 'Paused'} rule "${workflowName}"`);
      fetchWorkflows();
    } catch (err) {
      setStatusMsg(`Toggle failed: ${err.message}`);
    }
  };

  const handleDeployPipeline = async () => {
    try {
      setStatusMsg('Validating & deploying...');
      const payload = serializeAndValidateGraph(workflowName, nodes, edges);
      console.log('Serialized Graph JSON:', JSON.stringify(payload, null, 2));
      const res = await axios.post('/api/workflows', payload);
      const newId = res.data._id || res.data.workflowId;
      setActiveWorkflowId(newId);
      setBackendOnline(true);
      setStatusMsg(`Deployed! ID: ${newId}`);
      recordEvent(`Deployed rule "${workflowName}" (${newId})`);
      fetchWorkflows();
    } catch (err) {
      setStatusMsg(`Error: ${err.response?.data?.message || err.message}`);
      recordEvent(`Deploy failed: ${err.response?.data?.message || err.message}`);
    }
  };

  const triggerPulseOnce = useCallback(() => {
    if (edges.length === 0) return;
    edges.forEach((edge, index) => {
      setTimeout(() => {
        setSimulatedEdgeIds((prev) => new Set(prev).add(edge.id));
        setTimeout(() => {
          setSimulatedEdgeIds((prev) => {
            const copy = new Set(prev);
            copy.delete(edge.id);
            return copy;
          });
        }, 700);
      }, index * 350);
    });
  }, [edges]);

  const handleSimulatePulse = () => {
    if (edges.length === 0) {
      setStatusMsg('Connect at least two nodes to test wire glow.');
      return;
    }
    setStatusMsg('Simulating live telemetry stream...');
    recordEvent(`Triggered wire glow pulse across ${edges.length} edge(s)`);
    triggerPulseOnce();
  };

  useEffect(() => {
    if (!autoStream || edges.length === 0) return;
    triggerPulseOnce();
    const interval = setInterval(triggerPulseOnce, 2200);
    return () => clearInterval(interval);
  }, [autoStream, edges, triggerPulseOnce]);

  const compiledPreview = useMemo(
    () => compileRulePreview(workflowName, nodes, edges),
    [workflowName, nodes, edges]
  );

  const readiness = useMemo(() => getGraphReadiness(nodes, edges), [nodes, edges]);
  const graphStats = useMemo(() => getGraphStats(nodes, edges), [nodes, edges]);

  const filteredJumpNodes = useMemo(() => {
    const query = nodeFilter.trim().toLowerCase();
    if (!query) return nodes;
    return nodes.filter((n) => {
      const label = `${n.id} ${n.type} ${n.data?.sensorId || ''} ${n.data?.operation || ''} ${n.data?.actionType || ''}`.toLowerCase();
      return label.includes(query);
    });
  }, [nodes, nodeFilter]);

  const renderedEdges = useMemo(() => {
    return edges.map((edge) => ({
      ...edge,
      data: {
        ...edge.data,
        isGlowing: activeEdgeIds.has(edge.id) || simulatedEdgeIds.has(edge.id),
      },
    }));
  }, [edges, activeEdgeIds, simulatedEdgeIds]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) || null;

  return (
    <div className="flex flex-col h-full bg-slate-950">
      <WorkflowToolbar
        workflowName={workflowName}
        setWorkflowName={setWorkflowName}
        savedWorkflows={savedWorkflows}
        activeWorkflowId={activeWorkflowId}
        isActive={isActive}
        onSelectWorkflow={handleSelectWorkflow}
        onNewWorkflow={handleNewWorkflow}
        onToggleActive={handleToggleActive}
        onDeploy={handleDeployPipeline}
        onSimulatePulse={handleSimulatePulse}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        statusMsg={statusMsg}
      />

      <div className="flex flex-1 overflow-hidden">
        <NodeSidebar onLoadDemoPreset={handleLoadDemoPreset} />

        <div className="flex-1 h-full relative" ref={reactFlowWrapper}>
          <div className="absolute bottom-4 left-16 z-10 flex flex-wrap items-center gap-2">
            <span
              className={`flex items-center gap-1 text-[11px] font-medium px-2.5 py-1.5 rounded border ${
                backendOnline
                  ? 'bg-emerald-950/90 border-emerald-700 text-emerald-300'
                  : 'bg-slate-900/90 border-slate-700 text-slate-400'
              }`}
              title="Checks /api/workflows backend availability"
            >
              {backendOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {backendOnline ? 'API Online' : 'Frontend Mode'}
            </span>

            <button
              onClick={handleUndo}
              disabled={pastSnapshots.length === 0}
              className="flex items-center gap-1 bg-slate-900/95 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-medium px-2.5 py-1.5 rounded shadow"
              title="Undo last graph change"
            >
              <Undo2 size={14} />
              Undo
            </button>

            <button
              onClick={handleRedo}
              disabled={futureSnapshots.length === 0}
              className="flex items-center gap-1 bg-slate-900/95 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-medium px-2.5 py-1.5 rounded shadow"
              title="Redo graph change"
            >
              <Redo2 size={14} />
              Redo
            </button>

            <button
              onClick={() => setShowPreviewDrawer((prev) => !prev)}
              className="flex items-center gap-1.5 bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-teal-300 text-xs font-medium px-3 py-1.5 rounded shadow"
            >
              <Braces size={14} />
              {showPreviewDrawer ? 'Hide Rule JSON' : 'Inspect Rule JSON'}
            </button>

            {nodes.length > 0 && (
              <>
                <button
                  onClick={handleAutoLayout}
                  className="flex items-center gap-1.5 bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-sky-300 text-xs font-medium px-3 py-1.5 rounded shadow"
                >
                  <LayoutGrid size={14} />
                  Auto-Layout
                </button>

                <div className="flex items-center gap-1.5 bg-slate-900/95 border border-slate-700 rounded px-2 py-1 shadow">
                  <Crosshair size={13} className="text-slate-400" />
                  <input
                    type="text"
                    value={nodeFilter}
                    onChange={(e) => setNodeFilter(e.target.value)}
                    placeholder="Filter nodes..."
                    className="bg-transparent text-xs text-slate-200 placeholder:text-slate-500 w-24 focus:outline-none"
                  />
                  <select
                    value={selectedNodeId || ''}
                    onChange={(e) => handleFocusNode(e.target.value)}
                    className="bg-transparent text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="" className="bg-slate-900">Jump to node...</option>
                    {filteredJumpNodes.map((n) => (
                      <option key={n.id} value={n.id} className="bg-slate-900">
                        {n.data?.sensorId || n.data?.operation || n.data?.actionType || n.id}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {selectedEdge && (
              <button
                onClick={handleDeleteSelectedEdge}
                className="flex items-center gap-1.5 bg-rose-950/95 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-medium px-3 py-1.5 rounded shadow"
              >
                <Unlink size={14} />
                Cut Wire ({selectedEdge.source} → {selectedEdge.target})
              </button>
            )}

            {edges.length > 0 && (
              <button
                onClick={handleClearEdges}
                className="flex items-center gap-1.5 bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium px-3 py-1.5 rounded shadow"
              >
                <Unlink size={14} />
                Clear Wires ({edges.length})
              </button>
            )}

            <span className="text-[11px] font-medium px-2.5 py-1.5 rounded border bg-slate-900/90 border-slate-700 text-slate-300">
              S:{graphStats.sensorCount} M:{graphStats.mathCount} A:{graphStats.actionCount} | Wires:{graphStats.totalEdges}
            </span>

            <span
              className={`text-[11px] font-medium px-2.5 py-1.5 rounded border ${
                readiness.isReadyToDeploy
                  ? 'bg-emerald-950/90 border-emerald-700 text-emerald-300'
                  : 'bg-slate-900/90 border-slate-700 text-slate-400'
              }`}
            >
              {readiness.isReadyToDeploy
                ? 'Pipeline Ready to Deploy'
                : `Nodes: ${nodes.length} | Unconnected: ${readiness.orphanCount}`}
            </span>
          </div>

          <ReactFlowProvider>
            <ReactFlow
              nodes={nodes}
              edges={renderedEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onInit={setReactFlowInstance}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
              }}
              onEdgeClick={(_, edge) => {
                setSelectedEdgeId(edge.id);
                setSelectedNodeId(null);
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
              deleteKeyCode={['Backspace', 'Delete']}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
            >
              <Background color="#334155" gap={18} />
              <Controls />
              <MiniMap nodeColor="#0f766e" maskColor="rgba(15, 23, 42, 0.7)" />
            </ReactFlow>
          </ReactFlowProvider>
        </div>

        <PropertiesPanel
          selectedNode={selectedNode}
          updateNodeData={updateNodeData}
          onDeleteNode={handleDeleteNode}
          onDuplicateNode={handleDuplicateNode}
        />
      </div>

      <RulePreviewDrawer
        isOpen={showPreviewDrawer}
        onClose={() => setShowPreviewDrawer(false)}
        compiledPreview={compiledPreview}
        autoStream={autoStream}
        onToggleAutoStream={() => setAutoStream((prev) => !prev)}
      />

      <CanvasActivityLog
        logs={eventLogs}
        onClearLogs={() => setEventLogs([])}
      />
    </div>
  );
}