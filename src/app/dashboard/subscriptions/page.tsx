import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions, pricingPackages, services } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState, Card } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";

export const metadata = { title: "My subscriptions" };

export default async function MySubscriptionsPage() {
  const session = await getSession();
  const rows = await db
    .select({
      sub: subscriptions,
      packageName: pricingPackages.name,
      serviceTitle: services.title,
    })
    .from(subscriptions)
    .leftJoin(pricingPackages, eq(subscriptions.packageId, pricingPackages.id))
    .leftJoin(services, eq(subscriptions.serviceId, services.id))
    .where(eq(subscriptions.userId, session!.user.id))
    .orderBy(desc(subscriptions.createdAt));

  return (
    <div>
      <PageHeader
        title="My subscriptions"
        description="Recurring service plans. These are manually invoiced each period — they are not automatically charged."
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No subscriptions yet"
          description="Choose a monthly plan when ordering a service and your recurring schedule will appear here."
        />
      ) : (
        <div className="space-y-4">
          {rows.map(({ sub, packageName, serviceTitle }) => (
            <Card key={sub.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {packageName ?? "Recurring plan"}
                  </h2>
                  <p className="mt-0.5 text-sm text-zinc-400">
                    {serviceTitle ?? "BotFlow AI"} · {sub.subscriptionNumber}
                  </p>
                </div>
                <StatusBadge status={sub.status} />
              </div>

              <div className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-zinc-500">Recurring amount</p>
                  <p className="mt-1 text-white">
                    {formatMoney(sub.amountCents, sub.currency)} / {sub.billingInterval}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-zinc-500">Started</p>
                  <p className="mt-1 text-white">{formatDate(sub.startDate)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-zinc-500">Next invoice date</p>
                  <p className="mt-1 text-white">{formatDate(sub.nextBillingDate)}</p>
                </div>
              </div>

              <p className="mt-5 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs text-zinc-500">
                Collection method: manually invoiced via Payoneer. Each period we issue an invoice and payment
                reference, and you pay through Payoneer.
                {sub.cancelledAt ? ` Cancelled on ${formatDate(sub.cancelledAt)}.` : ""}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
