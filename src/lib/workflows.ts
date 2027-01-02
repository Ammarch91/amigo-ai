import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { projectWorkflows, projects, workflowRuns, type ExecutionStep } from "./schema";
import {
  getMonthlyWorkflowRunCount,
  getProjectOwnerId,
  getProjectOwnerPlan,
  hasPlanFeature,
} from "./plans";
import { sendEmail } from "./email";
import { validateWebhookUrl } from "./webhooks";
import { chatCompletion } from "./ai";
import {
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_SOURCE_OPTIONS,
  WORKFLOW_TRIGGER_EVENTS,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
} from "./workflow-types";
import {
  evaluateCondition,
  graphSummary,
  isWorkflowActionType,
  isWorkflowSource,
  isWorkflowTriggerEvent,
  legacyWorkflowGraph,
  primaryActionConfig,
  primaryTriggerConfig,
  renderTemplate,
  summarizeActionConfig,
  validateGraphForPublish,
  workflowActionLabel,
  workflowGraphTriggers,
  workflowGraphUsesLlm,
  workflowGraphsEqual,
  workflowTriggerLabel,
} from "./workflow-graph";

export {
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_SOURCE_OPTIONS,
  WORKFLOW_TRIGGER_EVENTS,
  isWorkflowActionType,
  isWorkflowSource,
  isWorkflowTriggerEvent,
  validateGraphForPublish,
  workflowActionLabel,
  workflowTriggerLabel,
};
export type { WorkflowActionType, WorkflowGraph, WorkflowTriggerEvent } from "./workflow-types";

export type ProjectWorkflowRow = typeof projectWorkflows.$inferSelect;
export type WorkflowRunRow = typeof workflowRuns.$inferSelect;

export type WorkflowActionConfigResult =
  | { ok: true; config: Record<string, unknown> }
  | { ok: false; error: string };

export function validateWorkflowActionConfig(
  actionType: string,
  raw: unknown,
): WorkflowActionConfigResult {
  const input =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  if (actionType === "webhook") {
    const url = typeof input.url === "string" ? input.url.trim() : "";
    if (!url) return { ok: false, error: "Enter the URL to send workflow events to." };
    const validated = validateWebhookUrl(url);
    if (!validated.ok) return { ok: false, error: validated.error };
    return { ok: true, config: { url: validated.url } };
  }

  if (actionType === "email_notification") {
    const to = typeof input.to === "string" ? input.to.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return { ok: false, error: "Enter the email address that should receive the alert." };
    }
    const subject = typeof input.subject === "string" ? input.subject.trim().slice(0, 160) : "";
    return { ok: true, config: { to, subject } };
  }

  return { ok: false, error: "Choose a supported workflow action." };
}

export async function getOwnedWorkflow(
  workflowId: number,
  projectId: number,
  userId: string,
) {
  const rows = await db
    .select({ workflow: projectWorkflows })
    .from(projectWorkflows)
    .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
    .where(
      and(
        eq(projectWorkflows.id, workflowId),
        eq(projectWorkflows.projectId, projectId),
        eq(projects.customerId, userId),
      ),
    )
    .limit(1);
  return rows[0]?.workflow ?? null;
}

