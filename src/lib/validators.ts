import { journeySchema, type Journey } from "./journeySchema";

const MAX_NODES = 100;
const MAX_EDGES = 200;

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};

export function validateJourney(journey: Journey): ValidationResult {
  const errors: string[] = [];

  try {
    const parsed = journeySchema.safeParse(journey);
    if (!parsed.success) {
      parsed.error.errors.forEach((err) => {
        errors.push(err.message);
      });
    }
  } catch (err) {
    errors.push("Schema validation error");
  }

  const entryCount = journey.nodes.filter((n) => n.type === "entry").length;
  if (entryCount !== 1) {
    errors.push("Journey must have exactly one entry node.");
  }

  const exitCount = journey.nodes.filter((n) => n.type === "exit").length;
  if (exitCount < 1) {
    errors.push("Journey must include at least one exit node.");
  }

  if (journey.nodes.length > MAX_NODES) {
    errors.push(`Node limit exceeded (${journey.nodes.length}/${MAX_NODES}).`);
  }
  if (journey.edges.length > MAX_EDGES) {
    errors.push(`Edge limit exceeded (${journey.edges.length}/${MAX_EDGES}).`);
  }

  const nodeIds = new Set(journey.nodes.map((n) => n.id));
  const duplicateNodeIds = findDuplicates(journey.nodes.map((n) => n.id));
  if (duplicateNodeIds.length) {
    errors.push(`Duplicate node ids: ${duplicateNodeIds.join(", ")}`);
  }

  const duplicateEdgeIds = findDuplicates(journey.edges.map((e) => e.id));
  if (duplicateEdgeIds.length) {
    errors.push(`Duplicate edge ids: ${duplicateEdgeIds.join(", ")}`);
  }

  for (const edge of journey.edges) {
    if (!nodeIds.has(edge.source)) {
      errors.push(`Edge ${edge.id} references missing source node ${edge.source}.`);
    }
    if (!nodeIds.has(edge.target)) {
      errors.push(`Edge ${edge.id} references missing target node ${edge.target}.`);
    }
    if (edge.source === edge.target) {
      errors.push(`Edge ${edge.id} cannot connect a node to itself.`);
    }
  }

  if (hasCycle(journey)) {
    errors.push("Graph contains a cycle; journeys must be a DAG.");
  }

  return { valid: errors.length === 0, errors };
}

function hasCycle(journey: Journey): boolean {
  const adjacency = new Map<string, string[]>();
  journey.nodes.forEach((n) => adjacency.set(n.id, []));
  journey.edges.forEach((e) => {
    adjacency.get(e.source)?.push(e.target);
  });

  const visited = new Set<string>();
  const stack = new Set<string>();

  const dfs = (nodeId: string): boolean => {
    if (stack.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;
    visited.add(nodeId);
    stack.add(nodeId);
    const neighbors = adjacency.get(nodeId) ?? [];
    for (const next of neighbors) {
      if (dfs(next)) return true;
    }
    stack.delete(nodeId);
    return false;
  };

  return Array.from(adjacency.keys()).some((nodeId) => dfs(nodeId));
}

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  values.forEach((v) => {
    if (seen.has(v)) {
      dupes.add(v);
    } else {
      seen.add(v);
    }
  });
  return Array.from(dupes);
}
