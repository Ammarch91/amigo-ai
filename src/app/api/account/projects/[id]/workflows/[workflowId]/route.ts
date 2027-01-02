import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectWorkflows } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  getUserPlan,
  hasPlanFeature,
  workflowLlmLimitMessage,
  workflowNodeLimitMessage,
} from "@/lib/plans";
import {
  getOwnedWorkflow,
  isWorkflowActionType,
  isWorkflowSource,
  isWorkflowTriggerEvent,
  serializeWorkflow,
  validateWorkflowActionConfig,
} from "@/lib/workflows";
import {
  legacyWorkflowGraph,
  normalizeWorkflowGraph,
  primaryActionConfig,
  primaryTriggerConfig,
  validateGraphForPublish,
  workflowGraphUsesLlm,
} from "@/lib/workflow-graph";
import type { WorkflowGraph } from "@/lib/workflow-types";

const patchSchema = z.object({
  name: z.string().trim().min(2, "Give the workflow a name.").max(80).optional(),
  triggerEvent: z.string().trim().min(1).optional(),
  conditions: z.object({ source: z.string().trim().max(40).default("") }).optional(),
  actionType: z.string().trim().min(1).optional(),
  actionConfig: z.record(z.string(), z.unknown()).optional(),
  isActive: z.boolean().optional(),
  graph: z.unknown().optional(),
  publish: z.boolean().optional(),
});

