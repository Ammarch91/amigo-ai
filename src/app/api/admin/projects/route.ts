import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

export async function DELETE(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const url = new URL(req.url);
    const id = Number(url.searchParams.get("id"));
    if (!Number.isFinite(id)) return fail("Invalid assistant id.", 400);
    const [project] = await db.delete(projects).where(eq(projects.id, id)).returning();
    if (!project) return fail("Assistant not found.", 404);
    await logAdminAction(auth.session.user.id, "project.delete", "project", id);
    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
