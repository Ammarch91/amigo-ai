import Link from "next/link";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  agents,
  bookings,
  projectGoogleSettings,
  projectWebhooks,
  projects,
} from "@/lib/schema";
import { getSession } from "@/lib/session";
import { EmptyState, PageHeader, StatCard } from "@/components/ui-blocks";
import { Bot, CalendarClock, Mail, PlugZap, Webhook } from "lucide-react";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { getConnection, googleConfigured, hasRequiredGoogleScopes } from "@/lib/google";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Integrations" };

function IntegrationRow({
  label,
  description,
  status,
  muted = false,
}: {
  label: string;
  description: string;
  status: string;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/20 p-3.5 transition hover:border-emerald-500/20">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
            muted ? "bg-zinc-600" : "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]"
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-100">{label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{description}</p>
        </div>
      </div>
      <span
        className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
          muted
            ? "border-white/10 bg-white/[0.03] text-zinc-500"
            : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
        }`}
      >
        {status}
      </span>
    </div>
  );
}

export default async function DashboardIntegrationsPage() {
  const session = await getSession();
  const userId = session!.user.id;

  const [plan, connection, projectRows] = await Promise.all([
    getUserPlan(userId),
    getConnection(userId),
    db
      .select({
        project: projects,
        agentStatus: agents.status,
        agentName: agents.name,
        businessName: agents.businessName,
      })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .where(eq(projects.customerId, userId))
      .orderBy(desc(projects.createdAt)),
  ]);

  const projectIds = projectRows.map((row) => row.project.id);

  const [settingsRows, webhookRows, bookingRows] = projectIds.length
    ? await Promise.all([
        db
          .select()
          .from(projectGoogleSettings)
          .where(inArray(projectGoogleSettings.projectId, projectIds)),
        db
          .select({
            projectId: projectWebhooks.projectId,
            count: sql<string>`count(*)`,
          })
          .from(projectWebhooks)
          .where(inArray(projectWebhooks.projectId, projectIds))
          .groupBy(projectWebhooks.projectId),
        db
          .select({
            projectId: bookings.projectId,
            count: sql<string>`count(*)`,
          })
          .from(bookings)
          .where(and(inArray(bookings.projectId, projectIds), eq(bookings.status, "confirmed")))
          .groupBy(bookings.projectId),
      ])
    : [[], [], []];

  const settingsByProject = new Map(settingsRows.map((row) => [row.projectId, row]));
  const webhooksByProject = new Map(
    webhookRows.map((row) => [row.projectId, Number(row.count)]),
  );
  const bookingsByProject = new Map(
    bookingRows.map((row) => [row.projectId, Number(row.count)]),
  );

  const canCalendar = hasPlanFeature(plan, "calendarBooking");
  const canGmail = hasPlanFeature(plan, "gmailSheets");
  const canWebhooks = hasPlanFeature(plan, "webhooks");

  const bookingEnabledCount = projectRows.filter(
    (row) => canCalendar && settingsByProject.get(row.project.id)?.bookingEnabled,
  ).length;
  const notifyEnabledCount = projectRows.filter(
    (row) => canGmail && settingsByProject.get(row.project.id)?.notifyEnabled,
  ).length;
  const totalWebhooks = Array.from(webhooksByProject.values()).reduce((sum, n) => sum + n, 0);
  const googleReady = googleConfigured();

  return (
    <div>
      <PageHeader
        eyebrow="Build"
        title="Integrations"
        icon={<PlugZap className="h-5 w-5" aria-hidden="true" />}
        description="Connect your Google account and manage calendar booking, lead notifications and webhooks for each assistant."
      />

      {!googleReady ? (
        <p className="mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] px-4 py-3.5 text-sm text-amber-200">
          Google integrations aren&apos;t configured on this server yet. Webhooks are still
          available from each assistant&apos;s Integrations tab.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Google account"
          icon={<Mail className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
          value={
            !connection
              ? "Not connected"
              : hasRequiredGoogleScopes(connection.scope)
                ? "Connected"
                : "Reconnect needed"
          }
          hint={
            connection
              ? `${connection.email} · since ${formatDate(connection.createdAt)}`
              : "Connect from an assistant's Integrations tab"
          }
        />
        <StatCard
          label="Calendar booking"
          icon={<CalendarClock className="h-4 w-4" aria-hidden="true" />}
          tone="mint"
          value={bookingEnabledCount ? `${bookingEnabledCount} active` : "Off"}
          hint={
            canCalendar
              ? "Assistants accepting bookings"
              : "Calendar booking isn't on your plan"
          }
        />
        <StatCard
          label="Lead notifications"
          icon={<Mail className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
          value={notifyEnabledCount ? `${notifyEnabledCount} active` : "Off"}
          hint={
            canGmail
              ? "Assistants notifying by Gmail or Sheets"
              : "Gmail & Sheets aren't on your plan"
          }
        />
        <StatCard
          label="Webhooks"
          icon={<Webhook className="h-4 w-4" aria-hidden="true" />}
          tone="teal"
          value={String(totalWebhooks)}
          hint={canWebhooks ? "Across your assistants" : "Webhooks aren't on your plan"}
        />
      </div>

      <div className="mt-6">
        {projectRows.length === 0 ? (
          <EmptyState
            icon={<PlugZap className="h-5 w-5" aria-hidden="true" />}
            title="No assistants to connect yet"
            description="Create an assistant first, then configure its Google calendar, lead notifications and webhooks from the Integrations tab."
            action={
              <Link
                href="/dashboard/projects"
                className="brand-btn-primary"
              >
                Go to my assistants
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {projectRows.map(({ project, agentStatus, agentName, businessName }) => {
              const settings = settingsByProject.get(project.id);
              const webhookCount = webhooksByProject.get(project.id) ?? 0;
              const bookingCount = bookingsByProject.get(project.id) ?? 0;
              const bookingOn = canCalendar && Boolean(settings?.bookingEnabled);
              const notifyOn = canGmail && Boolean(settings?.notifyEnabled);
              const sheetOn = canGmail && Boolean(settings?.sheetId);

              return (
                <section key={project.id} className="brand-card p-5 transition hover:border-emerald-500/25 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="brand-icon-chip">
                        <Bot className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold text-white">
                            {agentName || project.title}
                          </h2>
                          <AssistantStatusBadge status={agentStatus} />
                        </div>
                        {businessName ? (
                          <p className="mt-1 text-xs text-zinc-500">{businessName}</p>
                        ) : null}
                      </div>
                    </div>
                    <Link
                      href={`/dashboard/projects/${project.id}?tab=integrations`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/20"
                    >
                      Manage integrations
                    </Link>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    <IntegrationRow
                      label="Google Calendar booking"
                      description={
                        bookingOn
                          ? `${bookingCount} confirmed booking${bookingCount === 1 ? "" : "s"} so far`
                          : "Let the assistant schedule meetings on your calendar"
                      }
                      status={
                        !canCalendar ? "Not on your plan" : bookingOn ? "Enabled" : "Off"
                      }
                      muted={!bookingOn}
                    />
                    <IntegrationRow
                      label="Lead notifications"
                      description={
                        notifyOn
                          ? `Emails to ${settings?.notifyEmail || "your account email"}${sheetOn ? " · Google Sheets synced" : ""}`
                          : "Send new leads by Gmail and append them to a Google Sheet"
                      }
                      status={
                        !canGmail
                          ? "Not on your plan"
                          : notifyOn
                            ? sheetOn
                              ? "Gmail + Sheets"
                              : "Gmail"
                            : "Off"
                      }
                      muted={!notifyOn}
                    />
                    <IntegrationRow
                      label="Outbound webhooks"
                      description="Notify your own systems when leads, conversations or bookings happen"
                      status={
                        !canWebhooks
                          ? "Not on your plan"
                          : `${webhookCount} configured`
                      }
                      muted={!canWebhooks || webhookCount === 0}
                    />
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
