import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "./db";
import {
  agentRuns,
  agents,
  conversations,
  projects,
  projectWorkflows,
  workflowRuns,
  type ExecutionStep,
} from "./schema";

export type ExecutionKind = "agent" | "workflow";
export type AgentRunRow = typeof agentRuns.$inferSelect;
export type WorkflowRunRow = typeof workflowRuns.$inferSelect;

export const EXECUTION_PAGE_SIZE = 15;

export function formatDuration(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1000);
  return `${minutes}m ${seconds}s`;
}

export type ExecutionListRow = {
  kind: ExecutionKind;
  id: number;
  projectId: number;
  projectTitle: string;
  name: string;
  subtitle: string;
  status: string;
  detail: string;
  durationMs: number;
  createdAt: Date;
};

export type ExecutionFilters = {
  kind?: "all" | ExecutionKind;
  projectId?: number | null;
  status?: "all" | "success" | "failed";
  q?: string;
  page?: number;
  pageSize?: number;
};

function clip(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

function tokenCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : null;
}

function cleanSteps(steps: ExecutionStep[] | undefined) {
  if (!Array.isArray(steps)) return [];
  return steps.slice(0, 30).map((step) => ({
    label: clip(step?.label, 120) || "Step",
    detail: clip(step?.detail, 600),
    status:
      step?.status === "success" ||
      step?.status === "failed" ||
      step?.status === "skipped" ||
      step?.status === "info"
        ? step.status
        : undefined,
    at: typeof step?.at === "string" ? step.at.slice(0, 40) : undefined,
    durationMs:
      typeof step?.durationMs === "number" && Number.isFinite(step.durationMs)
        ? Math.max(0, Math.round(step.durationMs))
        : undefined,
    data:
      step?.data && typeof step.data === "object" && !Array.isArray(step.data)
        ? step.data
        : undefined,
  }));
}

export async function recordAgentRun(input: {
  projectId: number;
  agentId?: number | null;
  conversationId?: number | null;
  mode?: "public" | "test";
  source?: string;
  host?: string;
  model?: string;
  status: "success" | "failed";
  latencyMs: number;
  usage?: {
    promptTokens?: number | null;
    completionTokens?: number | null;
    totalTokens?: number | null;
  } | null;
  messageCount?: number;
  inputPreview?: string;
  outputPreview?: string;
  error?: string;
  steps?: ExecutionStep[];
}) {
  try {
    const [row] = await db
      .insert(agentRuns)
      .values({
        projectId: input.projectId,
        agentId: input.agentId ?? null,
        conversationId: input.conversationId ?? null,
        mode: input.mode === "test" ? "test" : "public",
        source: clip(input.source, 40) || "chat",
        host: clip(input.host, 200),
        model: clip(input.model, 120),
        status: input.status === "success" ? "success" : "failed",
        latencyMs: Math.max(0, Math.round(input.latencyMs)),
        promptTokens: tokenCount(input.usage?.promptTokens),
        completionTokens: tokenCount(input.usage?.completionTokens),
        totalTokens: tokenCount(input.usage?.totalTokens),
        messageCount: Math.max(0, Math.round(input.messageCount ?? 0)),
        inputPreview: clip(input.inputPreview, 600),
        outputPreview: clip(input.outputPreview, 600),
        error: clip(input.error, 600),
        steps: cleanSteps(input.steps),
      })
      .returning({ id: agentRuns.id });
    return row?.id ?? null;
  } catch (err) {
    console.error("[executions] could not record agent run", err);
    return null;
  }
}

