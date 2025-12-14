import { nanoid } from "nanoid";
import { addEdge, applyEdgeChanges, applyNodeChanges } from "reactflow";
import { create } from "zustand";
import { journeySchema, type Journey, type JourneyEdge, type JourneyNode } from "../lib/journeySchema";
import { validateJourney } from "../lib/validators";
import type { Connection, Edge, Node } from "reactflow";

type Store = {
  journey: Journey;
  nodes: Node<JourneyNode["data"]>[];
  edges: Edge[];
  selectedNodeId?: string;
  selectedEdgeId?: string;
  validationErrors: string[];
  setSelectedNode: (id?: string) => void;
  setSelectedEdge: (id?: string) => void;
  onNodesChange: (changes: Parameters<typeof applyNodeChanges>[1]) => void;
  onEdgesChange: (changes: Parameters<typeof applyEdgeChanges>[1]) => void;
  onConnect: (connection: Connection) => void;
  addNode: (type: JourneyNode["type"], position: { x: number; y: number }) => void;
  updateNodeData: (id: string, data: JourneyNode["data"], label?: string) => void;
  removeNode: (id: string) => void;
  removeEdge: (id: string) => void;
  importJourney: (json: string) => void;
  exportJourney: () => string;
};

const initialJourney: Journey = {
  id: "journey-1",
  name: "Sample Journey",
  version: 1,
  status: "draft",
  nodes: [
    {
      id: "entry-1",
      type: "entry",
      label: "Entry (Segment)",
      position: { x: 0, y: 0 },
      data: { segmentId: "segment-1" },
    },
    {
      id: "wait-1",
      type: "wait",
      label: "Wait",
      position: { x: 0, y: 150 },
      data: { durationMs: 3600000 },
    },
    {
      id: "action-1",
      type: "action",
      label: "Email",
      position: { x: 0, y: 300 },
      data: {
        channel: "email",
        config: { to: "{{customer.email}}", subject: "Welcome", template: "Hello {{name}}", variables: { name: "there" } },
      },
    },
    {
      id: "exit-1",
      type: "exit",
      label: "Exit",
      position: { x: 0, y: 450 },
      data: { reason: "Complete" },
    },
  ],
  edges: [
    { id: "e1", source: "entry-1", target: "wait-1" },
    { id: "e2", source: "wait-1", target: "action-1" },
    { id: "e3", source: "action-1", target: "exit-1" },
  ],
};

function toFlowNodes(nodes: JourneyNode[]): Node<JourneyNode["data"]>[] {
  return nodes.map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position,
    data: { ...n.data, label: n.label, nodeType: n.type },
    dragHandle: ".node-drag-handle",
    selectable: true,
  }));
}

function toFlowEdges(edges: JourneyEdge[]): Edge[] {
  return edges.map((e) => ({ ...e }));
}

