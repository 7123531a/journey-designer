import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import ReactFlow, { Background, Controls, Handle, MiniMap, Panel, Position, ReactFlowProvider } from "reactflow";
import type { NodeProps, OnConnect, OnEdgesChange, OnNodesChange } from "reactflow";
import "reactflow/dist/style.css";
import "./App.css";
import { useJourneyStore } from "./hooks/useJourneyStore";
import type { JourneyNode } from "./lib/journeySchema";

const nodeColors: Record<string, string> = {
  entry: "#2563eb",
  condition: "#f59e0b",
  wait: "#10b981",
  action: "#8b5cf6",
  exit: "#6b7280",
};

function NodeCard(props: NodeProps) {
  const { data, id } = props;
  const { removeNode } = useJourneyStore();
  const title = (data as any)?.label ?? (data as any)?.nodeType ?? "Node";
  const type = (data as any)?.nodeType ?? "node";
  
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    removeNode(id);
  };

  return (
    <div className="node-card-wrapper">
      {type !== "entry" && <Handle className="handle handle--target" type="target" position={Position.Top} />}
      <div className="node-card" style={{ borderColor: nodeColors[type] ?? "#94a3b8" }}>
        <div className="node-drag-handle node-card__title">{title}</div>
        <div className="node-card__meta">{type}</div>
        <button className="node-card__delete" onClick={handleDelete} title="Delete node">
          ×
        </button>
      </div>
      {type !== "exit" && <Handle className="handle handle--source" type="source" position={Position.Bottom} />}
    </div>
  );
}

const nodeTypes = {
  entry: NodeCard,
  condition: NodeCard,
  wait: NodeCard,
  action: NodeCard,
  exit: NodeCard,
};

function Canvas({ onShowImport, onShowExport }: { onShowImport: () => void; onShowExport: () => void }) {
  const { nodes, edges, onNodesChange, onEdgesChange, onConnect, addNode, setSelectedNode, setSelectedEdge, validationErrors, selectedNodeId, selectedEdgeId, removeNode, removeEdge } =
    useJourneyStore();

  const handleConnect: OnConnect = useCallback(
    (connection) => {
      onConnect(connection);
    },
    [onConnect]
  );

  const handleNodesChange: OnNodesChange = useCallback(
    (changes) => {
      onNodesChange(changes as any);
    },
    [onNodesChange]
  );

  const handleEdgesChange: OnEdgesChange = useCallback(
    (changes) => {
      onEdgesChange(changes as any);
    },
    [onEdgesChange]
  );

  // Keyboard shortcut for delete
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        if (selectedNodeId) {
          removeNode(selectedNodeId);
        } else if (selectedEdgeId) {
          removeEdge(selectedEdgeId);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedNodeId, selectedEdgeId, removeNode, removeEdge]);

  return (
    <div className="canvas-shell">
      <div className="toolbar">
        <span className="toolbar__label">Add node</span>
        {["entry", "condition", "wait", "action", "exit"].map((type) => (
          <button
            key={type}
            className="pill"
            onClick={() => addNode(type as any, { x: Math.random() * 400, y: Math.random() * 400 })}
            disabled={type === "entry" && nodes.some((n) => n.type === "entry")}
            title={type === "entry" ? "Only one entry allowed" : "Add node"}
          >
            {type}
          </button>
        ))}
        <div className="toolbar__spacer" />
        <button className="pill pill--ghost" onClick={onShowImport}>
          Import JSON
        </button>
        <button className="pill pill--primary" onClick={onShowExport}>
          Export JSON
        </button>
      </div>

      {!validationErrors.length ? null : (
        <div className="banner">
          <strong>Validation:</strong> {validationErrors.join(" • ")}
        </div>
      )}

      <div className="canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges.map((e) => ({ ...e, selected: e.id === selectedEdgeId }))}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={handleConnect}
          onNodeClick={(_, node) => setSelectedNode(node.id)}
          onEdgeClick={(_, edge) => setSelectedEdge(edge.id)}
          onPaneClick={() => {
            setSelectedNode(undefined);
            setSelectedEdge(undefined);
          }}
          edgesUpdatable={false}
          edgesFocusable={true}
          fitView
          nodeTypes={nodeTypes}
        >
          <Background gap={16} size={1} color="#e5e7eb" />
          <MiniMap />
          <Controls />
          <Panel position="top-right" className="hint">
            Drag nodes, connect edges, select a node to edit (panel coming next).
          </Panel>
        </ReactFlow>
      </div>
    </div>
  );
}