function buildAgentConditions(userId: string, filters: ExecutionFilters) {
  const conditions = [eq(projects.customerId, userId)];
  if (filters.projectId) conditions.push(eq(agentRuns.projectId, filters.projectId));
  if (filters.status === "success" || filters.status === "failed") {
    conditions.push(eq(agentRuns.status, filters.status));
  }
  const query = filters.q?.trim();
  if (query) {
    const pattern = `%${query.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
    const search = or(
      ilike(projects.title, pattern),
      ilike(agents.name, pattern),
      ilike(agents.businessName, pattern),
      ilike(agentRuns.model, pattern),
      ilike(agentRuns.inputPreview, pattern),
      ilike(agentRuns.outputPreview, pattern),
      ilike(agentRuns.error, pattern),
    );
    if (search) conditions.push(search);
  }
  return and(...conditions);
}

function buildWorkflowConditions(userId: string, filters: ExecutionFilters) {
  const conditions = [eq(projects.customerId, userId)];
  if (filters.projectId) conditions.push(eq(projectWorkflows.projectId, filters.projectId));
  if (filters.status === "success" || filters.status === "failed") {
    conditions.push(eq(workflowRuns.status, filters.status));
  }
  const query = filters.q?.trim();
  if (query) {
    const pattern = `%${query.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
    const search = or(
      ilike(projectWorkflows.name, pattern),
      ilike(workflowRuns.event, pattern),
      ilike(workflowRuns.detail, pattern),
      ilike(projects.title, pattern),
    );
    if (search) conditions.push(search);
  }
  return and(...conditions);
}

function agentSelect(userId: string, filters: ExecutionFilters) {
  return db
    .select({
      kind: sql<string>`'agent'`.as("kind"),
      id: agentRuns.id,
      projectId: agentRuns.projectId,
      projectTitle: projects.title,
      name: sql<string>`coalesce(nullif(${agents.name}, ''), nullif(${agents.businessName}, ''), ${projects.title})`.as(
        "name",
      ),
      subtitle: sql<string>`case when ${agentRuns.mode} = 'test' then 'Sandbox test' else 'Public chat' end`.as(
        "subtitle",
      ),
      status: agentRuns.status,
      detail: sql<string>`coalesce(nullif(${agentRuns.outputPreview}, ''), ${agentRuns.error}, '')`.as(
        "detail",
      ),
      durationMs: agentRuns.latencyMs,
      createdAt: agentRuns.createdAt,
    })
    .from(agentRuns)
    .innerJoin(projects, eq(agentRuns.projectId, projects.id))
    .leftJoin(agents, eq(agentRuns.agentId, agents.id))
    .where(buildAgentConditions(userId, filters));
}

function workflowSelect(userId: string, filters: ExecutionFilters) {
  return db
    .select({
      kind: sql<string>`'workflow'`.as("kind"),
      id: workflowRuns.id,
      projectId: projectWorkflows.projectId,
      projectTitle: projects.title,
      name: projectWorkflows.name,
      subtitle: sql<string>`'Workflow · ' || ${workflowRuns.event}`.as("subtitle"),
      status: workflowRuns.status,
      detail: workflowRuns.detail,
      durationMs: workflowRuns.durationMs,
      createdAt: workflowRuns.createdAt,
    })
    .from(workflowRuns)
    .innerJoin(projectWorkflows, eq(workflowRuns.workflowId, projectWorkflows.id))
    .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
    .where(buildWorkflowConditions(userId, filters));
}

export async function listExecutionsForUser(userId: string, filters: ExecutionFilters = {}) {
  const pageSize = Math.min(50, Math.max(1, filters.pageSize ?? EXECUTION_PAGE_SIZE));
  const page = Math.max(1, filters.page ?? 1);
  const kind = filters.kind ?? "all";

  const includeAgent = kind !== "workflow";
  const includeWorkflow = kind !== "agent";

  const [agentCountRow, workflowCountRow] = await Promise.all([
    includeAgent
      ? db
          .select({ count: sql<string>`count(*)` })
          .from(agentRuns)
          .innerJoin(projects, eq(agentRuns.projectId, projects.id))
          .leftJoin(agents, eq(agentRuns.agentId, agents.id))
          .where(buildAgentConditions(userId, filters))
      : Promise.resolve([{ count: "0" }]),
    includeWorkflow
      ? db
          .select({ count: sql<string>`count(*)` })
          .from(workflowRuns)
          .innerJoin(projectWorkflows, eq(workflowRuns.workflowId, projectWorkflows.id))
          .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
          .where(buildWorkflowConditions(userId, filters))
      : Promise.resolve([{ count: "0" }]),
  ]);

  const total = Number(agentCountRow[0]?.count ?? 0) + Number(workflowCountRow[0]?.count ?? 0);

  let rows: ExecutionListRow[];
  if (includeAgent && includeWorkflow) {
    const combined = agentSelect(userId, filters).unionAll(workflowSelect(userId, filters));
    const result = await combined
      .orderBy(desc(sql`created_at`), desc(sql`id`))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    rows = result.map(normalizeListRow);
  } else {
    const query = includeAgent
      ? agentSelect(userId, filters)
      : workflowSelect(userId, filters);
    const result = await query
      .orderBy(desc(sql`created_at`), desc(sql`id`))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    rows = result.map(normalizeListRow);
  }

  return { rows, total, page, pageSize };
}

function normalizeListRow(row: {
  kind: string;
  id: number;
  projectId: number;
  projectTitle: string;
  name: string | null;
  subtitle: string;
  status: string;
  detail: string;
  durationMs: number;
  createdAt: Date;
}): ExecutionListRow {
  return {
    kind: row.kind === "workflow" ? "workflow" : "agent",
    id: row.id,
    projectId: row.projectId,
    projectTitle: row.projectTitle,
    name: row.name || row.projectTitle,
    subtitle: row.subtitle,
    status: row.status,
    detail: row.detail ?? "",
    durationMs: row.durationMs ?? 0,
    createdAt: row.createdAt,
  };
}

export async function getExecutionStatsForUser(userId: string) {
  const [agentStats] = await db
    .select({
      total: sql<string>`count(*)`,
      success: sql<string>`count(*) filter (where ${agentRuns.status} = 'success')`,
      failed: sql<string>`count(*) filter (where ${agentRuns.status} = 'failed')`,
      avgLatency: sql<string>`coalesce(avg(${agentRuns.latencyMs}), 0)`,
      totalTokens: sql<string>`coalesce(sum(${agentRuns.totalTokens}), 0)`,
    })
    .from(agentRuns)
    .innerJoin(projects, eq(agentRuns.projectId, projects.id))
    .where(eq(projects.customerId, userId));

  const [workflowStats] = await db
    .select({
      total: sql<string>`count(*)`,
      success: sql<string>`count(*) filter (where ${workflowRuns.status} = 'success')`,
      failed: sql<string>`count(*) filter (where ${workflowRuns.status} = 'failed')`,
      avgDuration: sql<string>`coalesce(avg(${workflowRuns.durationMs}), 0)`,
    })
    .from(workflowRuns)
    .innerJoin(projectWorkflows, eq(workflowRuns.workflowId, projectWorkflows.id))
    .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
    .where(eq(projects.customerId, userId));

  const agentTotal = Number(agentStats?.total ?? 0);
  const agentSuccess = Number(agentStats?.success ?? 0);
  const agentFailed = Number(agentStats?.failed ?? 0);
  const workflowTotal = Number(workflowStats?.total ?? 0);
  const workflowSuccess = Number(workflowStats?.success ?? 0);
  const workflowFailed = Number(workflowStats?.failed ?? 0);
  const total = agentTotal + workflowTotal;
  const success = agentSuccess + workflowSuccess;

  return {
    total,
    success,
    failed: agentFailed + workflowFailed,
    successRate: total > 0 ? Math.round((success / total) * 100) : null,
    agentRuns: agentTotal,
    workflowRuns: workflowTotal,
    avgAgentLatencyMs: Math.round(Number(agentStats?.avgLatency ?? 0)),
    avgWorkflowDurationMs: Math.round(Number(workflowStats?.avgDuration ?? 0)),
    totalTokens: Number(agentStats?.totalTokens ?? 0),
  };
}

export type AgentExecutionTrace = {
  kind: "agent";
  projectId: number;
  run: AgentRunRow;
  projectTitle: string;
  agentName: string;
  conversation: {
    id: number;
    visitorName: string;
    visitorEmail: string;
    messageCount: number;
    leadId: number | null;
    status: string;
  } | null;
  steps: ExecutionStep[];
};

export type WorkflowExecutionTrace = {
  kind: "workflow";
  projectId: number;
  run: WorkflowRunRow;
  projectTitle: string;
  workflow: {
    id: number;
    name: string;
    triggerEvent: string;
    actionType: string;
    actionConfig: Record<string, unknown>;
    isActive: boolean;
  };
  steps: ExecutionStep[];
};

export type ExecutionTrace = AgentExecutionTrace | WorkflowExecutionTrace;

function fallbackAgentSteps(run: AgentRunRow): ExecutionStep[] {
  const steps: ExecutionStep[] = [
    {
      label: "Request received",
      detail: `${run.messageCount} message${run.messageCount === 1 ? "" : "s"} in ${run.mode === "test" ? "the sandbox" : "public chat"}${run.source ? ` (${run.source})` : ""}.`,
      status: "success",
      at: run.createdAt.toISOString(),
    },
  ];
  if (run.status === "success") {
    steps.push({
      label: "AI provider responded",
      detail: `${run.model || "The model"} replied in ${run.latencyMs} ms${run.totalTokens ? ` · ${run.totalTokens} tokens` : ""}.`,
      status: "success",
      durationMs: run.latencyMs,
    });
    steps.push({
      label: run.conversationId ? "Conversation saved" : "Not saved to conversations",
      detail: run.conversationId
        ? `Stored with conversation #${run.conversationId}.`
        : "This run was not linked to a stored conversation.",
      status: run.conversationId ? "success" : "skipped",
    });
  } else {
    steps.push({
      label: "AI request failed",
      detail: run.error || "The assistant could not reply.",
      status: "failed",
      durationMs: run.latencyMs,
    });
  }
  return steps;
}

function fallbackWorkflowSteps(run: WorkflowRunRow): ExecutionStep[] {
  const source = typeof run.payload?.source === "string" ? run.payload.source : "";
  return [
    {
      label: "Trigger received",
      detail: `${run.event} event received${source ? ` from ${source}` : ""}.`,
      status: "success",
      at: run.createdAt.toISOString(),
    },
    {
      label: run.status === "success" ? "Action completed" : "Action failed",
      detail: run.detail || (run.status === "success" ? "Workflow action finished." : "Workflow action failed."),
      status: run.status === "success" ? "success" : "failed",
      durationMs: run.durationMs,
    },
  ];
}

export async function getExecutionTraceForUser(
  userId: string,
  kind: ExecutionKind,
  id: number,
): Promise<ExecutionTrace | null> {
  if (kind === "agent") {
    const rows = await db
      .select({
        run: agentRuns,
        projectTitle: projects.title,
        agentName: agents.name,
        agentBusinessName: agents.businessName,
      })
      .from(agentRuns)
      .innerJoin(projects, eq(agentRuns.projectId, projects.id))
      .leftJoin(agents, eq(agentRuns.agentId, agents.id))
      .where(and(eq(agentRuns.id, id), eq(projects.customerId, userId)))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    let conversation: AgentExecutionTrace["conversation"] = null;
    if (row.run.conversationId) {
      const conversationRows = await db
        .select({
          id: conversations.id,
          visitorName: conversations.visitorName,
          visitorEmail: conversations.visitorEmail,
          messageCount: conversations.messageCount,
          leadId: conversations.leadId,
          status: conversations.status,
        })
        .from(conversations)
        .where(eq(conversations.id, row.run.conversationId))
        .limit(1);
      conversation = conversationRows[0] ?? null;
    }

    return {
      kind: "agent",
      projectId: row.run.projectId,
      run: row.run,
      projectTitle: row.projectTitle,
      agentName: row.agentName?.trim() || row.agentBusinessName?.trim() || row.projectTitle,
      conversation,
      steps: row.run.steps?.length ? row.run.steps : fallbackAgentSteps(row.run),
    };
  }

  const rows = await db
    .select({
      run: workflowRuns,
      projectId: projectWorkflows.projectId,
      projectTitle: projects.title,
      workflowId: projectWorkflows.id,
      workflowName: projectWorkflows.name,
      triggerEvent: projectWorkflows.triggerEvent,
      actionType: projectWorkflows.actionType,
      actionConfig: projectWorkflows.actionConfig,
      isActive: projectWorkflows.isActive,
    })
    .from(workflowRuns)
    .innerJoin(projectWorkflows, eq(workflowRuns.workflowId, projectWorkflows.id))
    .innerJoin(projects, eq(projectWorkflows.projectId, projects.id))
    .where(and(eq(workflowRuns.id, id), eq(projects.customerId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  return {
    kind: "workflow",
    projectId: row.projectId,
    run: row.run,
    projectTitle: row.projectTitle,
    workflow: {
      id: row.workflowId,
      name: row.workflowName,
      triggerEvent: row.triggerEvent,
      actionType: row.actionType,
      actionConfig: row.actionConfig ?? {},
      isActive: row.isActive,
    },
    steps: row.run.steps?.length ? row.run.steps : fallbackWorkflowSteps(row.run),
  };
}
