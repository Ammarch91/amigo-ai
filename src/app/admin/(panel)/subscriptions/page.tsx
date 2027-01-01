import { desc, eq, sql } from "drizzle-orm";
import { Repeat, Sparkles } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { subscriptions, pricingPackages, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Subscriptions — Admin" };

export default async function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(subscriptions);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({
      sub: subscriptions,
      customerName: users.name,
      customerEmail: users.email,
      packageName: pricingPackages.name,
    })
    .from(subscriptions)
    .leftJoin(users, eq(subscriptions.userId, users.id))
    .leftJoin(pricingPackages, eq(subscriptions.packageId, pricingPackages.id))
    .orderBy(desc(subscriptions.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Subscriptions"
        icon={<Repeat className="h-5 w-5" aria-hidden="true" />}
        description="Recurring subscription schedules. Collection is automatic through Stripe using each customer's saved card."
      />

      <div className="brand-card mb-6 flex items-start gap-3 border-emerald-500/25 p-5 text-sm text-zinc-300">
        <span className="brand-icon-chip h-9 w-9 rounded-xl">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="leading-relaxed">
          <strong className="text-white">Collection mode: automatic Stripe billing.</strong> Subscriptions start with a
          14-day trial, then charge the saved card each period automatically. Status and payments are synced from
          Stripe webhooks.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Repeat className="h-5 w-5" aria-hidden="true" />}
          title="No subscriptions yet"
          description="Create a recurring schedule from a paid recurring order to start tracking billing."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Subscription</th>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Package</th>
                <th className="px-4 py-3.5 font-medium">Amount</th>
                <th className="px-4 py-3.5 font-medium">Start</th>
                <th className="px-4 py-3.5 font-medium">Next billing</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map(({ sub, customerName, customerEmail, packageName }) => (
                <tr key={sub.id} className="transition hover:bg-white/[0.025]">
                  <td className="px-4 py-4 font-medium text-white">{sub.subscriptionNumber}</td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{customerName ?? "Customer"}</p>
                    <p className="text-xs text-zinc-500">{customerEmail}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-300">{packageName ?? "Custom"}</td>
                  <td className="px-4 py-4 text-zinc-200">
                    {formatMoney(sub.amountCents, sub.currency)} / {sub.billingInterval}
                    <p className="text-xs text-zinc-500">
                      {sub.stripeSubscriptionId
                        ? `Stripe${sub.paymentMethodLast4 ? ` · ${sub.paymentMethodBrand ?? "Card"} •••• ${sub.paymentMethodLast4}` : ""}`
                        : "Not linked to Stripe"}
                    </p>
                  </td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(sub.startDate)}</td>
                  <td className="px-4 py-4 text-zinc-400">
                    {formatDate(sub.nextBillingDate)}
                    {sub.status === "trialing" && sub.accessEndsAt ? (
                      <p className="text-xs text-emerald-300">Trial ends {formatDate(sub.accessEndsAt)}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4"><StatusBadge status={sub.status} /></td>
                  <td className="px-4 py-4">
                    <Link
                      href={`/admin/customers/${sub.userId}`}
                      className="text-xs text-emerald-300 transition hover:text-emerald-200"
                    >
                      Manage on customer →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/subscriptions" />
        </div>
      )}
    </div>
  );
}
