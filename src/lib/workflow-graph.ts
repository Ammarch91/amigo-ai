import { validateWebhookUrl } from "./webhook-validation";
import {
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_NODE_LABELS,
  WORKFLOW_NODE_TYPES,
  WORKFLOW_SOURCE_OPTIONS,
  WORKFLOW_TRIGGER_EVENTS,
  type WorkflowActionType,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowNodeType,
} from "./workflow-types";

export const MAX_WORKFLOW_NODES = 40;
export const MAX_WORKFLOW_EDGES = 80;

const CONDITION_OPERATORS = [
  { value: "equals", label: "equals" },
  { value: "not_equals", label: "does not equal" },
  { value: "contains", label: "contains" },
  { value: "exists", label: "is present" },
  { value: "not_exists", label: "is empty" },
] as const;

export type ConditionOperator = (typeof CONDITION_OPERATORS)[number]["value"];

export { CONDITION_OPERATORS };

const nodeTypeSet = new Set<string>(WORKFLOW_NODE_TYPES);
const triggerValues = new Set<string>(WORKFLOW_TRIGGER_EVENTS.map((option) => option.value));
const sourceValues = new Set<string>(WORKFLOW_SOURCE_OPTIONS.map((option) => option.value));
const operatorValues = new Set<string>(CONDITION_OPERATORS.map((option) => option.value));
const actionTypeValues = new Set<string>(WORKFLOW_ACTION_TYPES.map((option) => option.value));

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function numberValue(value: unknown, fallback: number, min: number, max: number) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function isWorkflowNodeType(value: string): value is WorkflowNodeType {
  return nodeTypeSet.has(value);
}

export function isWorkflowTriggerEvent(value: string) {
  return triggerValues.has(value);
}

export function isWorkflowActionType(value: string) {
  return actionTypeValues.has(value);
}

export function isWorkflowSource(value: string) {
  return sourceValues.has(value);
}

export function workflowTriggerLabel(event: string) {
  return WORKFLOW_TRIGGER_EVENTS.find((option) => option.value === event)?.label ?? event;
}

export function workflowActionLabel(actionType: string) {
  return WORKFLOW_ACTION_TYPES.find((option) => option.value === actionType)?.label ?? actionType;
}

function normalizeConfig(type: WorkflowNodeType, raw: unknown): Record<string, unknown> {
  const input = isRecord(raw) ? raw : {};
  if (type === "trigger") {
    const event = typeof input.event === "string" && triggerValues.has(input.event)
      ? input.event
      : "lead.created";
    const source = typeof input.source === "string" && sourceValues.has(input.source)
      ? input.source
      : "";
    return { event, source };
  }
  if (type === "llm") {
    return {
      prompt: text(input.prompt, 4000),
      system: text(input.system, 1500),
      temperature: Number(numberValue(input.temperature, 0.4, 0, 1).toFixed(2)),
      maxTokens: Math.round(numberValue(input.maxTokens, 500, 50, 2000)),
    };
  }
  if (type === "condition") {
    const operator =
      typeof input.operator === "string" && operatorValues.has(input.operator)
        ? input.operator
        : "equals";
    return {
      field: text(input.field, 120),
      operator,
      value: text(input.value, 300),
    };
  }
  if (type === "webhook") {
    return { url: text(input.url, 500) };
  }
  return {
    to: text(input.to, 200).toLowerCase(),
    subject: text(input.subject, 160),
  };
}

export function defaultNodeLabel(type: WorkflowNodeType) {
  return WORKFLOW_NODE_LABELS[type];
}

export function createWorkflowNode(type: WorkflowNodeType, id: string, x: number, y: number): WorkflowNode {
  const base: WorkflowNode = {
    id,
    type,
    label: defaultNodeLabel(type),
    x,
    y,
    config: normalizeConfig(type, {}),
  };
  if (type === "trigger") base.config = { event: "lead.created", source: "" };
  if (type === "llm") {
    base.config = {
      prompt: "Summarise this lead and suggest the best next step:\nName: {{lead.name}}\nEmail: {{lead.email}}\nMessage: {{lead.message}}",
      system: "You are a helpful assistant that triages inbound leads.",
      temperature: 0.4,
      maxTokens: 400,
    };
  }
  if (type === "condition") {
    base.config = { field: "source", operator: "equals", value: "chat" };
  }
  if (type === "webhook") base.config = { url: "https://" };
  if (type === "email") base.config = { to: "", subject: "" };
  return base;
}

