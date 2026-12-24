import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  orders,
  invoices,
  invoiceItems,
  projects,
  subscriptions,
  payments,
  notifications,
} from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";
import { appendOrderEvent } from "@/lib/orders";
import { buildPaymentRequest, paymentInstructionsBlock } from "@/lib/payoneer";
import { invoiceNumber, subscriptionNumber, transactionId } from "@/lib/ids";
import { getSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/app-url";
import { addDays, format } from "date-fns";

const schema = z.object({
  action: z.enum([
    "set_status",
    "confirm_price",
    "internal_note",
    "issue_invoice",
    "create_payment_request",
    "create_project",
    "create_subscription",
    "approve",
    "reject",
    "cancel",
  ]),
  status: z.string().optional(),
  confirmedAmountCents: z.number().int().nonnegative().optional(),
  internalNotes: z.string().max(5000).optional(),
  message: z.string().max(2000).optional(),
  dueDays: z.number().int().min(1).max(120).optional(),
});

const ORDER_STATUSES = [
  "new",
  "under_review",
  "awaiting_payment",
  "paid",
  "in_progress",
  "waiting_for_client",
  "completed",
  "cancelled",
  "refunded",
];

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) return fail("Invalid order.", 400);
  const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!rows[0]) return fail("Order not found.", 404);
  return ok(rows[0]);
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  const admin = auth.session.user;

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isFinite(orderId)) return fail("Invalid order.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Please check the form and try again.", 422);
    const input = parsed.data;

    const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    const order = rows[0];
    if (!order) return fail("Order not found.", 404);

    const settings = await getSettings();
    const now = new Date();

    if (input.action === "internal_note" || input.internalNotes !== undefined) {
      await db
        .update(orders)
        .set({ internalNotes: input.internalNotes ?? order.internalNotes, updatedAt: now })
        .where(eq(orders.id, orderId));
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "internal_note",
        message: "Internal note updated.",
      });
      await logAdminAction(admin.id, "order.internal_note", "order", orderId);
    }

    if (input.action === "confirm_price") {
      if (input.confirmedAmountCents == null) return fail("Enter the confirmed amount.", 422);
      await db
        .update(orders)
        .set({
          confirmedAmountCents: input.confirmedAmountCents,
          setupAmountCents: input.confirmedAmountCents,
          updatedAt: now,
        })
        .where(eq(orders.id, orderId));
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "price_confirmed",
        message: `Confirmed amount: ${(input.confirmedAmountCents / 100).toFixed(2)} ${order.currency}`,
      });
      await db.insert(notifications).values({
        userId: order.userId ?? undefined,
        audience: "customer",
        type: "price_confirmed",
        title: `Price confirmed for ${order.orderNumber}`,
        body: `Confirmed amount: ${(input.confirmedAmountCents / 100).toFixed(2)} ${order.currency}`,
        link: `/dashboard/orders/${order.orderNumber}`,
      });
      await logAdminAction(admin.id, "order.confirm_price", "order", orderId, {
        confirmedAmountCents: input.confirmedAmountCents,
      });
    }

    if (input.action === "set_status") {
      if (!input.status || !ORDER_STATUSES.includes(input.status)) {
        return fail("Invalid order status.", 422);
      }
      await db
        .update(orders)
        .set({ status: input.status, updatedAt: now })
        .where(eq(orders.id, orderId));
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "status_changed",
        fromStatus: order.status,
        toStatus: input.status,
        message: input.message || `Status changed to ${input.status.replace(/_/g, " ")}.`,
      });
      if (order.userId) {
        await db.insert(notifications).values({
          userId: order.userId,
          audience: "customer",
          type: "order_status",
          title: `Order ${order.orderNumber} updated`,
          body: `Status is now ${input.status.replace(/_/g, " ")}.`,
          link: `/dashboard/orders/${order.orderNumber}`,
        });
      }
      const statusLabel = input.status.replace(/_/g, " ");
      const dashboardLink = appUrl(`/dashboard/orders/${order.orderNumber}`);
      const guidance: Record<string, string> = {
        awaiting_payment:
          "Payment details and instructions are now available in your dashboard. Please review them, complete the payment, and upload your receipt or screenshot so we can verify it.",
        paid:
          "Your payment is confirmed. We will start the next steps and keep you updated in your dashboard.",
        in_progress:
          "Your project is now in progress. Check your dashboard for the latest updates, milestones, and delivery notes.",
        waiting_for_client:
          "We need some information from you to continue. Check your dashboard for the details.",
        completed:
          "Your project has been marked complete. Check your dashboard for the final details.",
        cancelled: "This order has been cancelled. Contact support if you need help.",
        refunded: "This order has been marked as refunded.",
      };
      await sendEmail({
        to: order.guestEmail,
        subject: `Order ${order.orderNumber} is now ${statusLabel}`,
        body: [
          `Hi ${order.customerName},`,
          "",
          `Your order ${order.orderNumber} has been updated to "${statusLabel}".`,
          guidance[input.status] ?? "Check your dashboard for further instructions.",
          "",
          `Open your dashboard: ${dashboardLink}`,
        ].join("\n"),
      });
      await logAdminAction(admin.id, "order.set_status", "order", orderId, {
        from: order.status,
        to: input.status,
      });
    }

    if (input.action === "approve") {
      await db.update(orders).set({ status: "under_review", updatedAt: now }).where(eq(orders.id, orderId));
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "approved",
        fromStatus: order.status,
        toStatus: "under_review",
        message: "Order approved for scoping.",
      });
      await logAdminAction(admin.id, "order.approve", "order", orderId);
    }

    if (input.action === "reject" || input.action === "cancel") {
      const next = "cancelled";
      await db.update(orders).set({ status: next, updatedAt: now }).where(eq(orders.id, orderId));
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: input.action === "reject" ? "rejected" : "cancelled",
        fromStatus: order.status,
        toStatus: next,
        message: input.message || "Order cancelled.",
      });
      await logAdminAction(admin.id, `order.${input.action}`, "order", orderId);
    }

    if (input.action === "issue_invoice") {
      const amount =
        order.confirmedAmountCents ?? order.setupAmountCents ?? 0;
      if (amount <= 0) return fail("Confirm the order price before issuing an invoice.", 409);

      const dueDays = input.dueDays ?? 7;
      const due = addDays(new Date(), dueDays);
      const paymentRequest = await buildPaymentRequest({
        amountCents: amount,
        currency: order.currency,
      });

      const [invoice] = await db
        .insert(invoices)
        .values({
          invoiceNumber: invoiceNumber(settings.invoicePrefix || "BF"),
          userId: order.userId,
          orderId: order.id,
          status: "awaiting_payment",
          currency: order.currency,
          billingName: order.customerName,
          billingEmail: order.guestEmail,
          billingAddress: [order.businessName, order.country].filter(Boolean).join(", "),
          issueDate: format(new Date(), "yyyy-MM-dd"),
          dueDate: format(due, "yyyy-MM-dd"),
          subtotalCents: amount,
          totalCents: amount,
          paymentInstructions: paymentInstructionsBlock(paymentRequest, `Invoice for order ${order.orderNumber}`),
          notes: settings.invoiceTerms,
        })
        .returning();

      await db.insert(invoiceItems).values({
        invoiceId: invoice!.id,
        description: `Order ${order.orderNumber} — service delivery`,
        quantity: 1,
        unitPriceCents: amount,
        amountCents: amount,
        serviceId: order.serviceId,
        packageId: order.packageId,
      });

      await db.insert(payments).values({
        transactionId: transactionId(),
        orderId: order.id,
        invoiceId: invoice!.id,
        userId: order.userId,
        amountCents: amount,
        currency: order.currency,
        provider: "payoneer",
        paymentType: order.paymentType,
        paymentReference: paymentRequest.reference,
        status: "pending",
        notes: "Payment request issued. Awaiting customer payment via Payoneer.",
      });

      await db
        .update(orders)
        .set({ status: "awaiting_payment", updatedAt: now })
        .where(eq(orders.id, orderId));

      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "invoice_issued",
        fromStatus: order.status,
        toStatus: "awaiting_payment",
        message: `Invoice ${invoice!.invoiceNumber} issued for ${(amount / 100).toFixed(2)} ${order.currency}. Payment reference ${paymentRequest.reference}.`,
      });

      if (order.userId) {
        await db.insert(notifications).values({
          userId: order.userId,
          audience: "customer",
          type: "payment_request",
          title: `Payment request for ${order.orderNumber}`,
          body: `Invoice ${invoice!.invoiceNumber} is ready. Pay via Payoneer using reference ${paymentRequest.reference}.`,
          link: `/dashboard/invoices/${invoice!.id}`,
        });
      }

      const email = await sendEmail({
        to: order.guestEmail,
        subject: `Payment request for order ${order.orderNumber}`,
        body: [
          paymentInstructionsBlock(paymentRequest, `Invoice ${invoice!.invoiceNumber}`),
          "",
          "View your payment details and upload your receipt in your dashboard:",
          appUrl(`/dashboard/orders/${order.orderNumber}`),
        ].join("\n"),
      });

      await logAdminAction(admin.id, "order.issue_invoice", "order", orderId, {
        invoiceId: invoice!.id,
        amount,
      });

      return ok({
        invoiceId: invoice!.id,
        invoiceNumber: invoice!.invoiceNumber,
        paymentReference: paymentRequest.reference,
        emailDelivered: email.delivered,
      });
    }

    if (input.action === "create_payment_request") {
      const amount = order.confirmedAmountCents ?? order.setupAmountCents ?? 0;
      if (amount <= 0) return fail("Confirm the order price first.", 409);
      const request = await buildPaymentRequest({ amountCents: amount, currency: order.currency });
      const [payment] = await db
        .insert(payments)
        .values({
          transactionId: transactionId(),
          orderId: order.id,
          userId: order.userId,
          amountCents: amount,
          currency: order.currency,
          provider: "payoneer",
          paymentType: order.paymentType,
          paymentReference: request.reference,
          status: "pending",
          notes: "Manual Payoneer payment request created.",
        })
        .returning();
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "payment_requested",
        message: `Payment request ${request.reference} created.`,
      });
      if (order.userId) {
        await db.insert(notifications).values({
          userId: order.userId,
          audience: "customer",
          type: "payment_request",
          title: `Payment request for ${order.orderNumber}`,
          body: `Payment details are ready. Use reference ${request.reference} and upload your receipt in your dashboard.`,
          link: `/dashboard/orders/${order.orderNumber}`,
        });
      }
      await sendEmail({
        to: order.guestEmail,
        subject: `Payment request for order ${order.orderNumber}`,
        body: [
          paymentInstructionsBlock(request, `Order ${order.orderNumber}`),
          "",
          "View your payment details and upload your receipt in your dashboard:",
          appUrl(`/dashboard/orders/${order.orderNumber}`),
        ].join("\n"),
      });
      await logAdminAction(admin.id, "order.payment_request", "order", orderId, { paymentReference: request.reference });
      return ok({ paymentId: payment!.id, paymentReference: request.reference });
    }

    if (input.action === "create_project") {
      if (!order.userId) return fail("This order is not linked to a customer account.", 409);
      const verifiedPayment = await db
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, order.id), eq(payments.status, "paid")))
        .limit(1);
      if (order.status !== "paid" && !verifiedPayment[0]) {
        return fail("Verify the customer's payment before creating the project.", 409);
      }
      const exists = await db
        .select()
        .from(projects)
        .where(and(eq(projects.orderId, order.id), eq(projects.customerId, order.userId)))
        .limit(1);
      if (exists[0]) return fail("A project already exists for this order.", 409);
      const [project] = await db
        .insert(projects)
        .values({
          title: `Order ${order.orderNumber} delivery`,
          description: order.requirements.slice(0, 500),
          customerId: order.userId,
          orderId: order.id,
          serviceId: order.serviceId,
          status: "not_started",
          progress: 0,
        })
        .returning();
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "project_created",
        message: `Project #${project!.id} created.`,
      });
      await db.insert(notifications).values({
        userId: order.userId,
        audience: "customer",
        type: "project_created",
        title: "Your project has been created",
        body: `Project for order ${order.orderNumber} is now visible in your dashboard.`,
        link: "/dashboard/projects",
      });
      await logAdminAction(admin.id, "order.create_project", "order", orderId, { projectId: project!.id });
      return ok({ projectId: project!.id });
    }

    if (input.action === "create_subscription") {
      if (!order.userId) return fail("This order is not linked to a customer account.", 409);
      if (order.recurringAmountCents <= 0) return fail("This order has no recurring amount.", 409);
      const [sub] = await db
        .insert(subscriptions)
        .values({
          subscriptionNumber: subscriptionNumber(settings.orderPrefix || "BF"),
          userId: order.userId,
          orderId: order.id,
          packageId: order.packageId,
          serviceId: order.serviceId,
          amountCents: order.recurringAmountCents,
          currency: order.currency,
          billingInterval: order.billingInterval ?? "month",
          collectionMode: "manual_invoiced",
          status: "active",
          startDate: format(new Date(), "yyyy-MM-dd"),
          nextBillingDate: format(addDays(new Date(), order.billingInterval === "year" ? 365 : 30), "yyyy-MM-dd"),
        })
        .returning();
      await appendOrderEvent({
        orderId,
        actorId: admin.id,
        actorRole: "admin",
        type: "subscription_created",
        message: `Recurring billing schedule ${sub!.subscriptionNumber} created (manually invoiced).`,
      });
      await logAdminAction(admin.id, "order.create_subscription", "order", orderId, { subscriptionId: sub!.id });
      return ok({ subscriptionId: sub!.id });
    }

    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