export const useJourneyStore = create<Store>((set, get) => ({
  journey: initialJourney,
  nodes: toFlowNodes(initialJourney.nodes),
  edges: toFlowEdges(initialJourney.edges),
  selectedNodeId: undefined,
  selectedEdgeId: undefined,
  validationErrors: validateJourney(initialJourney).errors,

  setSelectedNode: (id) => set({ selectedNodeId: id, selectedEdgeId: undefined }),
  setSelectedEdge: (id) => set({ selectedEdgeId: id, selectedNodeId: undefined }),

  onNodesChange: (changes) =>
    set((state) => {
      const updated = applyNodeChanges(changes, state.nodes);
      const mergedJourney = { ...state.journey, nodes: updated.map(toJourneyNode) };
      return {
        nodes: updated,
        journey: mergedJourney,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  onEdgesChange: (changes) =>
    set((state) => {
      const updated = applyEdgeChanges(changes, state.edges);
      const mergedJourney = { ...state.journey, edges: updated.map(toJourneyEdge) };
      return {
        edges: updated,
        journey: mergedJourney,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  onConnect: (connection) =>
    set((state) => {
      const connectionWithId = { ...connection, id: connection.id ?? `e-${nanoid(6)}` };
      const nextEdges = addEdge(connectionWithId, state.edges);
      const mergedJourney = {
        ...state.journey,
        edges: nextEdges.map(toJourneyEdge),
      };
      return {
        edges: nextEdges,
        journey: mergedJourney,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  addNode: (type, position) =>
    set((state) => {
      const id = `${type}-${nanoid(6)}`;
      const label = type.charAt(0).toUpperCase() + type.slice(1);
      const data = defaultDataFor(type);
      const newJourneyNode: JourneyNode = { id, type, label, position, data };
      const nextNodes = [...state.nodes, toFlowNodes([newJourneyNode])[0]];
      const mergedJourney = { ...state.journey, nodes: nextNodes.map(toJourneyNode) };
      return {
        nodes: nextNodes,
        journey: mergedJourney,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  updateNodeData: (id, data, label) =>
    set((state) => {
      const nextNodes = state.nodes.map((node) =>
        node.id === id
          ? {
              ...node,
              data: { ...data, label: label ?? (data as any).label, nodeType: node.data?.nodeType },
              ...(label ? { label } : {}),
            }
          : node
      );
      const mergedJourney = { ...state.journey, nodes: nextNodes.map(toJourneyNode) };
      return {
        nodes: nextNodes,
        journey: mergedJourney,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  removeNode: (id) =>
    set((state) => {
      const nextNodes = state.nodes.filter((n) => n.id !== id);
      const nextEdges = state.edges.filter((e) => e.source !== id && e.target !== id);
      const mergedJourney = { ...state.journey, nodes: nextNodes.map(toJourneyNode), edges: nextEdges.map(toJourneyEdge) };
      return {
        nodes: nextNodes,
        edges: nextEdges,
        journey: mergedJourney,
        selectedNodeId: state.selectedNodeId === id ? undefined : state.selectedNodeId,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  removeEdge: (id) =>
    set((state) => {
      const nextEdges = state.edges.filter((e) => e.id !== id);
      const mergedJourney = { ...state.journey, edges: nextEdges.map(toJourneyEdge) };
      return {
        edges: nextEdges,
        journey: mergedJourney,
        selectedEdgeId: state.selectedEdgeId === id ? undefined : state.selectedEdgeId,
        validationErrors: validateJourney(mergedJourney).errors,
      };
    }),

  importJourney: (json) => {
    try {
      const parsed = JSON.parse(json);
      const result = journeySchema.safeParse(parsed);
      if (!result.success) {
        set({ validationErrors: result.error.errors.map((e) => e.message) });
        return;
      }
      const errors = validateJourney(result.data).errors;
      set({
        journey: result.data,
        nodes: toFlowNodes(result.data.nodes),
        edges: toFlowEdges(result.data.edges),
        selectedNodeId: undefined,
        selectedEdgeId: undefined,
        validationErrors: errors,
      });
    } catch (e) {
      set({ validationErrors: ["Invalid JSON payload"] });
    }
  },

  exportJourney: () => {
    const { journey } = get();
    return JSON.stringify(journey, null, 2);
  },
}));

function toJourneyNode(node: Node<JourneyNode["data"]>): JourneyNode {
  return {
    id: node.id,
    type: node.type as JourneyNode["type"],
    label: (node as any).label ?? node.data?.label ?? node.type ?? "",
    position: node.position,
    data: node.data as JourneyNode["data"],
  };
}

function toJourneyEdge(edge: Edge): JourneyEdge {
  return { id: edge.id, source: edge.source, target: edge.target, label: edge.label };
}

function defaultDataFor(type: JourneyNode["type"]): JourneyNode["data"] {
  switch (type) {
    case "entry":
      return { segmentId: "segment-id" };
    case "condition":
      return { expression: "customer.country === 'US'" };
    case "wait":
      return { durationMs: 3600000 };
    case "action":
      return { channel: "email", config: { to: "{{customer.email}}", subject: "Hi", template: "Hello" } };
    case "exit":
      return { reason: "Complete" };
    default:
      return { reason: "Complete" };
  }
}