export function createStarterGraph(): WorkflowGraph {
  const trigger = createWorkflowNode("trigger", "trigger-1", 60, 180);
  const action = createWorkflowNode("webhook", "action-1", 460, 180);
  return {
    version: 1,
    nodes: [trigger, action],
    edges: [{ id: "edge-1", from: "trigger-1", to: "action-1", sourceHandle: "out" }],
  };
}

function hasCycle(nodes: WorkflowNode[], edges: WorkflowEdge[]) {
  const outgoing = new Map<string, string[]>();
  for (const node of nodes) outgoing.set(node.id, []);
  for (const edge of edges) outgoing.get(edge.from)?.push(edge.to);
  const state = new Map<string, 0 | 1 | 2>();
  function visit(id: string): boolean {
    const current = state.get(id) ?? 0;
    if (current === 1) return true;
    if (current === 2) return false;
    state.set(id, 1);
    for (const next of outgoing.get(id) ?? []) {
      if (visit(next)) return true;
    }
    state.set(id, 2);
    return false;
  }
  for (const node of nodes) {
    if (visit(node.id)) return true;
  }
  return false;
}

export type WorkflowGraphResult =
  | { ok: true; graph: WorkflowGraph }
  | { ok: false; error: string };

export function normalizeWorkflowGraph(raw: unknown): WorkflowGraphResult {
  if (!isRecord(raw)) return { ok: false, error: "Workflow graph is invalid." };
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : null;
  const rawEdges = Array.isArray(raw.edges) ? raw.edges : [];
  if (!rawNodes) return { ok: false, error: "Workflow graph needs a list of nodes." };
  if (rawNodes.length === 0) return { ok: false, error: "Add at least one node to the workflow." };
  if (rawNodes.length > MAX_WORKFLOW_NODES) {
    return { ok: false, error: `Workflows can have at most ${MAX_WORKFLOW_NODES} nodes.` };
  }
  if (rawEdges.length > MAX_WORKFLOW_EDGES) {
    return { ok: false, error: `Workflows can have at most ${MAX_WORKFLOW_EDGES} connections.` };
  }

  const nodes: WorkflowNode[] = [];
  const nodeMap = new Map<string, WorkflowNode>();
  for (const item of rawNodes) {
    if (!isRecord(item)) return { ok: false, error: "A workflow node is invalid." };
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,48}$/.test(id)) {
      return { ok: false, error: "Workflow node ids may only contain letters, numbers, - and _." };
    }
    if (nodeMap.has(id)) return { ok: false, error: "Workflow contains duplicate node ids." };
    const type = typeof item.type === "string" ? item.type : "";
    if (!isWorkflowNodeType(type)) {
      return { ok: false, error: `Unsupported workflow node type: ${type || "unknown"}.` };
    }
    const label = text(item.label, 60) || defaultNodeLabel(type);
    const node: WorkflowNode = {
      id,
      type,
      label,
      x: Math.round(numberValue(item.x, 0, -5000, 5000)),
      y: Math.round(numberValue(item.y, 0, -5000, 5000)),
      config: normalizeConfig(type, item.config),
    };
    nodes.push(node);
    nodeMap.set(id, node);
  }

  const edges: WorkflowEdge[] = [];
  const edgeKeys = new Set<string>();
  for (const item of rawEdges) {
    if (!isRecord(item)) return { ok: false, error: "A workflow connection is invalid." };
    const from = typeof item.from === "string" ? item.from.trim() : "";
    const to = typeof item.to === "string" ? item.to.trim() : "";
    const source = nodeMap.get(from);
    const target = nodeMap.get(to);
    if (!source || !target) {
      return { ok: false, error: "A workflow connection points at a missing node." };
    }
    if (from === to) return { ok: false, error: "A node cannot connect to itself." };
    const rawHandle = typeof item.sourceHandle === "string" ? item.sourceHandle : "";
    const sourceHandle =
      source.type === "condition"
        ? rawHandle === "false"
          ? "false"
          : "true"
        : "out";
    const key = `${from}|${sourceHandle}|${to}`;
    if (edgeKeys.has(key)) continue;
    edgeKeys.add(key);
    const id =
      typeof item.id === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(item.id)
        ? item.id
        : `edge-${edges.length + 1}`;
    edges.push({ id, from, to, sourceHandle });
  }

  if (hasCycle(nodes, edges)) {
    return { ok: false, error: "Workflow connections cannot form a loop." };
  }

  return { ok: true, graph: { version: 1, nodes, edges } };
}

