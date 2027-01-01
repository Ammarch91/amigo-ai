import { and, desc, eq, sql } from "drizzle-orm";
import { CheckCircle2, Clock, RotateCcw, Wallet, XCircle } from "lucide-react";
import { db } from "@/lib/db";
import { payments, invoices, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PaymentActions } from "@/components/admin/payment-actions";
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

  const rows = await db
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
    .offset((current - 1) * PAGE_SIZE);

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
        eyebrow="Billing"
        title="Payments"
        icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
        description="Subscription payments collected through Stripe. Paid payments count toward revenue; pending, failed and refunded payments are excluded."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary.map((card) => {
          const meta =
            card.label === "Paid"
              ? { icon: CheckCircle2, tone: "border-emerald-500/20 bg-emerald-500/10 text-emerald-200" }
              : card.label === "Pending"
                ? { icon: Clock, tone: "border-amber-500/20 bg-amber-500/10 text-amber-200" }
                : card.label === "Refunded"
                  ? { icon: RotateCcw, tone: "border-sky-500/20 bg-sky-500/10 text-sky-200" }
                  : { icon: XCircle, tone: "border-red-500/20 bg-red-500/10 text-red-200" };
          const Icon = meta.icon;
          return (
            <div key={card.label} className="brand-card p-4 transition hover:-translate-y-0.5 hover:border-emerald-500/30">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500">{card.label}</p>
                <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${meta.tone}`}>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-1.5 text-xl font-semibold tabular-nums text-white">{formatMoney(card.amount)}</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {card.count} payment{card.count === 1 ? "" : "s"}
              </p>
            </div>
          );
        })}
      </div>

      <form className="brand-card mb-5 flex flex-wrap items-center gap-3 p-4" action="/admin/payments">
        <label htmlFor="admin-payment-status" className="sr-only">
          Filter by status
        </label>
        <select
          id="admin-payment-status"
          name="status"
          defaultValue={status ?? ""}
          className="brand-input w-full sm:w-[200px]"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button type="submit" className="brand-btn-primary">
          Filter
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
          title="No payments yet"
          description="Subscription payments from Stripe and recorded payments appear here."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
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
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map(({ payment, invoiceNumber, customerName, customerEmail }) => (
                <tr key={payment.id} className="transition hover:bg-white/[0.025]">
                  <td className="px-4 py-4">
                    <p className="font-medium text-white">{payment.transactionId}</p>
                    {invoiceNumber && (
                      <p className="text-xs text-zinc-500">Invoice {invoiceNumber}</p>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{customerName ?? "Account removed"}</p>
                    <p className="text-xs text-zinc-500">{customerEmail ?? ""}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 tabular-nums text-zinc-200">{formatMoney(payment.amountCents, payment.currency)}</td>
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
