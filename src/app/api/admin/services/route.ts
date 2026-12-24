import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { services } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const serviceSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens."),
  title: z.string().trim().min(2).max(120),
  shortDescription: z.string().trim().max(300).default(""),
  description: z.string().trim().max(8000).default(""),
  icon: z.string().trim().max(40).default("Bot"),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  deliveryInfo: z.string().trim().max(300).default(""),
  allowCustomQuote: z.boolean().default(true),
  isPublished: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export async function GET() {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const rows = await db.select().from(services).orderBy(services.sortOrder);
  return ok(rows);
}

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = serviceSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid service.", 422);
    const data = parsed.data;
    const [row] = await db
      .insert(services)
      .values({ ...data, imageUrl: data.imageUrl || null })
      .returning();
    await logAdminAction(auth.session.user.id, "service.create", "service", row!.id, { title: row!.title });
    return ok(row);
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
    const parsed = serviceSchema.partial().safeParse(body);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid service.", 422);

    const exists = await db.select().from(services).where(eq(services.id, id)).limit(1);
    if (!exists[0]) return fail("Service not found.", 404);

    const data = parsed.data;
    const [row] = await db
      .update(services)
      .set({
        ...data,
        imageUrl: data.imageUrl === undefined ? undefined : data.imageUrl || null,
        updatedAt: new Date(),
      })
      .where(eq(services.id, id))
      .returning();
    await logAdminAction(auth.session.user.id, "service.update", "service", id);
    return ok(row);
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
    if (!Number.isFinite(id) || id <= 0) return fail("Invalid service id.", 400);
    // Archive instead of hard delete so existing orders keep their reference.
    const [row] = await db
      .update(services)
      .set({ isPublished: false, updatedAt: new Date() })
      .where(eq(services.id, id))
      .returning();
    if (!row) return fail("Service not found.", 404);
    await logAdminAction(auth.session.user.id, "service.archive", "service", id);
    return ok({ archived: true });
  } catch (err) {
    return handleError(err);
  }
}
