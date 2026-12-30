import { desc, eq, sql } from "drizzle-orm";
import { CreditCard, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { payments } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Payments" };

export default async function MyPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const page = parsePage(params.page);
  const where = eq(payments.userId, session!.user.id);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(payments).where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({ payment: payments })
    .from(payments)
    .where(where)
    .orderBy(desc(payments.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Payments"
        icon={<Wallet className="h-5 w-5" aria-hidden="true" />}
        description="Payment requests and verified payments on your account."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
          title="No payments yet"
          description="When we issue a payment request for your subscription it will appear here."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Reference</th>
                  <th className="px-5 py-3.5 font-medium">Type</th>
                  <th className="px-5 py-3.5 font-medium">Amount</th>
                  <th className="px-5 py-3.5 font-medium">Date</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map(({ payment }) => (
                  <tr key={payment.id} className="transition hover:bg-white/[0.025]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-200">
                          <CreditCard className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-medium text-white">{payment.transactionId}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 capitalize text-zinc-300">
                      {payment.paymentType.replace(/_/g, " ")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 tabular-nums text-zinc-200">
                      {formatMoney(payment.amountCents, payment.currency)}
                    </td>
                    <td className="px-5 py-4 text-zinc-400">
                      {formatDate(payment.paidAt ?? payment.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={payment.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={current} total={total} basePath="/dashboard/payments" />
        </div>
      )}
    </div>
  );
}