function PropertyPanel() {
  const { nodes, edges, selectedNodeId, selectedEdgeId, updateNodeData, removeNode, removeEdge } = useJourneyStore();

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedNodeId), [nodes, selectedNodeId]);
  const selectedEdge = useMemo(() => edges.find((e) => e.id === selectedEdgeId), [edges, selectedEdgeId]);

  // Show edge panel if edge is selected
  if (selectedEdge) {
    return (
      <div className="panel">
        <div className="panel__title">Edge Properties</div>
        <div className="panel__section">
          <div className="panel__meta">
            <span className="badge">Edge</span>
            <span className="panel__muted">ID: {selectedEdge.id}</span>
          </div>
          <div className="field">
            <span>Source: {selectedEdge.source}</span>
          </div>
          <div className="field">
            <span>Target: {selectedEdge.target}</span>
          </div>
          {selectedEdge.label && (
            <div className="field">
              <span>Label: {selectedEdge.label}</span>
            </div>
          )}
        </div>
        <div className="panel__footer">
          <button className="pill pill--danger" onClick={() => removeEdge(selectedEdge.id)}>
            Delete edge
          </button>
        </div>
      </div>
    );
  }

  if (!selectedNode) {
    return (
      <div className="panel panel--empty">
        <div className="panel__title">Properties</div>
        <p className="panel__muted">Select a node or edge to edit its settings.</p>
      </div>
    );
  }

  const { type, id, data } = selectedNode;
  const nodeType = (type ?? "entry") as JourneyNode["type"];
  const label = (data as any)?.label ?? nodeType;

  const update = (nextData: Record<string, any>, nextLabel?: string) => {
    updateNodeData(id, nextData, nextLabel);
  };

  const commonLabelInput = (
    <label className="field">
      <span>Label</span>
      <input value={label} onChange={(e) => update(data as any, e.target.value)} />
    </label>
  );

  const forms: Record<JourneyNode["type"], JSX.Element> = {
    entry: (
      <>
        {commonLabelInput}
        <label className="field">
          <span>Segment ID</span>
          <input
            value={(data as any).segmentId ?? ""}
            onChange={(e) => update({ ...(data as any), segmentId: e.target.value }, e.target.value || label)}
          />
        </label>
      </>
    ),
    condition: (
      <>
        {commonLabelInput}
        <label className="field">
          <span>Expression</span>
          <input
            value={(data as any).expression ?? ""}
            onChange={(e) => update({ ...(data as any), expression: e.target.value }, label)}
          />
        </label>
      </>
    ),
    wait: (
      <>
        {commonLabelInput}
        <label className="field">
          <span>Duration (ms)</span>
          <input
            type="number"
            min={1}
            value={(data as any).durationMs ?? 0}
            onChange={(e) => update({ ...(data as any), durationMs: Number(e.target.value) || 0 }, label)}
          />
        </label>
      </>
    ),
    action: (
      <>
        {commonLabelInput}
        <label className="field">
          <span>Channel</span>
          <select
            value={(data as any).channel}
            onChange={(e) => {
              const channel = e.target.value;
              const defaultConfig =
                channel === "email"
                  ? { to: "{{customer.email}}", subject: "Subject", template: "Hello" }
                  : { url: "https://example.com/webhook", method: "POST", body: "{}" };
              update({ channel, config: defaultConfig }, label);
            }}
          >
            <option value="email">Email</option>
            <option value="webhook">Webhook</option>
          </select>
        </label>

        {(data as any).channel === "email" ? (
          <>
            <label className="field">
              <span>To</span>
              <input
                value={(data as any).config?.to ?? ""}
                onChange={(e) =>
                  update({ ...(data as any), config: { ...(data as any).config, to: e.target.value } }, label)
                }
              />
            </label>
            <label className="field">
              <span>Subject</span>
              <input
                value={(data as any).config?.subject ?? ""}
                onChange={(e) =>
                  update({ ...(data as any), config: { ...(data as any).config, subject: e.target.value } }, label)
                }
              />
            </label>
            <label className="field">
              <span>Template</span>
              <textarea
                rows={4}
                value={(data as any).config?.template ?? ""}
                onChange={(e) =>
                  update({ ...(data as any), config: { ...(data as any).config, template: e.target.value } }, label)
                }
              />
            </label>
          </>
        ) : (
          <>
            <label className="field">
              <span>URL</span>
              <input
                value={(data as any).config?.url ?? ""}
                onChange={(e) =>
                  update({ ...(data as any), config: { ...(data as any).config, url: e.target.value } }, label)
                }
              />
            </label>
            <label className="field">
              <span>Method</span>
              <select
                value={(data as any).config?.method ?? "POST"}
                onChange={(e) =>
                  update({ ...(data as any), config: { ...(data as any).config, method: e.target.value } }, label)
                }
              >
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
              </select>
            </label>
            <label className="field">
              <span>Body</span>
              <textarea
                rows={4}
                value={(data as any).config?.body ?? ""}
                onChange={(e) =>
                  update({ ...(data as any), config: { ...(data as any).config, body: e.target.value } }, label)
                }
              />
            </label>
          </>
        )}
      </>
    ),
    exit: (
      <>
        {commonLabelInput}
        <label className="field">
          <span>Reason</span>
          <input
            value={(data as any).reason ?? ""}
            onChange={(e) => update({ ...(data as any), reason: e.target.value }, label)}
          />
        </label>
      </>
    ),
  };

  return (
    <div className="panel">
      <div className="panel__title">Properties</div>
      <div className="panel__section">
        <div className="panel__meta">
          <span className="badge">{type}</span>
          <span className="panel__muted">ID: {id}</span>
        </div>
        {forms[nodeType] ?? <p className="panel__muted">No fields for this node type.</p>}
      </div>
      <div className="panel__footer">
        <button className="pill pill--danger" onClick={() => removeNode(id)}>
          Delete node
        </button>
      </div>
    </div>
  );
}

