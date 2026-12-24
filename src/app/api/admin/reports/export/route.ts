import { and, eq, gte, lte, inArray, asc, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, orders, invoices, user as users } from "@/lib/schema";
import { requireAdminSession, logAdminAction } from "@/lib/api";
import { revenueByPeriod, revenueByService, revenueByPaymentType, revenueByCustomer, revenueByPackage } from "@/lib/revenue";

function csvCell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(headers: string[], rows: (string | number | null | undefined)[][]) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function parseRange(url: URL) {
  const toParam = url.searchParams.get("to");
  const fromParam = url.searchParams.get("from");
  const to = toParam ? new Date(`${toParam}T23:59:59.999Z`) : new Date();
  const from = fromParam ? new Date(`${fromParam}T00:00:00.000Z`) : new Date(to.getTime() - 29 * 24 * 60 * 60 * 1000);
  return { from, to };
}

export async function GET(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;

  const url = new URL(req.url);
  const type = url.searchParams.get("type") ?? "by_service";
  const { from, to } = parseRange(url);

  let csv = "";
  let filename = `botflow-report-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

  if (type === "daily" || type === "monthly" || type === "yearly") {
    const granularity = type === "daily" ? "day" : type === "monthly" ? "month" : "year";
    const data = await revenueByPeriod(from, to, granularity);
    csv = toCsv(
      ["period", "revenue_usd"],
      data.map((p) => [p.label, (p.amountCents / 100).toFixed(2)]),
    );
  } else if (type === "by_service") {
    const data = await revenueByService(from, to);
    csv = toCsv(
      ["service", "revenue_usd"],
      data.map((r) => [r.service ?? "Unassigned", (Number(r.amountCents) / 100).toFixed(2)]),
    );
  } else if (type === "by_package") {
    const data = await revenueByPackage(from, to);
    csv = toCsv(
      ["package", "revenue_usd"],
      data.map((r) => [r.package ?? "Unassigned", (Number(r.amountCents) / 100).toFixed(2)]),
    );
  } else if (type === "by_customer") {
    const data = await revenueByCustomer(from, to);
    csv = toCsv(
      ["customer", "email", "revenue_usd"],
      data.map((r) => [r.name ?? "Unknown", r.email ?? "", (Number(r.amountCents) / 100).toFixed(2)]),
    );
  } else if (type === "by_payment_type") {
    const data = await revenueByPaymentType(from, to);
    csv = toCsv(
      ["payment_type", "revenue_usd"],
      data.map((r) => [r.paymentType.replace(/_/g, " "), (Number(r.amountCents) / 100).toFixed(2)]),
    );
  } else if (type === "invoices_outstanding") {
    const data = await db
      .select({
        invoiceNumber: invoices.invoiceNumber,
        status: invoices.status,
        total: invoices.totalCents,
        dueDate: invoices.dueDate,
      })
      .from(invoices)
      .where(inArray(invoices.status, ["sent", "draft", "overdue"]))
      .orderBy(asc(invoices.dueDate));
    csv = toCsv(
      ["invoice", "status", "total_usd", "due_date"],
      data.map((r) => [r.invoiceNumber, r.status, (r.total / 100).toFixed(2), r.dueDate]),
    );
    filename = `botflow-report-outstanding-${new Date().toISOString().slice(0, 10)}.csv`;
  } else if (type === "payments") {
    const data = await db
      .select({
        transactionId: payments.transactionId,
        orderNumber: orders.orderNumber,
        customerEmail: users.email,
        amountCents: payments.amountCents,
        currency: payments.currency,
        paymentType: payments.paymentType,
        status: payments.status,
        reference: payments.paymentReference,
        paidAt: payments.paidAt,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .leftJoin(orders, eq(payments.orderId, orders.id))
      .leftJoin(users, eq(payments.userId, users.id))
      .where(and(gte(payments.createdAt, from), lte(payments.createdAt, to)))
      .orderBy(desc(payments.createdAt));
    csv = toCsv(
      ["transaction", "order", "customer", "amount", "currency", "type", "status", "reference", "paid_at", "created_at"],
      data.map((r) => [
        r.transactionId,
        r.orderNumber ?? "",
        r.customerEmail ?? "",
        (r.amountCents / 100).toFixed(2),
        r.currency,
        r.paymentType,
        r.status,
        r.reference ?? "",
        r.paidAt ? r.paidAt.toISOString() : "",
        r.createdAt.toISOString(),
      ]),
    );
    filename = `botflow-report-payments-${new Date().toISOString().slice(0, 10)}.csv`;
  } else {
    return new Response("Unknown export type.", { status: 400 });
  }

  await logAdminAction(auth.session.user.id, "report.export", "report", type, {
    from: from.toISOString(),
    to: to.toISOString(),
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