export function serializeWorkflow(row: ProjectWorkflowRow) {
  const legacyPublished = !row.publishedGraph && !row.draftGraph;
  const publishedGraph: WorkflowGraph | null = row.publishedGraph ?? (legacyPublished ? legacyWorkflowGraph(row) : null);
  const draftGraph = row.draftGraph ?? publishedGraph ?? legacyWorkflowGraph(row);
  const displayGraph = publishedGraph ?? draftGraph;
  const trigger = primaryTriggerConfig(displayGraph);
  const action = primaryActionConfig(displayGraph);
  const triggerEvent = trigger?.event ?? row.triggerEvent;
  const actionType = action?.actionType ?? row.actionType;
  const actionConfig = action?.actionConfig ?? row.actionConfig ?? {};
  const actionSummary =
    summarizeActionConfig(actionType, actionConfig) || graphSummary(displayGraph);

  return {
    id: row.id,
    name: row.name,
    triggerEvent,
    triggerLabel: workflowTriggerLabel(triggerEvent),
    conditions: { source: trigger?.source ?? "" },
    actionType,
    actionLabel: workflowActionLabel(actionType),
    actionSummary,
    isActive: row.isActive,
    runCount: row.runCount,
    lastRunAt: row.lastRunAt,
    lastRunStatus: row.lastRunStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    draftGraph,
    publishedGraph,
    publishedAt: row.publishedAt,
    status: publishedGraph ? ("published" as const) : ("draft" as const),
    hasUnpublishedChanges: Boolean(
      publishedGraph && row.draftGraph && !workflowGraphsEqual(row.draftGraph, publishedGraph),
    ),
    nodeCount: draftGraph.nodes.length,
  };
}

export async function listRecentWorkflowRuns(workflowId: number, limit = 5) {
  return db
    .select()
    .from(workflowRuns)
    .where(eq(workflowRuns.workflowId, workflowId))
    .orderBy(desc(workflowRuns.createdAt))
    .limit(limit);
}

