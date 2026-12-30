import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { payments, invoices, user as users } from "@/lib/schema";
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
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status && STATUSES.includes(params.status) ? params.status : null;

  const conditions = [];
  if (status) conditions.push(eq(payments.status, status));

  const page = parsePage(params.page);
  const where = conditions.length ? and(...conditions) : undefined;
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(payments).where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const [rows, invoiceOptions] = await Promise.all([
    db
      .select({
        payment: payments,
        invoiceNumber: invoices.invoiceNumber,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(payments)
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .leftJoin(users, eq(payments.userId, users.id))
      .where(where)
      .orderBy(desc(payments.createdAt))
      .limit(PAGE_SIZE)
      .offset((current - 1) * PAGE_SIZE),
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
  const totalsByStatus = new Map(
    totals.map((row) => [
      row.status,
      { amount: Number(row.total ?? 0), count: Number(row.count ?? 0) },
    ]),
  );
  const summary = [
    { label: "Paid", statuses: ["paid"] },
    { label: "Pending", statuses: ["pending", "awaiting_verification", "processing"] },
    { label: "Refunded", statuses: ["refunded", "partially_refunded"] },
    { label: "Failed", statuses: ["failed"] },
  ].map(({ label, statuses }) => {
    let amount = 0;
    let count = 0;
    for (const statusKey of statuses) {
      const entry = totalsByStatus.get(statusKey);
      if (!entry) continue;
      amount += entry.amount;
      count += entry.count;
    }
    return { label, amount, count };
  });

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Payment requests and verified payments. Review submitted receipts before verifying. Unverified payments are never counted as revenue."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary.map((card) => (
          <div key={card.label} className="brand-card p-4">
            <p className="text-xs uppercase tracking-wider text-zinc-500">{card.label}</p>
            <p className="mt-1.5 text-xl font-semibold text-white">{formatMoney(card.amount)}</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {card.count} payment{card.count === 1 ? "" : "s"}
            </p>
          </div>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-3" action="/admin/payments">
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

        <RecordPaymentForm
          orders={[]}
          invoices={invoiceOptions.map((i) => ({ id: i.id, label: i.invoiceNumber }))}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No payments yet"
          description="Subscription payments from Stripe and recorded payments appear here."
        />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Transaction</th>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Amount</th>
                <th className="px-4 py-3.5 font-medium">Type</th>
                <th className="px-4 py-3.5 font-medium">Reference</th>
                <th className="px-4 py-3.5 font-medium">Date</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ payment, invoiceNumber, customerName, customerEmail }) => (
                <tr key={payment.id}>
                  <td className="px-4 py-4">
                    <p className="font-medium text-white">{payment.transactionId}</p>
                    {invoiceNumber && (
                      <p className="text-xs text-zinc-500">Invoice {invoiceNumber}</p>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{customerName ?? "Guest"}</p>
                    <p className="text-xs text-zinc-500">{customerEmail ?? ""}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-200">{formatMoney(payment.amountCents, payment.currency)}</td>
                  <td className="px-4 py-4 capitalize text-zinc-400">{payment.paymentType.replace(/_/g, " ")}</td>
                  <td className="px-4 py-4 text-zinc-400">{payment.paymentReference ?? "—"}</td>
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
            query={{ status: status ?? "" }}
          />
        </div>
      )}
    </div>
  );
}
