import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pricingPackages } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const packageSchema = z.object({
  serviceId: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers and hyphens."),
  tagline: z.string().trim().max(200).default(""),
  description: z.string().trim().max(4000).default(""),
  billingType: z.enum(["one_time", "recurring", "custom_quote"]).default("one_time"),
  setupPriceCents: z.number().int().min(0).default(0),
  priceCents: z.number().int().min(0).default(0),
  billingInterval: z.enum(["month", "year"]).nullable().optional(),
  currency: z.string().length(3).default("USD"),
  features: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  limitations: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  deliveryDays: z.number().int().min(1).max(365).nullable().optional(),
  isPublished: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});

export async function GET() {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const rows = await db.select().from(pricingPackages).orderBy(pricingPackages.sortOrder);
  return ok(rows);
}

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = packageSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid package.", 422);
    const data = parsed.data;
    const [row] = await db
      .insert(pricingPackages)
      .values({
        ...data,
        serviceId: data.serviceId ?? null,
        billingInterval: data.billingType === "recurring" ? data.billingInterval ?? "month" : null,
      })
      .returning();
    await logAdminAction(auth.session.user.id, "package.create", "package", row!.id, { name: row!.name });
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
    const parsed = packageSchema.partial().safeParse(body);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid package.", 422);

    const exists = await db.select().from(pricingPackages).where(eq(pricingPackages.id, id)).limit(1);
    if (!exists[0]) return fail("Package not found.", 404);

    const data = parsed.data;
    const nextBillingType = data.billingType ?? exists[0].billingType;
    const [row] = await db
      .update(pricingPackages)
      .set({
        ...data,
        billingInterval:
          nextBillingType === "recurring" ? data.billingInterval ?? exists[0].billingInterval ?? "month" : null,
        updatedAt: new Date(),
      })
      .where(eq(pricingPackages.id, id))
      .returning();
    await logAdminAction(auth.session.user.id, "package.update", "package", id);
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
    if (!Number.isFinite(id) || id <= 0) return fail("Invalid package id.", 400);
    const [row] = await db
      .update(pricingPackages)
      .set({ isPublished: false, updatedAt: new Date() })
      .where(eq(pricingPackages.id, id))
      .returning();
    if (!row) return fail("Package not found.", 404);
    await logAdminAction(auth.session.user.id, "package.archive", "package", id);
    return ok({ archived: true });
  } catch (err) {
    return handleError(err);
  }
}
