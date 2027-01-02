import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectWorkflows } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { getOwnedProject } from "@/lib/webhooks";
import {
  isWorkflowActionType,
  isWorkflowSource,
  isWorkflowTriggerEvent,
  listRecentWorkflowRuns,
  serializeWorkflow,
  validateWorkflowActionConfig,
} from "@/lib/workflows";
import {
  normalizeWorkflowGraph,
  primaryActionConfig,
  primaryTriggerConfig,
} from "@/lib/workflow-graph";

const createSchema = z.object({
  name: z.string().trim().min(2, "Give the workflow a name.").max(80),
  triggerEvent: z.string().trim().min(1, "Choose a trigger.").optional(),
  conditions: z
    .object({ source: z.string().trim().max(40).default("") })
    .optional(),
  actionType: z.string().trim().min(1, "Choose an action.").optional(),
  actionConfig: z.record(z.string(), z.unknown()).optional(),
  graph: z.unknown().optional(),
});

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(id);
  return parsed.success ? parsed.data : null;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const rows = await db
      .select()
      .from(projectWorkflows)
      .where(eq(projectWorkflows.projectId, projectId))
      .orderBy(desc(projectWorkflows.createdAt));

    const workflows = await Promise.all(
      rows.map(async (row) => ({
        ...serializeWorkflow(row),
        runs: await listRecentWorkflowRuns(row.id, 5),
      })),
    );

    const plan = await getUserPlan(auth.session.user.id);
    return ok({
      workflows,
      featureEnabled: hasPlanFeature(plan, "workflows"),
      planName: plan.planName,
    });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the workflow details.", 422);
    }
    const input = parsed.data;
    const plan = await getUserPlan(auth.session.user.id);
    if (!plan.hasAccess) {
      return fail("Choose a plan to use workflows.", 402);
    }
    if (!hasPlanFeature(plan, "workflows")) {
      return fail("Workflows are available on the Scale plan. Upgrade to add workflows.", 402);
    }

    if (input.graph !== undefined) {
      const normalized = normalizeWorkflowGraph(input.graph);
      if (!normalized.ok) return fail(normalized.error, 422);
      const trigger = primaryTriggerConfig(normalized.graph) ?? {
        event: "lead.created",
        source: "",
      };
      const action = primaryActionConfig(normalized.graph);
      const [created] = await db
        .insert(projectWorkflows)
        .values({
          projectId,
          name: input.name,
          triggerEvent: trigger.event,
          conditions: { source: trigger.source },
          actionType: action?.actionType ?? "webhook",
          actionConfig: action?.actionConfig ?? {},
          draftGraph: normalized.graph,
          isActive: false,
        })
        .returning();
      if (!created) return fail("Could not save the workflow.", 500);

      await audit({
        actorId: auth.session.user.id,
        actorRole: "customer",
        action: "workflow.create",
        entityType: "workflow",
        entityId: created.id,
        metadata: { projectId, graphNodes: normalized.graph.nodes.length },
      });

      return ok({ workflow: serializeWorkflow(created) }, { status: 201 });
    }

    if (!isWorkflowTriggerEvent(input.triggerEvent ?? "")) {
      return fail("Choose a supported trigger event.", 422);
    }
    if (!isWorkflowActionType(input.actionType ?? "")) {
      return fail("Choose a supported workflow action.", 422);
    }
    const source = input.conditions?.source ?? "";
    if (!isWorkflowSource(source)) {
      return fail("Choose a supported lead source.", 422);
    }
    const triggerEvent = input.triggerEvent!;
    const actionType = input.actionType!;
    const validatedConfig = validateWorkflowActionConfig(actionType, input.actionConfig);
    if (!validatedConfig.ok) return fail(validatedConfig.error, 422);

    const [created] = await db
      .insert(projectWorkflows)
      .values({
        projectId,
        name: input.name,
        triggerEvent,
        conditions: { source },
        actionType,
        actionConfig: validatedConfig.config,
      })
      .returning();
    if (!created) return fail("Could not save the workflow.", 500);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "workflow.create",
      entityType: "workflow",
      entityId: created.id,
      metadata: {
        projectId,
        triggerEvent,
        actionType,
      },
    });

    return ok({ workflow: serializeWorkflow(created) }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
