import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { projectWorkflows, projects, workflowRuns, type ExecutionStep } from "./schema";
import { getProjectOwnerPlan, hasPlanFeature } from "./plans";
import { sendEmail } from "./email";
import { validateWebhookUrl } from "./webhooks";

export type ProjectWorkflowRow = typeof projectWorkflows.$inferSelect;
export type WorkflowRunRow = typeof workflowRuns.$inferSelect;

export const WORKFLOW_TRIGGER_EVENTS = [
  { value: "lead.created", label: "New lead captured" },
  { value: "booking.created", label: "New booking created" },
] as const;

export type WorkflowTriggerEvent = (typeof WORKFLOW_TRIGGER_EVENTS)[number]["value"];

export const WORKFLOW_ACTION_TYPES = [
  { value: "webhook", label: "Send a webhook" },
  { value: "email_notification", label: "Send an email alert" },
] as const;

export type WorkflowActionType = (typeof WORKFLOW_ACTION_TYPES)[number]["value"];

export const WORKFLOW_SOURCE_OPTIONS = [
  { value: "", label: "Any source" },
  { value: "chat", label: "Chat form" },
  { value: "booking", label: "Booking form" },
] as const;

const triggerValues = new Set<string>(WORKFLOW_TRIGGER_EVENTS.map((option) => option.value));
const actionValues = new Set<string>(WORKFLOW_ACTION_TYPES.map((option) => option.value));
const sourceValues = new Set<string>(WORKFLOW_SOURCE_OPTIONS.map((option) => option.value));

export function isWorkflowTriggerEvent(value: string): value is WorkflowTriggerEvent {
  return triggerValues.has(value);
}

export function isWorkflowActionType(value: string): value is WorkflowActionType {
  return actionValues.has(value);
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
  const config = row.actionConfig ?? {};
  const actionSummary =
    row.actionType === "webhook"
      ? typeof config.url === "string"
        ? config.url
        : ""
      : [typeof config.to === "string" ? config.to : "", typeof config.subject === "string" ? config.subject : ""]
          .filter(Boolean)
          .join(" · ");
  return {
    id: row.id,
    name: row.name,
    triggerEvent: row.triggerEvent,
    triggerLabel: workflowTriggerLabel(row.triggerEvent),
    conditions: row.conditions ?? {},
    actionType: row.actionType,
    actionLabel: workflowActionLabel(row.actionType),
    actionSummary,
    isActive: row.isActive,
    runCount: row.runCount,
    lastRunAt: row.lastRunAt,
    lastRunStatus: row.lastRunStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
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

function defaultEmailSubject(workflow: ProjectWorkflowRow, payload: Record<string, unknown>) {
  const lead = payloadRecord(payload, "lead");
  const name = textValue(lead, "name");
  const base = workflowTriggerLabel(workflow.triggerEvent);
  return name ? `${base}: ${name}` : base;
}

function buildEmailBody(
  workflow: ProjectWorkflowRow,
  event: string,
  payload: Record<string, unknown>,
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
  return lines.join("\n");
}

async function runWorkflow(
  workflow: ProjectWorkflowRow,
  event: string,
  payload: Record<string, unknown>,
) {
  const startedMs = Date.now();
  const startedAt = new Date().toISOString();
  let status: "success" | "failed" = "failed";
  let detail = "";

  const source = textValue(payload, "source");
  const sourceRule = workflow.conditions?.source ?? "";
  const actionTarget =
    workflow.actionType === "webhook"
      ? textValue(workflow.actionConfig ?? {}, "url")
      : textValue(workflow.actionConfig ?? {}, "to");
  const steps: ExecutionStep[] = [
    {
      label: "Trigger received",
      detail: `${workflowTriggerLabel(event)} event received${source ? ` from ${source}` : ""}.`,
      status: "success",
      at: startedAt,
    },
    {
      label: "Conditions checked",
      detail: sourceRule
        ? `Source filter "${sourceRule}" matched.`
        : "No source filter configured; the run matched any source.",
      status: "success",
    },
    {
      label: "Action started",
      detail: `${workflowActionLabel(workflow.actionType)}${actionTarget ? ` → ${actionTarget}` : ""}.`,
      status: "info",
    },
  ];

  try {
    if (workflow.actionType === "webhook") {
      const url =
        typeof workflow.actionConfig?.url === "string" ? workflow.actionConfig.url : "";
      if (!url) throw new Error("Workflow has no webhook URL configured.");
      const body = JSON.stringify({
        event,
        workflow: { id: workflow.id, name: workflow.name },
        data: payload,
      });
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "Amigo-Workflow/1.0",
          "x-amigo-event": event,
          "x-amigo-workflow": String(workflow.id),
        },
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        status = "success";
        detail = `Endpoint replied ${res.status}.`;
      } else {
        const text = await res.text().catch(() => "");
        detail = `HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`;
      }
    } else if (workflow.actionType === "email_notification") {
      const to = typeof workflow.actionConfig?.to === "string" ? workflow.actionConfig.to : "";
      if (!to) throw new Error("Workflow has no email recipient configured.");
      const configuredSubject =
        typeof workflow.actionConfig?.subject === "string" ? workflow.actionConfig.subject : "";
      const result = await sendEmail({
        to,
        subject: configuredSubject || defaultEmailSubject(workflow, payload),
        body: buildEmailBody(workflow, event, payload),
      });
      if (result.delivered) {
        status = "success";
        detail = result.detail;
      } else {
        detail = result.detail;
      }
    } else {
      throw new Error(`Unsupported action type: ${workflow.actionType}`);
    }
  } catch (err) {
    detail = err instanceof Error ? err.message : "Action failed.";
  }

  const durationMs = Date.now() - startedMs;
  steps.push({
    label: status === "success" ? "Action completed" : "Action failed",
    detail: detail || (status === "success" ? "Workflow action finished." : "Workflow action failed."),
    status,
    at: new Date().toISOString(),
    durationMs,
  });

  try {
    await db.insert(workflowRuns).values({
      workflowId: workflow.id,
      event,
      status,
      detail,
      payload,
      durationMs,
      steps,
    });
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

  return { status, detail };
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
        eq(projectWorkflows.triggerEvent, input.event),
        eq(projectWorkflows.isActive, true),
      ),
    );
  if (workflows.length === 0) return;

  const source = typeof input.payload.source === "string" ? input.payload.source : "";
  const matching = workflows.filter((workflow) => {
    const wanted = workflow.conditions?.source ?? "";
    return !wanted || wanted === source;
  });
  if (matching.length === 0) return;

  await Promise.allSettled(
    matching.map((workflow) => runWorkflow(workflow, input.event, input.payload)),
  );
}
