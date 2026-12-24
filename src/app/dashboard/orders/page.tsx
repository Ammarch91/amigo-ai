import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders, services, pricingPackages } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";

export const metadata = { title: "My orders" };

export default async function MyOrdersPage() {
  const session = await getSession();
  const rows = await db
    .select({
      order: orders,
      serviceTitle: services.title,
      packageName: pricingPackages.name,
    })
    .from(orders)
    .leftJoin(services, eq(orders.serviceId, services.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .where(eq(orders.userId, session!.user.id))
    .orderBy(desc(orders.createdAt));

  return (
    <div>
      <PageHeader title="My orders" description="Every order you have placed with BotFlow AI." />

      {rows.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Place an order and it will appear here with its status and payment history."
          action={
            <Link
              href="/order"
              className="inline-flex rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
            >
              Order a service
            </Link>
          }
        />
      ) : (
        <div className="brand-card overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Order</th>
                <th className="px-5 py-3.5 font-medium">Service</th>
                <th className="px-5 py-3.5 font-medium">Package</th>
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Amount</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ order, serviceTitle, packageName }) => (
                <tr key={order.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <Link
                      href={`/dashboard/orders/${order.orderNumber}`}
                      className="font-medium text-violet-300 hover:text-violet-200"
                    >
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-zinc-300">{serviceTitle ?? "Custom"}</td>
                  <td className="px-5 py-4 text-zinc-300">{packageName ?? "Custom quote"}</td>
                  <td className="px-5 py-4 text-zinc-400">{formatDate(order.createdAt)}</td>
                  <td className="px-5 py-4 text-zinc-200">
                    {order.paymentType === "custom_quote"
                      ? "Pending quote"
                      : formatMoney(order.setupAmountCents, order.currency)}
                    {order.recurringAmountCents > 0 && (
                      <span className="block text-xs text-zinc-500">
                        + {formatMoney(order.recurringAmountCents, order.currency)}/{order.billingInterval}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={order.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
