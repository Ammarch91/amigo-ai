import Link from "next/link";
import { Bot, Repeat, UserRound, Wallet } from "lucide-react";
import { notFound } from "next/navigation";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  agents,
  bookings,
  customerProfiles,
  googleConnections,
  payments,
  projectGoogleSettings,
  projectWebhooks,
  projects,
  projectWorkflows,
  subscriptions,
  user as users,
} from "@/lib/schema";
import {
  BackLink,
  PageHeader,
  SectionHeader,
  StatusBadge,
  Card,
  StatCard,
} from "@/components/ui-blocks";
import { CustomerNotesForm } from "@/components/admin/customer-notes-form";
import { AccountManagerForm } from "@/components/admin/account-manager-form";
import { SubscriptionActions } from "@/components/admin/subscription-actions";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { formatMoney, formatDate } from "@/lib/format";

export const metadata = { title: "Customer — Admin" };

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  const customer = rows[0];
  if (!customer) notFound();

  const [profileRows, paymentRows, projectRows, subRows] = await Promise.all([
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, id)).limit(1),
    db.select().from(payments).where(eq(payments.userId, id)).orderBy(desc(payments.createdAt)),
    db
      .select({ project: projects, agentStatus: agents.status })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .where(eq(projects.customerId, id))
      .orderBy(desc(projects.createdAt)),
    db.select().from(subscriptions).where(eq(subscriptions.userId, id)).orderBy(desc(subscriptions.createdAt)),
  ]);
  const profile = profileRows[0];
  const collected = paymentRows
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amountCents, 0);

  const projectIds = projectRows.map(({ project }) => project.id);
  const [
    googleRows,
    googleSettingRows,
    webhookCountRows,
    workflowCountRows,
    bookingCountRows,
  ] = await Promise.all([
    db.select().from(googleConnections).where(eq(googleConnections.userId, id)).limit(1),
    projectIds.length
      ? db
          .select()
          .from(projectGoogleSettings)
          .where(inArray(projectGoogleSettings.projectId, projectIds))
      : [],
    projectIds.length
      ? db
          .select({ projectId: projectWebhooks.projectId, count: sql<string>`count(*)` })
          .from(projectWebhooks)
          .where(inArray(projectWebhooks.projectId, projectIds))
          .groupBy(projectWebhooks.projectId)
      : [],
    projectIds.length
      ? db
          .select({ projectId: projectWorkflows.projectId, count: sql<string>`count(*)` })
          .from(projectWorkflows)
          .where(inArray(projectWorkflows.projectId, projectIds))
          .groupBy(projectWorkflows.projectId)
      : [],
    projectIds.length
      ? db
          .select({ projectId: bookings.projectId, count: sql<string>`count(*)` })
          .from(bookings)
          .where(and(inArray(bookings.projectId, projectIds), eq(bookings.status, "confirmed")))
          .groupBy(bookings.projectId)
      : [],
  ]);
  const googleConnection = googleRows[0];
  const googleSettingsByProject = new Map(
    googleSettingRows.map((row) => [row.projectId, row]),
  );
  const webhookCountByProject = new Map(
    webhookCountRows.map((row) => [row.projectId, Number(row.count)]),
  );
  const workflowCountByProject = new Map(
    workflowCountRows.map((row) => [row.projectId, Number(row.count)]),
  );
  const bookingCountByProject = new Map(
    bookingCountRows.map((row) => [row.projectId, Number(row.count)]),
  );

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/admin/customers">Back to customers</BackLink>
      </div>
      <PageHeader
        eyebrow="Customer"
        title={customer.name}
        icon={<UserRound className="h-5 w-5" aria-hidden="true" />}
        description={`${customer.email} · joined ${formatDate(customer.createdAt)}`}
        action={<StatusBadge status={profile?.accountStatus ?? "active"} />}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Assistants"
          value={String(projectRows.length)}
          icon={<Bot className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
        />
        <StatCard
          label="Subscriptions"
          value={String(subRows.length)}
          icon={<Repeat className="h-4 w-4" aria-hidden="true" />}
          tone="fuchsia"
        />
        <StatCard
          label="Verified revenue"
          value={formatMoney(collected)}
          icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
      </div>

      {subRows.length > 0 && (
        <div className="mt-8 space-y-3">
          <SectionHeader title="Subscriptions" />
          {subRows.map((sub) => (
            <Card key={sub.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-white">{sub.subscriptionNumber}</p>
                    <StatusBadge status={sub.status} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {formatMoney(sub.amountCents, sub.currency)} / {sub.billingInterval}
                    {" · "}
                    {sub.stripeSubscriptionId
                      ? `Stripe${sub.paymentMethodLast4 ? ` · ${sub.paymentMethodBrand ?? "Card"} •••• ${sub.paymentMethodLast4}` : ""}`
                      : "Not linked to Stripe"}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Started {formatDate(sub.startDate)} ·{" "}
                    {sub.status === "trialing" && sub.accessEndsAt
                      ? `Trial ends ${formatDate(sub.accessEndsAt)}`
                      : `Next billing ${formatDate(sub.nextBillingDate)}`}
                  </p>
                </div>
              </div>
              <div className="mt-3 border-t border-white/5 pt-3">
                <SubscriptionActions
                  subscriptionId={sub.id}
                  status={sub.status}
                  stripeManaged={Boolean(sub.stripeSubscriptionId)}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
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
          <AccountManagerForm
            userId={customer.id}
            manager={{
              accountManagerName: profile?.accountManagerName ?? "",
              accountManagerEmail: profile?.accountManagerEmail ?? "",
              accountManagerPhone: profile?.accountManagerPhone ?? "",
              accountManagerNote: profile?.accountManagerNote ?? "",
            }}
          />

          <Card>
            <SectionHeader title="Integrations" />
            <p className="text-xs text-zinc-500">Google account</p>
            <p className="mt-0.5 text-sm text-zinc-200">
              {googleConnection
                ? googleConnection.email || "Connected"
                : "Not connected"}
            </p>
            <div className="mt-4 space-y-3">
              {projectRows.map(({ project: p }) => {
                const settings = googleSettingsByProject.get(p.id);
                const bookingOn = Boolean(settings?.bookingEnabled);
                const notifyOn = Boolean(settings?.notifyEnabled);
                const sheetOn = Boolean(settings?.sheetId);
                const bookingsCount = bookingCountByProject.get(p.id) ?? 0;
                const webhooksCount = webhookCountByProject.get(p.id) ?? 0;
                const workflowsCount = workflowCountByProject.get(p.id) ?? 0;
                return (
                  <div key={p.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                    <Link
                      href={`/admin/projects/${p.id}`}
                      className="text-sm font-medium text-white hover:text-violet-200"
                    >
                      {p.title}
                    </Link>
                    <dl className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">Calendar booking</dt>
                        <dd className={bookingOn ? "text-emerald-300" : "text-zinc-400"}>
                          {bookingOn
                            ? `Enabled · ${bookingsCount} booking${bookingsCount === 1 ? "" : "s"}`
                            : "Off"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">Lead notifications</dt>
                        <dd className={notifyOn ? "text-emerald-300" : "text-zinc-400"}>
                          {notifyOn
                            ? sheetOn
                              ? "Gmail + Sheets"
                              : "Gmail"
                            : "Off"}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">Webhooks</dt>
                        <dd className={webhooksCount > 0 ? "text-zinc-200" : "text-zinc-400"}>
                          {webhooksCount} configured
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-zinc-500">Workflows</dt>
                        <dd className={workflowsCount > 0 ? "text-zinc-200" : "text-zinc-400"}>
                          {workflowsCount} configured
                        </dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
              {projectRows.length === 0 && (
                <p className="text-sm text-zinc-500">No assistants yet.</p>
              )}
            </div>
          </Card>

          <Card>
            <SectionHeader title="Payments" />
            <ul className="space-y-2 text-sm">
              {paymentRows.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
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
            <SectionHeader title="Assistants" />
            <ul className="space-y-2 text-sm">
              {projectRows.map(({ project: p, agentStatus }) => (
                <li key={p.id}>
                  <Link href={`/admin/projects/${p.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 transition hover:border-violet-500/40 hover:bg-white/[0.04]">
                    <span className="text-white">{p.title}</span>
                    <AssistantStatusBadge status={agentStatus} />
                  </Link>
                </li>
              ))}
              {projectRows.length === 0 && <li className="text-zinc-500">No assistants yet.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
