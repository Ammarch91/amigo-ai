import { z } from "zod";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import {
  getMonthlyWorkflowRunCount,
  getUserPlan,
  hasPlanFeature,
  workflowLlmLimitMessage,
  workflowNodeLimitMessage,
  workflowRunLimitMessage,
} from "@/lib/plans";
import {
  getOwnedWorkflow,
  runWorkflow,
  sampleWorkflowPayload,
} from "@/lib/workflows";
import {
  isWorkflowTriggerEvent,
  legacyWorkflowGraph,
  normalizeWorkflowGraph,
  workflowGraphTriggers,
  workflowGraphUsesLlm,
} from "@/lib/workflow-graph";

const bodySchema = z.object({
  event: z.string().trim().max(60).optional(),
});

async function idsFrom(context: { params: Promise<{ id: string; workflowId: string }> }) {
  const { id, workflowId } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  const flowId = z.coerce.number().int().positive().safeParse(workflowId);
  if (!projectId.success || !flowId.success) return null;
  return { projectId: projectId.data, workflowId: flowId.data };
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; workflowId: string }> },
) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const limited = await guardRateLimit(req, "workflow-test-run", 10, 60_000);
  if (limited) return limited;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid workflow.", 400);
    const workflow = await getOwnedWorkflow(ids.workflowId, ids.projectId, auth.session.user.id);
    if (!workflow) return fail("Workflow not found.", 404);

    const plan = await getUserPlan(auth.session.user.id);
    if (!plan.hasAccess) {
      return fail("Choose a plan to use workflows.", 402);
    }
    if (!hasPlanFeature(plan, "workflows")) {
      return fail("Workflows are available on the Growth and Scale plans.", 402);
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = bodySchema.safeParse(rawBody ?? {});
    if (!parsed.success) return fail("Check the test run options.", 422);

    const candidate = workflow.draftGraph ?? workflow.publishedGraph ?? legacyWorkflowGraph(workflow);
    const normalized = normalizeWorkflowGraph(candidate);
    if (!normalized.ok) return fail(normalized.error, 422);
    const graph = normalized.graph;
    const nodeLimitError = workflowNodeLimitMessage(plan, graph.nodes.length);
    if (nodeLimitError) return fail(nodeLimitError, 402);
    if (workflowGraphUsesLlm(graph)) {
      const llmLimitError = workflowLlmLimitMessage(plan);
      if (llmLimitError) return fail(llmLimitError, 402);
    }

    const triggers = workflowGraphTriggers(graph);
    if (triggers.length === 0) return fail("Add a trigger node before testing.", 422);
    const requestedEvent = parsed.data.event ?? "";
    if (requestedEvent && !isWorkflowTriggerEvent(requestedEvent)) {
      return fail("Choose a supported trigger event.", 422);
    }
    const trigger =
      triggers.find((item) => !requestedEvent || item.event === requestedEvent) ?? triggers[0]!;
    const monthlyRunsUsed = await getMonthlyWorkflowRunCount(auth.session.user.id);
    const runLimitError = workflowRunLimitMessage(plan, monthlyRunsUsed);
    if (runLimitError) return fail(runLimitError, 402);

    const payload = sampleWorkflowPayload(trigger.event, {
      projectId: ids.projectId,
      source: trigger.source || undefined,
    });

    const result = await runWorkflow(workflow, trigger.event, payload, {
      graph,
      mode: "test",
    });

    return ok({
      runId: result.runId,
      status: result.status,
      detail: result.detail,
      durationMs: result.durationMs,
      steps: result.steps,
    });
  } catch (err) {
    return handleError(err);
  }
}
