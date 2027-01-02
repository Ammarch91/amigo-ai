import { test, expect } from "bun:test";
import {
  createStarterGraph,
  createWorkflowNode,
  evaluateCondition,
  legacyWorkflowGraph,
  normalizeWorkflowGraph,
  renderTemplate,
  resolveTemplatePath,
  validateGraphForPublish,
  workflowGraphTriggers,
  workflowGraphsEqual,
} from "../src/lib/workflow-graph.ts";

function workflowGraph() {
  const trigger = createWorkflowNode("trigger", "trigger-1", 40, 120);
  trigger.config = { event: "lead.created", source: "chat" };
  const llm = createWorkflowNode("llm", "llm-1", 320, 120);
  llm.config = { ...llm.config, prompt: "Qualify {{lead.name}}", system: "Be brief", temperature: 0.2, maxTokens: 300 };
  const condition = createWorkflowNode("condition", "condition-1", 600, 120);
  condition.config = { field: "lead.email", operator: "contains", value: "@example.com" };
  const webhook = createWorkflowNode("webhook", "webhook-1", 880, 60);
  webhook.config = { url: "https://example.com/hook" };
  const email = createWorkflowNode("email", "email-1", 880, 260);
  email.config = { to: "owner@example.com", subject: "New lead" };
  return {
    version: 1,
    nodes: [trigger, llm, condition, webhook, email],
    edges: [
      { id: "edge-1", from: "trigger-1", to: "llm-1", sourceHandle: "out" },
      { id: "edge-2", from: "llm-1", to: "condition-1", sourceHandle: "out" },
      { id: "edge-3", from: "condition-1", to: "webhook-1", sourceHandle: "true" },
      { id: "edge-4", from: "condition-1", to: "email-1", sourceHandle: "false" },
    ],
  };
}

test("normalizeWorkflowGraph accepts a valid branching workflow", () => {
  const result = normalizeWorkflowGraph(workflowGraph());
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.graph.nodes).toHaveLength(5);
  expect(result.graph.edges).toHaveLength(4);
  expect(result.graph.nodes.find((node) => node.id === "condition-1")?.config.operator).toBe(
    "contains",
  );
  expect(validateGraphForPublish(result.graph)).toEqual({ ok: true });
});

test("normalizeWorkflowGraph rejects cycles, self connections and missing nodes", () => {
  const graph = workflowGraph();
  const cyclic = normalizeWorkflowGraph({
    ...graph,
    edges: [
      ...graph.edges,
      { id: "edge-5", from: "webhook-1", to: "trigger-1", sourceHandle: "out" },
    ],
  });
  expect(cyclic.ok).toBe(false);

  const self = normalizeWorkflowGraph({
    ...graph,
    edges: [{ id: "edge-1", from: "llm-1", to: "llm-1", sourceHandle: "out" }],
  });
  expect(self.ok).toBe(false);

  const missing = normalizeWorkflowGraph({
    ...graph,
    edges: [{ id: "edge-1", from: "trigger-1", to: "missing", sourceHandle: "out" }],
  });
  expect(missing.ok).toBe(false);
});

test("normalizeWorkflowGraph normalizes handles and removes duplicate edges", () => {
  const graph = workflowGraph();
  const result = normalizeWorkflowGraph({
    ...graph,
    edges: [
      { id: "edge-1", from: "trigger-1", to: "llm-1", sourceHandle: "anything" },
      { id: "edge-2", from: "trigger-1", to: "llm-1", sourceHandle: "out" },
      { id: "edge-3", from: "condition-1", to: "webhook-1", sourceHandle: "bogus" },
    ],
  });
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.graph.edges).toHaveLength(2);
  expect(result.graph.edges.find((edge) => edge.from === "condition-1")?.sourceHandle).toBe("true");
});

test("validateGraphForPublish requires triggers, actions and valid action configs", () => {
  const triggerOnly = normalizeWorkflowGraph({
    version: 1,
    nodes: [createWorkflowNode("trigger", "trigger-1", 0, 0)],
    edges: [],
  });
  expect(triggerOnly.ok).toBe(true);
  if (triggerOnly.ok) {
    const check = validateGraphForPublish(triggerOnly.graph);
    expect(check.ok).toBe(false);
  }

  const starter = createStarterGraph();
  const normalizedStarter = normalizeWorkflowGraph(starter);
  expect(normalizedStarter.ok).toBe(true);
  if (normalizedStarter.ok) {
    expect(validateGraphForPublish(normalizedStarter.graph).ok).toBe(false);
  }

  const graph = workflowGraph();
  graph.nodes[3].config = { url: "http://10.0.0.5/internal" };
  const invalid = validateGraphForPublish(graph);
  expect(invalid.ok).toBe(false);
  if (!invalid.ok) expect(invalid.error.toLowerCase()).toContain("host");

  const graph2 = workflowGraph();
  graph2.nodes.push(createWorkflowNode("llm", "llm-orphan", 0, 0));
  const orphan = validateGraphForPublish(graph2);
  expect(orphan.ok).toBe(false);
  if (!orphan.ok) expect(orphan.error).toContain("Connect");
});

test("legacyWorkflowGraph converts linear workflows", () => {
  const graph = legacyWorkflowGraph({
    triggerEvent: "booking.created",
    conditions: { source: "booking" },
    actionType: "email_notification",
    actionConfig: { to: "owner@example.com", subject: "Booking" },
  });
  expect(graph.nodes).toHaveLength(2);
  expect(graph.edges).toHaveLength(1);
  expect(workflowGraphTriggers(graph)).toEqual([
    { nodeId: "trigger-1", event: "booking.created", source: "booking" },
  ]);
  expect(graph.nodes[1]?.type).toBe("email");
  expect(workflowGraphsEqual(graph, workflowGraph())).toBe(false);
});

test("template rendering resolves payload and node outputs", () => {
  const context = {
    lead: { name: "Asha", email: "asha@example.com" },
    source: "chat",
    nodes: { "llm-1": { output: "Hot lead" } },
  };
  expect(resolveTemplatePath(context, "lead.name")).toBe("Asha");
  expect(renderTemplate("Hi {{ lead.name }} ({{source}}) → {{nodes.llm-1.output}}", context)).toBe(
    "Hi Asha (chat) → Hot lead",
  );
  expect(renderTemplate("Missing: {{lead.phone}}", context)).toBe("Missing: ");
});

test("evaluateCondition supports equals, not_equals, contains and existence", () => {
  const context = {
    lead: { email: "asha@example.com", phone: "" },
    nodes: { "llm-1": { output: "Interested in pricing" } },
  };
  expect(evaluateCondition({ field: "lead.email", operator: "equals", value: "ASHA@example.com" }, context)).toBe(true);
  expect(evaluateCondition({ field: "lead.email", operator: "not_equals", value: "x@y.com" }, context)).toBe(true);
  expect(evaluateCondition({ field: "lead.email", operator: "contains", value: "@example" }, context)).toBe(true);
  expect(evaluateCondition({ field: "nodes.llm-1.output", operator: "contains", value: "pricing" }, context)).toBe(true);
  expect(evaluateCondition({ field: "lead.phone", operator: "exists" }, context)).toBe(false);
  expect(evaluateCondition({ field: "lead.phone", operator: "not_exists" }, context)).toBe(true);
  expect(evaluateCondition({ field: "", operator: "exists" }, context)).toBe(false);
});