function payloadRecord(payload: Record<string, unknown>, key: string) {
  const value = payload[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function textValue(record: Record<string, unknown>, key: string) {
  const value = record[key];
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function defaultEmailSubject(workflow: ProjectWorkflowRow | { name: string; triggerEvent?: string }, event: string, payload: Record<string, unknown>) {
  const lead = payloadRecord(payload, "lead");
  const name = textValue(lead, "name");
  const base = workflow.triggerEvent ? workflowTriggerLabel(workflow.triggerEvent) : workflowTriggerLabel(event);
  return name ? `${base}: ${name}` : base;
}

function buildEmailBody(
  workflow: ProjectWorkflowRow | { name: string },
  event: string,
  payload: Record<string, unknown>,
  nodeOutputs: Record<string, Record<string, unknown>> = {},
) {
  const agent = payloadRecord(payload, "agent");
  const lead = payloadRecord(payload, "lead");
  const booking = payloadRecord(payload, "booking");
  const links = payloadRecord(payload, "links");
  const lines: string[] = [];
  lines.push(`Workflow "${workflow.name}" ran for ${workflowTriggerLabel(event)}.`);
  if (textValue(agent, "name")) lines.push(`Assistant: ${textValue(agent, "name")}`);
  if (textValue(lead, "name")) lines.push(`Name: ${textValue(lead, "name")}`);
  if (textValue(lead, "email")) lines.push(`Email: ${textValue(lead, "email")}`);
  if (textValue(lead, "phone")) lines.push(`Phone: ${textValue(lead, "phone")}`);
  if (event === "booking.created" && textValue(booking, "startAt")) {
    lines.push(
      `Booked for: ${textValue(booking, "startAt")}${
        textValue(booking, "timezone") ? ` (${textValue(booking, "timezone")})` : ""
      }`,
    );
  }
  if (textValue(lead, "message")) lines.push(`Message: ${textValue(lead, "message")}`);
  if (textValue(payload, "source")) lines.push(`Source: ${textValue(payload, "source")}`);
  if (textValue(links, "dashboard")) lines.push(`View in dashboard: ${textValue(links, "dashboard")}`);
  for (const output of Object.values(nodeOutputs)) {
    if (typeof output.output === "string" && output.output.trim()) {
      lines.push("");
      lines.push("AI output:");
      lines.push(output.output.trim());
    }
  }
  return lines.join("\n");
}

export function sampleWorkflowPayload(
  event: string,
  options: { projectId?: number; source?: string } = {},
) {
  const source = options.source || (event === "booking.created" ? "booking" : "chat");
  const base = {
    event,
    source,
    project: { id: options.projectId ?? 0 },
    agent: { id: "test-agent", name: "Test assistant" },
    links: { dashboard: "/dashboard/leads" },
  };
  if (event === "booking.created") {
    return {
      ...base,
      lead: {
        id: 0,
        name: "Test Lead",
        email: "lead@example.com",
        phone: "+1 555 0100",
        message: "I booked a call to discuss your services.",
        source,
      },
      booking: {
        id: 0,
        name: "Test Lead",
        email: "lead@example.com",
        startAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        timezone: "UTC",
      },
    };
  }
  return {
    ...base,
    lead: {
      id: 0,
      name: "Test Lead",
      email: "lead@example.com",
      phone: "+1 555 0100",
      message: "I would like a quote for your services.",
      source,
    },
  };
}

function buildTemplateContext(
  payload: Record<string, unknown>,
  nodeOutputs: Record<string, Record<string, unknown>>,
) {
  return { ...payload, nodes: nodeOutputs };
}

type GraphRunOptions = {
  graph: WorkflowGraph;
  mode: "live" | "test";
};

type NodeResult = {
  status: "success" | "failed" | "skipped" | "info";
  detail: string;
  data?: Record<string, unknown>;
  outputs?: Record<string, unknown>;
  nextHandles?: string[];
};

async function executeNode(
  node: WorkflowNode,
  workflow: ProjectWorkflowRow,
  event: string,
  payload: Record<string, unknown>,
  nodeOutputs: Record<string, Record<string, unknown>>,
  mode: "live" | "test",
): Promise<NodeResult> {
  const context = buildTemplateContext(payload, nodeOutputs);
  const source = textValue(payload, "source");

  if (node.type === "trigger") {
    const configuredEvent = typeof node.config.event === "string" ? node.config.event : "lead.created";
    if (configuredEvent !== event) {
      return {
        status: "skipped",
        detail: `Skipped: this trigger listens for ${workflowTriggerLabel(configuredEvent)}.`,
        nextHandles: [],
      };
    }
    const sourceRule = typeof node.config.source === "string" ? node.config.source : "";
    if (sourceRule && mode === "live" && sourceRule !== source) {
      return {
        status: "skipped",
        detail: `Skipped: source filter "${sourceRule}" did not match "${source || "unknown"}".`,
        nextHandles: [],
      };
    }
    return {
      status: "success",
      detail: `${workflowTriggerLabel(event)} event received${source ? ` from ${source}` : ""}${
        sourceRule ? ` · source filter "${sourceRule}" matched` : ""
      }.`,
      data: { event, source: source || "—" },
      outputs: { payload },
      nextHandles: ["out"],
    };
  }

  if (node.type === "llm") {
    const promptTemplate = typeof node.config.prompt === "string" ? node.config.prompt : "";
    if (!promptTemplate.trim()) throw new Error("LLM node has no prompt configured.");
    const systemTemplate = typeof node.config.system === "string" ? node.config.system : "";
    const prompt = renderTemplate(promptTemplate, context);
    const system = systemTemplate ? renderTemplate(systemTemplate, context) : "";
    const messages = [
      ...(system ? [{ role: "system" as const, content: system }] : []),
      { role: "user" as const, content: prompt },
    ];
    const result = await chatCompletion(messages, {
      temperature: typeof node.config.temperature === "number" ? node.config.temperature : 0.4,
      maxTokens: typeof node.config.maxTokens === "number" ? node.config.maxTokens : 500,
    });
    const totalTokens = result.usage?.totalTokens ?? 0;
    return {
      status: "success",
      detail: `${result.model} replied with ${result.content.length.toLocaleString()} characters.`,
      data: {
        model: result.model,
        tokens: totalTokens,
        output: result.content.slice(0, 400),
      },
      outputs: {
        output: result.content,
        model: result.model,
        tokens: totalTokens,
      },
      nextHandles: ["out"],
    };
  }

  if (node.type === "condition") {
    const matched = evaluateCondition(
      {
        field: node.config.field,
        operator: node.config.operator,
        value: node.config.value,
      },
      context,
    );
    const branch = matched ? "true" : "false";
    const field = typeof node.config.field === "string" ? node.config.field : "";
    const operator = typeof node.config.operator === "string" ? node.config.operator : "equals";
    const expected = typeof node.config.value === "string" ? node.config.value : "";
    return {
      status: "success",
      detail: `Field "${field}" ${operator === "exists" || operator === "not_exists" ? operator.replace("_", " ") : `${operator.replace("_", " ")} "${expected}"`} → ${branch} branch.`,
      data: { field, matched: String(matched) },
      outputs: { matched, branch },
      nextHandles: [branch],
    };
  }

  if (node.type === "webhook") {
    const rawUrl = typeof node.config.url === "string" ? node.config.url : "";
    const url = renderTemplate(rawUrl, context);
    if (!url) throw new Error("HTTP Request node has no URL configured.");
    const validated = validateWebhookUrl(url);
    if (!validated.ok) throw new Error(validated.error);
    const body = JSON.stringify({
      event,
      workflow: { id: workflow.id, name: workflow.name },
      node: { id: node.id, label: node.label },
      data: payload,
    });
    const res = await fetch(validated.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Amigo-Workflow/1.0",
        "x-amigo-event": event,
        "x-amigo-workflow": String(workflow.id),
        "x-amigo-node": node.id,
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`);
    }
    return {
      status: "success",
      detail: `Endpoint replied ${res.status}.`,
      data: { url: validated.url, status: res.status },
      nextHandles: ["out"],
    };
  }

  const recipient = renderTemplate(
    typeof node.config.to === "string" ? node.config.to : "",
    context,
  ).trim().toLowerCase();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error("Email Alert node has no valid recipient configured.");
  }
  const subjectTemplate = typeof node.config.subject === "string" ? node.config.subject : "";
  const subject =
    renderTemplate(subjectTemplate, context).trim() ||
    defaultEmailSubject({ name: workflow.name }, event, payload);
  const result = await sendEmail({
    to: recipient,
    subject,
    body: buildEmailBody(workflow, event, payload, nodeOutputs),
  });
  if (!result.delivered) {
    throw new Error(result.detail || "Email could not be delivered.");
  }
  return {
    status: "success",
    detail: result.detail,
    data: { to: recipient },
    nextHandles: ["out"],
  };
}

export async function runWorkflow(
  workflow: ProjectWorkflowRow,
  event: string,
  payload: Record<string, unknown>,
  options: GraphRunOptions,
) {
  const startedMs = Date.now();
  const steps: ExecutionStep[] = [];
  const nodeMap = new Map(options.graph.nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, WorkflowEdge[]>();
  for (const node of options.graph.nodes) outgoing.set(node.id, []);
  for (const edge of options.graph.edges) outgoing.get(edge.from)?.push(edge);

  const triggers = options.graph.nodes.filter((node) => node.type === "trigger");
  const startNodes = triggers.filter((node) => {
    const configured = typeof node.config.event === "string" ? node.config.event : "lead.created";
    return configured === event;
  });
  const queue: string[] =
    startNodes.length > 0 ? startNodes.map((node) => node.id) : triggers.map((node) => node.id);
  const queued = new Set(queue);
  const executed = new Set<string>();
  const nodeOutputs: Record<string, Record<string, unknown>> = {};

  let status: "success" | "failed" = "success";
  let detail = "";
  let actionDetail = "";
  let executedCount = 0;

  while (queue.length > 0) {
    const nodeId = queue.shift()!;
    if (executed.has(nodeId)) continue;
    const node = nodeMap.get(nodeId);
    if (!node) continue;
    executed.add(nodeId);
    executedCount += 1;

    const nodeStarted = Date.now();
    try {
      const result = await executeNode(
        node,
        workflow,
        event,
        payload,
        nodeOutputs,
        options.mode,
      );
      const durationMs = Date.now() - nodeStarted;
      steps.push({
        label: node.label,
        detail: result.detail,
        status: result.status,
        at: new Date().toISOString(),
        durationMs,
        data: {
          node: node.id,
          type: node.type,
          ...(result.data ?? {}),
        },
      });
      if (result.outputs) nodeOutputs[node.id] = result.outputs;
      if (result.status === "failed") {
        status = "failed";
        detail = result.detail;
        break;
      }
      if (node.type === "webhook" || node.type === "email") {
        actionDetail = result.detail;
      }
      const handles = new Set(result.nextHandles ?? ["out"]);
      for (const edge of outgoing.get(nodeId) ?? []) {
        if (!handles.has(edge.sourceHandle)) continue;
        if (executed.has(edge.to) || queued.has(edge.to)) continue;
        queued.add(edge.to);
        queue.push(edge.to);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Node failed.";
      steps.push({
        label: node.label,
        detail: message,
        status: "failed",
        at: new Date().toISOString(),
        durationMs: Date.now() - nodeStarted,
        data: { node: node.id, type: node.type },
      });
      status = "failed";
      detail = message;
      break;
    }
  }

  if (status === "success") {
    detail = actionDetail || `Completed ${executedCount} node${executedCount === 1 ? "" : "s"}.`;
  }
  if (options.mode === "test") {
    detail = `Test run · ${detail}`;
  }

  const durationMs = Date.now() - startedMs;
  let runId: number | null = null;

  try {
    const [inserted] = await db
      .insert(workflowRuns)
      .values({
        workflowId: workflow.id,
        event,
        status,
        detail,
        payload,
        durationMs,
        steps,
      })
      .returning({ id: workflowRuns.id });
    runId = inserted?.id ?? null;
    await db
      .update(projectWorkflows)
      .set({
        runCount: sql`${projectWorkflows.runCount} + 1`,
        lastRunAt: new Date(),
        lastRunStatus: status,
        updatedAt: new Date(),
      })
      .where(eq(projectWorkflows.id, workflow.id));
  } catch (err) {
    console.error("[workflows] could not record run", err);
  }

  return { runId, status, detail, steps, durationMs };
}

export async function dispatchProjectWorkflows(input: {
  projectId: number;
  event: string;
  payload: Record<string, unknown>;
}) {
  const plan = await getProjectOwnerPlan(input.projectId);
  if (!plan || !hasPlanFeature(plan, "workflows")) return;

  const workflows = await db
    .select()
    .from(projectWorkflows)
    .where(
      and(
        eq(projectWorkflows.projectId, input.projectId),
        eq(projectWorkflows.isActive, true),
      ),
    );
  if (workflows.length === 0) return;

  const source = typeof input.payload.source === "string" ? input.payload.source : "";
  const nodeLimit = plan.limits.maxWorkflowNodes;
  const llmEnabled = hasPlanFeature(plan, "workflowLlm");
  const matching = workflows.flatMap((workflow) => {
    const graph =
      workflow.publishedGraph ??
      (workflow.draftGraph ? null : legacyWorkflowGraph(workflow));
    if (!graph) return [];
    if (nodeLimit !== null && graph.nodes.length > nodeLimit) return [];
    if (!llmEnabled && workflowGraphUsesLlm(graph)) return [];
    const triggerMatches = workflowGraphTriggers(graph).some(
      (trigger) =>
        trigger.event === input.event && (!trigger.source || trigger.source === source),
    );
    return triggerMatches ? [{ workflow, graph }] : [];
  });
  if (matching.length === 0) return;

  let allowed = matching;
  const runLimit = plan.limits.monthlyWorkflowRuns;
  if (runLimit !== null) {
    const ownerId = await getProjectOwnerId(input.projectId);
    if (!ownerId) return;
    const used = await getMonthlyWorkflowRunCount(ownerId);
    const remaining = Math.max(0, runLimit - used);
    if (remaining === 0) return;
    allowed = matching.slice(0, remaining);
  }

  await Promise.allSettled(
    allowed.map(({ workflow, graph }) =>
      runWorkflow(workflow, input.event, input.payload, { graph, mode: "live" }),
    ),
  );
}