async function idsFrom(context: { params: Promise<{ id: string; workflowId: string }> }) {
  const { id, workflowId } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  const flowId = z.coerce.number().int().positive().safeParse(workflowId);
  if (!projectId.success || !flowId.success) return null;
  return { projectId: projectId.data, workflowId: flowId.data };
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; workflowId: string }> },
) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid workflow.", 400);
    const workflow = await getOwnedWorkflow(ids.workflowId, ids.projectId, auth.session.user.id);
    if (!workflow) return fail("Workflow not found.", 404);

    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the workflow details.", 422);
    }
    const input = parsed.data;
    const plan = await getUserPlan(auth.session.user.id);

    const updates: Partial<typeof projectWorkflows.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (input.name !== undefined) updates.name = input.name;
    if (input.triggerEvent !== undefined) {
      if (!isWorkflowTriggerEvent(input.triggerEvent)) {
        return fail("Choose a supported trigger event.", 422);
      }
      updates.triggerEvent = input.triggerEvent;
    }
    if (input.conditions !== undefined) {
      if (!isWorkflowSource(input.conditions.source)) {
        return fail("Choose a supported lead source.", 422);
      }
      updates.conditions = { source: input.conditions.source };
    }

    const nextActionType = input.actionType ?? workflow.actionType;
    if (input.actionType !== undefined && !isWorkflowActionType(input.actionType)) {
      return fail("Choose a supported workflow action.", 422);
    }
    if (input.actionType !== undefined || input.actionConfig !== undefined) {
      if (!isWorkflowActionType(nextActionType)) {
        return fail("Choose a supported workflow action.", 422);
      }
      const rawConfig = input.actionConfig ?? workflow.actionConfig;
      const validatedConfig = validateWorkflowActionConfig(nextActionType, rawConfig);
      if (!validatedConfig.ok) return fail(validatedConfig.error, 422);
      updates.actionType = nextActionType;
      updates.actionConfig = validatedConfig.config;
    }

    let nextDraftGraph: WorkflowGraph | null = workflow.draftGraph ?? null;

    if (input.graph !== undefined) {
      const normalized = normalizeWorkflowGraph(input.graph);
      if (!normalized.ok) return fail(normalized.error, 422);
      if (workflowGraphUsesLlm(normalized.graph)) {
        const llmLimitError = workflowLlmLimitMessage(plan);
        if (llmLimitError) return fail(llmLimitError, 402);
      }
      if (hasPlanFeature(plan, "workflows")) {
        const nodeLimitError = workflowNodeLimitMessage(plan, normalized.graph.nodes.length);
        if (nodeLimitError) return fail(nodeLimitError, 402);
      }
      updates.draftGraph = normalized.graph;
      nextDraftGraph = normalized.graph;
      if (!workflow.publishedGraph && !workflow.draftGraph) {
        updates.publishedGraph = legacyWorkflowGraph(workflow);
        updates.publishedAt = workflow.publishedAt ?? new Date();
      }
      const trigger = primaryTriggerConfig(normalized.graph);
      if (trigger) {
        updates.triggerEvent = trigger.event;
        updates.conditions = { source: trigger.source };
      }
      const action = primaryActionConfig(normalized.graph);
      if (action) {
        updates.actionType = action.actionType;
        updates.actionConfig = action.actionConfig;
      }
    }

    if (input.publish) {
      if (!plan.hasAccess) {
        return fail("Choose a plan to use workflows.", 402);
      }
      if (!hasPlanFeature(plan, "workflows")) {
        return fail("Workflows are available on the Growth and Scale plans. Upgrade to publish them.", 402);
      }
      const candidate =
        nextDraftGraph ?? workflow.publishedGraph ?? legacyWorkflowGraph(workflow);
      const normalized = normalizeWorkflowGraph(candidate);
      if (!normalized.ok) return fail(normalized.error, 422);
      if (workflowGraphUsesLlm(normalized.graph)) {
        const llmLimitError = workflowLlmLimitMessage(plan);
        if (llmLimitError) return fail(llmLimitError, 402);
      }
      const nodeLimitError = workflowNodeLimitMessage(plan, normalized.graph.nodes.length);
      if (nodeLimitError) return fail(nodeLimitError, 402);
      const publishCheck = validateGraphForPublish(normalized.graph);
      if (!publishCheck.ok) return fail(publishCheck.error, 422);
      const trigger = primaryTriggerConfig(normalized.graph);
      const action = primaryActionConfig(normalized.graph);
      if (!trigger || !action) return fail("Add a trigger and an action before publishing.", 422);
      const validated = validateWorkflowActionConfig(action.actionType, action.actionConfig);
      if (!validated.ok) return fail(validated.error, 422);
      updates.draftGraph = normalized.graph;
      updates.publishedGraph = normalized.graph;
      updates.publishedAt = new Date();
      updates.isActive = true;
      updates.triggerEvent = trigger.event;
      updates.conditions = { source: trigger.source };
      updates.actionType = action.actionType;
      updates.actionConfig = validated.config;
    }

    if (input.isActive !== undefined && !input.publish) {
      if (input.isActive === true) {
        const hasPublished =
          Boolean(workflow.publishedGraph) || (!workflow.draftGraph && !workflow.publishedGraph);
        if (!hasPublished) {
          return fail("Publish the workflow before activating it.", 422);
        }
        if (!hasPlanFeature(plan, "workflows")) {
          return fail(
            "Workflows are available on the Growth and Scale plans. Upgrade to activate them.",
            402,
          );
        }
      }
      updates.isActive = input.isActive;
    }

    if (Object.keys(updates).length === 1) return fail("Nothing to update.", 400);

    const [updated] = await db
      .update(projectWorkflows)
      .set(updates)
      .where(eq(projectWorkflows.id, workflow.id))
      .returning();
    if (!updated) return fail("Could not update the workflow.", 500);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: input.publish
        ? "workflow.publish"
        : input.isActive !== undefined
          ? "workflow.toggle"
          : "workflow.update",
      entityType: "workflow",
      entityId: workflow.id,
      metadata: {
        projectId: ids.projectId,
        isActive: updated.isActive,
        ...(input.publish ? { published: true } : {}),
      },
    });

    return ok({ workflow: serializeWorkflow(updated) });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; workflowId: string }> },
) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid workflow.", 400);
    const workflow = await getOwnedWorkflow(ids.workflowId, ids.projectId, auth.session.user.id);
    if (!workflow) return fail("Workflow not found.", 404);

    await db.delete(projectWorkflows).where(eq(projectWorkflows.id, workflow.id));
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "workflow.delete",
      entityType: "workflow",
      entityId: workflow.id,
      metadata: { projectId: ids.projectId },
    });

    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
