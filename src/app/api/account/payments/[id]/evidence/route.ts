import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  payments,
  paymentEvidence,
  paymentVerifications,
  orders,
  notifications,
} from "@/lib/schema";
import {
  fail,
  guardRateLimit,
  handleError,
  ok,
  requireCustomerSession,
} from "@/lib/api";
import { appendOrderEvent } from "@/lib/orders";
import { notifyAdmins } from "@/lib/notifications";
import { sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/app-url";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const limited = guardRateLimit(req, "payment-evidence", 10, 10 * 60_000);
  if (limited) return limited;

  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  try {
    const { id } = await context.params;
    const paymentId = Number(id);
    if (!Number.isFinite(paymentId)) return fail("Invalid payment.", 400);

    const rows = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    const payment = rows[0];
    if (!payment || payment.userId !== user.id) return fail("Payment not found.", 404);
    if (["paid", "refunded", "partially_refunded"].includes(payment.status)) {
      return fail("This payment is already settled, so evidence cannot be uploaded.", 409);
    }

    const form = await req.formData();
    const file = form.get("file");
    const reference = String(form.get("reference") ?? "").trim().slice(0, 200);
    const notes = String(form.get("notes") ?? "").trim().slice(0, 2000);

    if (!(file instanceof File) || file.size === 0) {
      return fail("Choose a receipt or screenshot to upload.", 422);
    }
    if (file.size > MAX_BYTES) {
      return fail("The file is too large. Upload a receipt under 5 MB.", 422);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return fail("Upload a PNG, JPG, WEBP, GIF or PDF file.", 422);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = (file.name || "receipt")
      .replace(/[^\w.\- ]+/g, "_")
      .slice(0, 120);

    const [evidence] = await db
      .insert(paymentEvidence)
      .values({
        paymentId,
        uploadedBy: user.id,
        fileName: safeName,
        mimeType: file.type,
        sizeBytes: buffer.byteLength,
        dataBase64: buffer.toString("base64"),
      })
      .returning({ id: paymentEvidence.id, fileName: paymentEvidence.fileName });

    await db.insert(paymentVerifications).values({
      paymentId,
      source: "customer_evidence",
      reference: reference || payment.paymentReference,
      notes: notes || "Customer uploaded payment evidence.",
    });

    await db
      .update(payments)
      .set({ status: "awaiting_verification", updatedAt: new Date() })
      .where(eq(payments.id, paymentId));

    if (payment.orderId) {
      await appendOrderEvent({
        orderId: payment.orderId,
        actorId: user.id,
        actorRole: "customer",
        type: "payment_evidence_uploaded",
        message: `Payment evidence uploaded (${safeName}). Awaiting admin verification.`,
      });
    }

    await notifyAdmins({
      type: "payment_evidence",
      title: "Payment evidence uploaded",
      body: `${user.name ?? user.email} uploaded payment evidence for ${payment.transactionId}.`,
      link: "/admin/payments?status=awaiting_verification",
    });

    if (payment.orderId) {
      const orderRows = await db
        .select()
        .from(orders)
        .where(eq(orders.id, payment.orderId))
        .limit(1);
      const order = orderRows[0];
      if (order) {
        await db.insert(notifications).values({
          userId: user.id,
          audience: "customer",
          type: "payment_evidence_received",
          title: "Payment evidence received",
          body: "Our team is reviewing your payment. We will update your order once it is verified.",
          link: `/dashboard/orders/${order.orderNumber}`,
        });
        await sendEmail({
          to: order.guestEmail,
          subject: `We received your payment evidence for ${order.orderNumber}`,
          body: [
            `Hi ${order.customerName},`,
            "",
            `Thanks — we received your payment evidence for order ${order.orderNumber}.`,
            "Our team will review it and verify the payment. You can follow the status in your dashboard.",
            "",
            `Open your dashboard: ${appUrl(`/dashboard/orders/${order.orderNumber}`)}`,
          ].join("\n"),
        });
      }
    }

    return ok({ evidenceId: evidence!.id, fileName: evidence!.fileName });
  } catch (err) {
    return handleError(err);
  }
}