function App() {
  const { importJourney, exportJourney } = useJourneyStore();
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const handleImport = () => {
    importJourney(importText);
    setImportOpen(false);
  };

  const handleExport = () => {
    navigator.clipboard?.writeText(exportJourney()).catch(() => {});
    setExportOpen(false);
  };

  return (
    <ReactFlowProvider>
      <div className="layout">
        <div className="main">
          <Canvas onShowImport={() => setImportOpen(true)} onShowExport={() => setExportOpen(true)} />
        </div>
        <PropertyPanel />
      </div>

      {importOpen && (
        <div className="modal">
          <div className="modal__content">
            <div className="modal__header">
              <div>
                <div className="modal__title">Import journey JSON</div>
                <div className="modal__muted">Paste JSON matching the schema.</div>
              </div>
              <button className="pill pill--ghost" onClick={() => setImportOpen(false)}>
                Close
              </button>
            </div>
            <textarea
              className="modal__textarea"
              placeholder='{"id":"journey-1", ...}'
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <div className="modal__footer">
              <button className="pill pill--primary" onClick={handleImport}>
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {exportOpen && (
        <div className="modal">
          <div className="modal__content">
            <div className="modal__header">
              <div>
                <div className="modal__title">Export journey JSON</div>
                <div className="modal__muted">Copied to clipboard when you click copy.</div>
              </div>
              <button className="pill pill--ghost" onClick={() => setExportOpen(false)}>
                Close
              </button>
            </div>
            <textarea className="modal__textarea" readOnly value={exportJourney()} />
            <div className="modal__footer">
              <button className="pill pill--primary" onClick={handleExport}>
                Copy to clipboard
              </button>
            </div>
          </div>
        </div>
      )}
    </ReactFlowProvider>
  );
}

export default App;
