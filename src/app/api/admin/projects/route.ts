import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, projectMilestones, notifications } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const projectSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).default(""),
  customerId: z.string().min(1),
  orderId: z.number().int().positive().nullable().optional(),
  serviceId: z.number().int().positive().nullable().optional(),
  status: z.enum(["not_started", "planning", "in_progress", "waiting_for_client", "testing", "completed", "on_hold"]).default("not_started"),
  progress: z.number().int().min(0).max(100).default(0),
  deadline: z.string().nullable().optional(),
  internalNotes: z.string().max(5000).nullable().optional(),
});

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = projectSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid project.", 422);
    const data = parsed.data;
    const [project] = await db
      .insert(projects)
      .values({
        ...data,
        orderId: data.orderId ?? null,
        serviceId: data.serviceId ?? null,
        deadline: data.deadline || null,
        internalNotes: data.internalNotes ?? null,
      })
      .returning();

    await db.insert(notifications).values({
      userId: data.customerId,
      audience: "customer",
      type: "project_created",
      title: "New project created",
      body: `${project!.title} has been added to your dashboard.`,
      link: "/dashboard/projects",
    });

    await logAdminAction(auth.session.user.id, "project.create", "project", project!.id);
    return ok(project);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const id = z.number().int().positive().parse(body.id);
    const parsed = projectSchema.partial().safeParse(body);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid project.", 422);

    const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    if (!rows[0]) return fail("Project not found.", 404);

    const data = parsed.data;
    const [project] = await db
      .update(projects)
      .set({
        ...data,
        deadline: data.deadline === undefined ? undefined : data.deadline || null,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, id))
      .returning();

    if (data.status && data.status !== rows[0].status) {
      await db.insert(notifications).values({
        userId: rows[0].customerId,
        audience: "customer",
        type: "project_status",
        title: `Project update: ${project!.title}`,
        body:
          data.status === "completed"
            ? "Your project has been marked as completed."
            : `Status changed to ${data.status.replace(/_/g, " ")}.`,
        link: "/dashboard/projects",
      });
    }

    await logAdminAction(auth.session.user.id, "project.update", "project", id, {
      status: project?.status,
      progress: project?.progress,
    });
    return ok(project);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id)) return fail("Invalid project id.", 400);
    const [project] = await db.delete(projects).where(eq(projects.id, id)).returning();
    if (!project) return fail("Project not found.", 404);
    await logAdminAction(auth.session.user.id, "project.delete", "project", id);
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
