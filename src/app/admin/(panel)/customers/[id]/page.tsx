import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  customerProfiles,
  orders,
  payments,
  projects,
  subscriptions,
  user as users,
} from "@/lib/schema";
import { PageHeader, StatusBadge, Card, StatCard } from "@/components/ui-blocks";
import { CustomerNotesForm } from "@/components/admin/customer-notes-form";
import { formatMoney, formatDate } from "@/lib/format";

export const metadata = { title: "Customer — Admin" };

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  const customer = rows[0];
  if (!customer) notFound();

  const [profileRows, orderRows, paymentRows, projectRows, subRows] = await Promise.all([
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, id)).limit(1),
    db.select().from(orders).where(eq(orders.userId, id)).orderBy(desc(orders.createdAt)),
    db.select().from(payments).where(eq(payments.userId, id)).orderBy(desc(payments.createdAt)),
    db.select().from(projects).where(eq(projects.customerId, id)).orderBy(desc(projects.createdAt)),
    db.select().from(subscriptions).where(eq(subscriptions.userId, id)).orderBy(desc(subscriptions.createdAt)),
  ]);
  const profile = profileRows[0];
  const collected = paymentRows
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amountCents, 0);

  return (
    <div>
      <Link href="/admin/customers" className="text-sm text-violet-300 hover:text-violet-200">← Back to customers</Link>
      <div className="mt-4">
        <PageHeader
          title={customer.name}
          description={`${customer.email} · joined ${formatDate(customer.createdAt)}`}
          action={<StatusBadge status={profile?.accountStatus ?? "active"} />}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Orders" value={String(orderRows.length)} />
        <StatCard label="Projects" value={String(projectRows.length)} />
        <StatCard label="Subscriptions" value={String(subRows.length)} />
        <StatCard label="Verified revenue" value={formatMoney(collected)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <CustomerNotesForm
          userId={customer.id}
          profile={{
            businessName: profile?.businessName ?? "",
            country: profile?.country ?? "",
            websiteUrl: profile?.websiteUrl ?? "",
            phone: profile?.phone ?? "",
            internalNotes: profile?.internalNotes ?? "",
            accountStatus: profile?.accountStatus ?? "active",
          }}
        />

        <div className="space-y-6">
          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Orders</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {orderRows.map((order) => (
                <li key={order.id}>
                  <Link href={`/admin/orders/${order.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3 transition hover:border-violet-500/40">
                    <span className="text-white">{order.orderNumber}</span>
                    <span className="flex items-center gap-2 text-zinc-400">
                      {formatDate(order.createdAt)} <StatusBadge status={order.status} />
                    </span>
                  </Link>
                </li>
              ))}
              {orderRows.length === 0 && <li className="text-zinc-500">No orders.</li>}
            </ul>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payments</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {paymentRows.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
                  <span className="text-zinc-300">{p.transactionId}</span>
                  <span className="flex items-center gap-2 text-zinc-200">
                    {formatMoney(p.amountCents, p.currency)} <StatusBadge status={p.status} />
                  </span>
                </li>
              ))}
              {paymentRows.length === 0 && <li className="text-zinc-500">No payments.</li>}
            </ul>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Projects</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {projectRows.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/projects/${p.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3 transition hover:border-violet-500/40">
                    <span className="text-white">{p.title}</span>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
              {projectRows.length === 0 && <li className="text-zinc-500">No projects.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