export function validateGraphForPublish(graph: WorkflowGraph): { ok: true } | { ok: false; error: string } {
  const triggers = graph.nodes.filter((node) => node.type === "trigger");
  const actions = graph.nodes.filter((node) => node.type === "webhook" || node.type === "email");
  if (triggers.length === 0) {
    return { ok: false, error: "Add a trigger node before publishing." };
  }
  if (actions.length === 0) {
    return { ok: false, error: "Add at least one action node before publishing." };
  }

  for (const node of graph.nodes) {
    if (node.type === "llm" && !text(node.config.prompt, 4000)) {
      return { ok: false, error: `Add a prompt for "${node.label}".` };
    }
    if (node.type === "condition" && !text(node.config.field, 120)) {
      return { ok: false, error: `Choose a field to check for "${node.label}".` };
    }
    if (node.type === "webhook") {
      const url = text(node.config.url, 500);
      const result = validateWebhookUrl(url);
      if (!result.ok) return { ok: false, error: `"${node.label}": ${result.error}` };
    }
    if (node.type === "email") {
      const to = text(node.config.to, 200);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return { ok: false, error: `"${node.label}": enter the email address that should receive the alert.` };
      }
    }
  }

  const outgoing = new Map<string, string[]>();
  for (const node of graph.nodes) outgoing.set(node.id, []);
  for (const edge of graph.edges) outgoing.get(edge.from)?.push(edge.to);
  const reachable = new Set<string>();
  const queue = triggers.map((node) => node.id);
  for (const id of queue) reachable.add(id);
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const next of outgoing.get(id) ?? []) {
      if (!reachable.has(next)) {
        reachable.add(next);
        queue.push(next);
      }
    }
  }
  const orphan = graph.nodes.find((node) => !reachable.has(node.id));
  if (orphan) {
    return {
      ok: false,
      error: `Connect "${orphan.label}" to a trigger before publishing.`,
    };
  }

  return { ok: true };
}

export function legacyWorkflowGraph(row: {
  triggerEvent: string;
  conditions?: { source?: string } | null;
  actionType: string;
  actionConfig?: Record<string, unknown> | null;
}): WorkflowGraph {
  const trigger = createWorkflowNode("trigger", "trigger-1", 60, 180);
  trigger.label = workflowTriggerLabel(row.triggerEvent);
  trigger.config = {
    event: isWorkflowTriggerEvent(row.triggerEvent) ? row.triggerEvent : "lead.created",
    source: isWorkflowSource(row.conditions?.source ?? "") ? (row.conditions?.source ?? "") : "",
  };
  const actionType: WorkflowNodeType =
    row.actionType === "email_notification"
      ? "email"
      : row.actionType === "webhook"
        ? "webhook"
        : "webhook";
  const action = createWorkflowNode(actionType, "action-1", 460, 180);
  action.label = workflowActionLabel(row.actionType);
  action.config = normalizeConfig(actionType, row.actionConfig ?? {});
  return {
    version: 1,
    nodes: [trigger, action],
    edges: [{ id: "edge-1", from: "trigger-1", to: "action-1", sourceHandle: "out" }],
  };
}

export function workflowGraphUsesLlm(graph: WorkflowGraph) {
  return graph.nodes.some((node) => node.type === "llm");
}

export function workflowGraphTriggers(graph: WorkflowGraph) {
  return graph.nodes
    .filter((node) => node.type === "trigger")
    .map((node) => ({
      nodeId: node.id,
      event: typeof node.config.event === "string" ? node.config.event : "lead.created",
      source: typeof node.config.source === "string" ? node.config.source : "",
    }));
}

export function primaryTriggerConfig(graph: WorkflowGraph) {
  const trigger = graph.nodes.find((node) => node.type === "trigger");
  if (!trigger) return null;
  return {
    event: typeof trigger.config.event === "string" ? trigger.config.event : "lead.created",
    source: typeof trigger.config.source === "string" ? trigger.config.source : "",
  };
}

