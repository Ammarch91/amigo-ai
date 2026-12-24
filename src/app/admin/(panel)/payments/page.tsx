import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, paymentEvidence, orders, invoices, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PaymentActions } from "@/components/admin/payment-actions";
import { RecordPaymentForm } from "@/components/admin/record-payment-form";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Payments — Admin" };

const STATUSES = ["pending", "awaiting_verification", "processing", "paid", "failed", "refunded", "partially_refunded"];

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; orderId?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status && STATUSES.includes(params.status) ? params.status : null;
  const orderFilter = params.orderId ? Number(params.orderId) : null;

  const conditions = [];
  if (status) conditions.push(eq(payments.status, status));
  if (orderFilter && Number.isFinite(orderFilter)) conditions.push(eq(payments.orderId, orderFilter));

  const page = parsePage(params.page);
  const where = conditions.length ? and(...conditions) : undefined;
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(payments).where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const [rows, orderOptions, invoiceOptions] = await Promise.all([
    db
      .select({
        payment: payments,
        orderNumber: orders.orderNumber,
        invoiceNumber: invoices.invoiceNumber,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(payments)
      .leftJoin(orders, eq(payments.orderId, orders.id))
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .leftJoin(users, eq(payments.userId, users.id))
      .where(where)
      .orderBy(desc(payments.createdAt))
      .limit(PAGE_SIZE)
      .offset((current - 1) * PAGE_SIZE),
    db
      .select({ id: orders.id, orderNumber: orders.orderNumber, customerName: orders.customerName })
      .from(orders)
      .orderBy(desc(orders.createdAt))
      .limit(100),
    db
      .select({ id: invoices.id, invoiceNumber: invoices.invoiceNumber })
      .from(invoices)
      .orderBy(desc(invoices.createdAt))
      .limit(100),
  ]);

  const totals = await db
    .select({ status: payments.status, total: sql<string>`sum(${payments.amountCents})`, count: sql<string>`count(*)` })
    .from(payments)
    .groupBy(payments.status);

  const paymentIds = rows.map((row) => row.payment.id);
  const evidenceRows =
    paymentIds.length > 0
      ? await db
          .select({
            id: paymentEvidence.id,
            paymentId: paymentEvidence.paymentId,
            fileName: paymentEvidence.fileName,
            sizeBytes: paymentEvidence.sizeBytes,
            createdAt: paymentEvidence.createdAt,
          })
          .from(paymentEvidence)
          .where(inArray(paymentEvidence.paymentId, paymentIds))
          .orderBy(desc(paymentEvidence.createdAt))
      : [];
  const latestEvidence = new Map<number, (typeof evidenceRows)[number]>();
  for (const item of evidenceRows) {
    if (!latestEvidence.has(item.paymentId)) latestEvidence.set(item.paymentId, item);
  }

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Payment requests and verified payments. Review submitted receipts before verifying. Unverified payments are never counted as revenue."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
        {totals.map((t) => (
          <div key={t.status} className="brand-card p-3.5">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">{t.status.replace(/_/g, " ")}</p>
            <p className="mt-1 text-sm font-semibold text-white">{formatMoney(Number(t.total))}</p>
            <p className="text-xs text-zinc-500">{t.count} payments</p>
          </div>
        ))}
      </div>

      <div className="mb-6">
        <RecordPaymentForm
          orders={orderOptions.map((o) => ({ id: o.id, label: `${o.orderNumber} — ${o.customerName}` }))}
          invoices={invoiceOptions.map((i) => ({ id: i.id, label: i.invoiceNumber }))}
          defaultOrderId={orderFilter ?? undefined}
        />
      </div>

      <form className="mb-5 flex flex-wrap gap-3" action="/admin/payments">
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white">
          Filter
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title="No payments yet"
          description="Issue an invoice on an order to create the first payment request."
        />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Transaction</th>
                <th className="px-4 py-3.5 font-medium">Order</th>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Amount</th>
                <th className="px-4 py-3.5 font-medium">Type</th>
                <th className="px-4 py-3.5 font-medium">Reference</th>
                <th className="px-4 py-3.5 font-medium">Evidence</th>
                <th className="px-4 py-3.5 font-medium">Date</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ payment, orderNumber, invoiceNumber, customerName, customerEmail }) => (
                <tr key={payment.id}>
                  <td className="px-4 py-4">
                    <p className="font-medium text-white">{payment.transactionId}</p>
                    {invoiceNumber && (
                      <p className="text-xs text-zinc-500">Invoice {invoiceNumber}</p>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    {payment.orderId ? (
                      <Link href={`/admin/orders/${payment.orderId}`} className="text-violet-300 hover:text-violet-200">
                        {orderNumber}
                      </Link>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{customerName ?? "Guest"}</p>
                    <p className="text-xs text-zinc-500">{customerEmail ?? ""}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-200">{formatMoney(payment.amountCents, payment.currency)}</td>
                  <td className="px-4 py-4 capitalize text-zinc-400">{payment.paymentType.replace(/_/g, " ")}</td>
                  <td className="px-4 py-4 text-zinc-400">{payment.paymentReference ?? "—"}</td>
                  <td className="px-4 py-4">
                    {latestEvidence.get(payment.id) ? (
                      <Link
                        href={`/api/payments/evidence/${latestEvidence.get(payment.id)!.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block max-w-[160px] truncate text-violet-300 hover:text-violet-200"
                        title={latestEvidence.get(payment.id)!.fileName}
                      >
                        View receipt
                      </Link>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(payment.paidAt ?? payment.createdAt)}</td>
                  <td className="px-4 py-4"><StatusBadge status={payment.status} /></td>
                  <td className="px-4 py-4">
                    <PaymentActions payment={{ id: payment.id, status: payment.status, transactionId: payment.transactionId }} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager
            page={current}
            total={total}
            basePath="/admin/payments"
            query={{ status: status ?? "", orderId: orderFilter ? String(orderFilter) : "" }}
          />
        </div>
      )}
    </div>
  );
}
