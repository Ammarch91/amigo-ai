import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectMilestones } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const schema = z.object({
  projectId: z.number().int().positive(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).default(""),
  dueDate: z.string().nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid milestone.", 422);
    const data = parsed.data;
    const [milestone] = await db
      .insert(projectMilestones)
      .values({ ...data, dueDate: data.dueDate || null })
      .returning();
    await logAdminAction(auth.session.user.id, "milestone.create", "project", data.projectId);
    return ok(milestone);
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
    const status = z.enum(["pending", "in_progress", "completed"]).optional().parse(body.status);
    const rows = await db.select().from(projectMilestones).where(eq(projectMilestones.id, id)).limit(1);
    if (!rows[0]) return fail("Milestone not found.", 404);

    const [milestone] = await db
      .update(projectMilestones)
      .set({
        status: status ?? rows[0].status,
        completedAt: status === "completed" ? new Date() : status ? null : rows[0].completedAt,
      })
      .where(eq(projectMilestones.id, id))
      .returning();

    await logAdminAction(auth.session.user.id, "milestone.update", "project", rows[0].projectId);
    return ok(milestone);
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
    if (!Number.isFinite(id)) return fail("Invalid milestone id.", 400);
    const [row] = await db.delete(projectMilestones).where(eq(projectMilestones.id, id)).returning();
    if (!row) return fail("Milestone not found.", 404);
    await logAdminAction(auth.session.user.id, "milestone.delete", "project", row.projectId);
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
