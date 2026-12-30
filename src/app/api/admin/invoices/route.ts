import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { invoices, invoiceItems } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { invoiceNumber } from "@/lib/ids";

const lineItem = z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.number().int().min(1).max(999),
  unitPriceCents: z.number().int().min(0),
});

const invoiceSchema = z.object({
  userId: z.string().nullable().optional(),
  orderId: z.number().int().positive().nullable().optional(),
  subscriptionId: z.number().int().positive().nullable().optional(),
  status: z.enum(["draft", "sent", "awaiting_payment", "paid", "overdue", "cancelled", "refunded"]).default("draft"),
  currency: z.string().length(3).default("USD"),
  billingName: z.string().trim().max(160).default(""),
  billingEmail: z.string().trim().max(200).default(""),
  billingAddress: z.string().trim().max(400).default(""),
  issueDate: z.string(),
  dueDate: z.string(),
  taxRateBps: z.number().int().min(0).max(10000).default(0),
  notes: z.string().trim().max(2000).default(""),
  paymentInstructions: z.string().trim().max(4000).default(""),
  items: z.array(lineItem).min(1).max(50),
});

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;

  try {
    const parsed = invoiceSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid invoice.", 422);
    const data = parsed.data;

    const settings = await getSettings();

    const subtotal = data.items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
    const tax = Math.round((subtotal * data.taxRateBps) / 10000);

    const [invoice] = await db
      .insert(invoices)
      .values({
        invoiceNumber: invoiceNumber(settings.invoicePrefix || "AM"),
        userId: data.userId ?? null,
        orderId: data.orderId ?? null,
        subscriptionId: data.subscriptionId ?? null,
        status: data.status,
        currency: data.currency,
        billingName: data.billingName,
        billingEmail: data.billingEmail,
        billingAddress: data.billingAddress,
        issueDate: data.issueDate,
        dueDate: data.dueDate,
        subtotalCents: subtotal,
        taxRateBps: data.taxRateBps,
        taxCents: tax,
        totalCents: subtotal + tax,
        notes: data.notes,
        paymentInstructions: data.paymentInstructions,
      })
      .returning();

    await db.insert(invoiceItems).values(
      data.items.map((item) => ({
        invoiceId: invoice!.id,
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        amountCents: item.quantity * item.unitPriceCents,
      })),
    );

    await logAdminAction(auth.session.user.id, "invoice.create", "invoice", invoice!.id, {
      totalCents: invoice!.totalCents,
    });
    return ok(invoice);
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
    const rows = await db.select().from(invoices).where(eq(invoices.id, id)).limit(1);
    const invoice = rows[0];
    if (!invoice) return fail("Invoice not found.", 404);

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    const status = z.enum(["draft", "sent", "awaiting_payment", "paid", "overdue", "cancelled", "refunded"]).optional().safeParse(body.status);
    if (status.success && status.data) {
      patch.status = status.data;
      if (status.data === "paid") patch.paidAt = new Date();
    }
    if (typeof body.notes === "string") patch.notes = body.notes.slice(0, 2000);
    if (typeof body.paymentInstructions === "string") {
      patch.paymentInstructions = body.paymentInstructions.slice(0, 4000);
    }
    if (typeof body.dueDate === "string") patch.dueDate = body.dueDate;
    if (typeof body.billingName === "string") patch.billingName = body.billingName.slice(0, 160);
    if (typeof body.billingEmail === "string") patch.billingEmail = body.billingEmail.slice(0, 200);
    if (typeof body.billingAddress === "string") patch.billingAddress = body.billingAddress.slice(0, 400);

    if (Array.isArray(body.items) && body.items.length > 0) {
      const items = z.array(lineItem).parse(body.items);
      const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
      const tax = Math.round((subtotal * invoice.taxRateBps) / 10000);
      await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, id));
      await db.insert(invoiceItems).values(
        items.map((item) => ({
          invoiceId: id,
          description: item.description,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          amountCents: item.quantity * item.unitPriceCents,
        })),
      );
      patch.subtotalCents = subtotal;
      patch.taxCents = tax;
      patch.totalCents = subtotal + tax;
    }

    const [updated] = await db.update(invoices).set(patch).where(eq(invoices.id, id)).returning();
    await logAdminAction(auth.session.user.id, "invoice.update", "invoice", id, {
      status: updated?.status,
    });
    return ok(updated);
  } catch (err) {
    return handleError(err);
  }
}