export function primaryActionConfig(graph: WorkflowGraph) {
  const node = graph.nodes.find((item) => item.type === "webhook" || item.type === "email");
  if (!node) return null;
  if (node.type === "webhook") {
    return {
      actionType: "webhook" as WorkflowActionType,
      actionConfig: { url: text(node.config.url, 500) },
    };
  }
  return {
    actionType: "email_notification" as WorkflowActionType,
    actionConfig: {
      to: text(node.config.to, 200),
      subject: text(node.config.subject, 160),
    },
  };
}

export function summarizeActionConfig(actionType: string, config: Record<string, unknown>) {
  if (actionType === "webhook") return typeof config.url === "string" ? config.url : "";
  return [
    typeof config.to === "string" ? config.to : "",
    typeof config.subject === "string" ? config.subject : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function graphSummary(graph: WorkflowGraph) {
  const actions = graph.nodes.filter((node) => node.type === "webhook" || node.type === "email");
  return actions
    .map((node) => {
      const type = node.type === "webhook" ? "webhook" : "email_notification";
      const summary = summarizeActionConfig(type, node.config);
      return summary ? `${node.label}: ${summary}` : node.label;
    })
    .join(" · ");
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stableValue(value[key])]),
    );
  }
  return value;
}

export function workflowGraphsEqual(a: WorkflowGraph | null | undefined, b: WorkflowGraph | null | undefined) {
  if (!a || !b) return false;
  return JSON.stringify(stableValue(a)) === JSON.stringify(stableValue(b));
}

export function resolveTemplatePath(context: Record<string, unknown>, path: string): unknown {
  const parts = path
    .split(".")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;
  let current: unknown = context;
  for (const part of parts) {
    if (Array.isArray(current)) {
      const index = Number(part);
      if (!Number.isInteger(index)) return undefined;
      current = current[index];
      continue;
    }
    if (!isRecord(current)) return undefined;
    current = current[part];
  }
  return current;
}

export function stringifyTemplateValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function renderTemplate(template: string, context: Record<string, unknown>) {
  return template.replace(/\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g, (_, path: string) =>
    stringifyTemplateValue(resolveTemplatePath(context, path)),
  );
}

export function evaluateCondition(
  config: { field?: unknown; operator?: unknown; value?: unknown },
  context: Record<string, unknown>,
) {
  const field = typeof config.field === "string" ? config.field.trim() : "";
  const operator =
    typeof config.operator === "string" && operatorValues.has(config.operator)
      ? (config.operator as ConditionOperator)
      : "equals";
  const expected = typeof config.value === "string" ? config.value : "";
  if (!field) return false;
  const actual = resolveTemplatePath(context, field);
  const actualText = stringifyTemplateValue(actual).trim();
  const exists = actual !== undefined && actual !== null && actualText !== "";
  if (operator === "exists") return exists;
  if (operator === "not_exists") return !exists;
  if (operator === "contains") {
    return actualText.toLowerCase().includes(expected.toLowerCase());
  }
  const matches = actualText.toLowerCase() === expected.trim().toLowerCase();
  return operator === "not_equals" ? !matches : matches;
}

export function nodeConfigSummary(node: WorkflowNode) {
  if (node.type === "trigger") {
    const event = typeof node.config.event === "string" ? node.config.event : "";
    const source = typeof node.config.source === "string" ? node.config.source : "";
    return `${workflowTriggerLabel(event)}${source ? ` · ${source}` : ""}`;
  }
  if (node.type === "llm") {
    const prompt = typeof node.config.prompt === "string" ? node.config.prompt : "";
    return prompt.replace(/\s+/g, " ").slice(0, 64) || "No prompt yet";
  }
  if (node.type === "condition") {
    return `${String(node.config.field ?? "")} ${String(node.config.operator ?? "")} ${String(
      node.config.value ?? "",
    )}`.trim();
  }
  if (node.type === "webhook") {
    return typeof node.config.url === "string" ? node.config.url : "";
  }
  return [String(node.config.to ?? ""), String(node.config.subject ?? "")].filter(Boolean).join(" · ");
}
