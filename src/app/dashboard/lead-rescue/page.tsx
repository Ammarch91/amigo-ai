import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import {
  ArrowRight,
  CalendarCheck,
  Inbox,
  Lock,
  MailCheck,
  MailWarning,
  Send,
  Sparkles,
  UsersRound,
  Zap,
} from "lucide-react";
import { db } from "@/lib/db";
import {
  agents,
  leadRescueEnrollments,
  leadRescueMessages,
  leads,
  projects,
} from "@/lib/schema";
import { getSession } from "@/lib/session";
import { EmptyState, PageHeader, SectionHeader, StatCard } from "@/components/ui-blocks";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import {
  campaignFromRow,
  getCampaign,
  getRescueUsage,
  replyDetectionStatus,
} from "@/lib/lead-rescue";
import { getConnection } from "@/lib/google";
import { getSettings } from "@/lib/settings";
import { CampaignForm } from "@/components/lead-rescue/campaign-form";
import { RescueTable, type RescueRow } from "@/components/lead-rescue/rescue-table";

export const metadata = { title: "Lead Rescue" };

const RECOVERED_REASONS = ["booked", "replied", "converted"];

export default async function LeadRescuePage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");
  const userId = session.user.id;

  const plan = await getUserPlan(userId);
  const header = (
    <PageHeader
      eyebrow="Audience"
      title="Lead Rescue"
      icon={<Send className="h-5 w-5" aria-hidden="true" />}
      description="Automatically follow up with leads who chatted with your assistant but never booked — with AI-written emails that stop the moment they convert."
      action={
        <Link href="/dashboard/leads" className="brand-btn-secondary">
          View leads
        </Link>
      }
    />
  );

  if (!hasPlanFeature(plan, "leadRescue")) {
    return (
      <div>
        {header}
        <div className="brand-panel relative overflow-hidden p-8 sm:p-10">
          <div
            className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-fuchsia-500/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative max-w-2xl">
            <span className="brand-icon-chip h-12 w-12 rounded-2xl">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="brand-eyebrow mt-5">Growth plan</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
              Recover leads on autopilot
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Lead Rescue follows up with visitors who shared their details but never booked. It
              writes personalised emails from your business info, on a schedule you control, and
              stops instantly when a lead books, replies or unsubscribes.
            </p>
            <ul className="mt-6 grid gap-2.5 text-sm text-zinc-300 sm:grid-cols-2">
              {[
                "24h → 3d → 7d follow-up sequence",
                "AI copy grounded in your business info",
                "Stops on booking, reply or unsubscribe",
                "Daily send limits and send windows",
                "Every email and status tracked",
                "Monthly recovered-lead reporting",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <Link href="/dashboard/plan" className="brand-btn-primary mt-7">
              See plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const projectRows = await db
    .select({ id: projects.id, title: projects.title, agentName: agents.name })
    .from(projects)
    .leftJoin(agents, eq(agents.projectId, projects.id))
    .where(eq(projects.customerId, userId))
    .orderBy(asc(projects.id));

  if (projectRows.length === 0) {
    return (
      <div>
        {header}
        <EmptyState
          icon={<Send className="h-5 w-5" aria-hidden="true" />}
          title="No assistants yet"
          description="Create and publish an assistant first. Once it captures leads, Lead Rescue can follow up with them automatically."
          action={
            <Link href="/dashboard/projects" className="brand-btn-primary">
              Create an assistant
            </Link>
          }
        />
      </div>
    );
  }

  const params = await searchParams;
  const selected =
    projectRows.find((project) => String(project.id) === params.project) ?? projectRows[0];

  const sinceSql = sql`now() - interval '30 days'`;

  const [
    campaignRow,
    usage,
    leadCountRow,
    connection,
    emailSettings,
    activeRow,
    sentRow,
    loggedRow,
    recoveredRow,
    completedRow,
    enrollmentRows,
  ] = await Promise.all([
    getCampaign(selected.id),
    getRescueUsage(selected.id),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leads)
      .where(eq(leads.projectId, selected.id)),
    getConnection(userId),
    getSettings(),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leadRescueEnrollments)
      .innerJoin(projects, eq(leadRescueEnrollments.projectId, projects.id))
      .where(and(eq(projects.customerId, userId), eq(leadRescueEnrollments.status, "active"))),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leadRescueMessages)
      .innerJoin(projects, eq(leadRescueMessages.projectId, projects.id))
      .where(
        and(
          eq(projects.customerId, userId),
          eq(leadRescueMessages.status, "sent"),
          gte(leadRescueMessages.sentAt, sinceSql),
        ),
      ),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leadRescueMessages)
      .innerJoin(projects, eq(leadRescueMessages.projectId, projects.id))
      .where(
        and(
          eq(projects.customerId, userId),
          eq(leadRescueMessages.status, "simulated"),
          gte(leadRescueMessages.sentAt, sinceSql),
        ),
      ),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leadRescueEnrollments)
      .innerJoin(projects, eq(leadRescueEnrollments.projectId, projects.id))
      .where(
        and(
          eq(projects.customerId, userId),
          inArray(leadRescueEnrollments.stopReason, RECOVERED_REASONS),
        ),
      ),
    db
      .select({ count: sql<string>`count(*)` })
      .from(leadRescueEnrollments)
      .innerJoin(projects, eq(leadRescueEnrollments.projectId, projects.id))
      .where(
        and(
          eq(projects.customerId, userId),
          eq(leadRescueEnrollments.status, "completed"),
        ),
      ),
    db
      .select({
        enrollment: leadRescueEnrollments,
        leadName: leads.name,
        leadEmail: leads.email,
        projectTitle: projects.title,
        agentName: agents.name,
      })
      .from(leadRescueEnrollments)
      .innerJoin(leads, eq(leadRescueEnrollments.leadId, leads.id))
      .innerJoin(projects, eq(leadRescueEnrollments.projectId, projects.id))
      .leftJoin(agents, eq(leads.agentId, agents.id))
      .where(
        and(
          eq(projects.customerId, userId),
          eq(leadRescueEnrollments.projectId, selected.id),
        ),
      )
      .orderBy(desc(leadRescueEnrollments.createdAt))
      .limit(50),
  ]);

  const enrollmentIds = enrollmentRows.map((row) => row.enrollment.id);
  const countRows = enrollmentIds.length
    ? await db
        .select({
          enrollmentId: leadRescueMessages.enrollmentId,
          status: leadRescueMessages.status,
          count: sql<string>`count(*)`,
        })
        .from(leadRescueMessages)
        .where(inArray(leadRescueMessages.enrollmentId, enrollmentIds))
        .groupBy(leadRescueMessages.enrollmentId, leadRescueMessages.status)
    : [];

  const sentCounts = new Map<number, number>();
  const simulatedCounts = new Map<number, number>();
  for (const row of countRows) {
    const count = Number(row.count);
    if (row.status === "sent") sentCounts.set(row.enrollmentId, count);
    if (row.status === "simulated") simulatedCounts.set(row.enrollmentId, count);
  }

  const campaign = campaignFromRow(campaignRow);
  const stepCount = campaign.steps.length;

  const rows: RescueRow[] = enrollmentRows.map(({ enrollment, leadName, leadEmail, projectTitle, agentName }) => ({
    id: enrollment.id,
    leadId: enrollment.leadId,
    leadName,
    leadEmail,
    projectTitle,
    agentName,
    status: enrollment.status,
    stopReason: enrollment.stopReason,
    stepIndex: enrollment.stepIndex,
    stepCount,
    nextSendAt: enrollment.nextSendAt?.toISOString() ?? null,
    lastSentAt: enrollment.lastSentAt?.toISOString() ?? null,
    sentCount: sentCounts.get(enrollment.id) ?? 0,
    simulatedCount: simulatedCounts.get(enrollment.id) ?? 0,
  }));

  const gmailReady =
    hasPlanFeature(plan, "gmailSheets") && Boolean(connection?.scope.includes("gmail.send"));
  const provider = (
    process.env.EMAIL_PROVIDER?.toLowerCase() ||
    emailSettings.emailNotifications.provider ||
    ""
  ).toLowerCase();
  const resendReady =
    emailSettings.emailNotifications.enabled &&
    provider === "resend" &&
    Boolean(process.env.RESEND_API_KEY);
  const deliveryReady = gmailReady || resendReady;
  const replyDetection = replyDetectionStatus();

  const active = Number(activeRow[0]?.count ?? 0);
  const sent30 = Number(sentRow[0]?.count ?? 0);
  const logged30 = Number(loggedRow[0]?.count ?? 0);
  const recovered = Number(recoveredRow[0]?.count ?? 0);
  const completed = Number(completedRow[0]?.count ?? 0);
  const leadCount = Number(leadCountRow[0]?.count ?? 0);

  return (
    <div>
      {header}

      {!deliveryReady ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3">
          <p className="flex items-start gap-2.5 text-sm text-amber-200">
            <MailWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Email delivery isn&apos;t connected. Follow-ups will be logged, not delivered, until
              you connect Gmail or an email provider.
            </span>
          </p>
          <Link href="/dashboard/integrations" className="brand-btn-secondary py-2 text-xs">
            Connect email
          </Link>
        </div>
      ) : null}

      {campaign.enabled && logged30 > 0 ? (
        <p className="mb-5 rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] px-4 py-3 text-xs text-amber-200/90">
          {logged30.toLocaleString()} follow-up{logged30 === 1 ? "" : "s"} in the last 30 days were
          logged only. Connect an email provider to actually deliver them.
        </p>
      ) : null}

      {replyDetection.ready ? (
        <p className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] px-4 py-3 text-xs text-emerald-200/90">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Reply detection is on. When a lead replies to a follow-up, their sequence stops
            automatically and counts as recovered. Replies arrive at{" "}
            <span className="text-emerald-100">reply+…@{replyDetection.inboundDomain}</span>.
          </span>
        </p>
      ) : (
        <div className="mb-5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <p className="flex items-start gap-2.5 text-xs text-zinc-400">
            <Inbox className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            <span>
              <span className="text-zinc-300">Reply detection is off.</span> Follow-ups still send,
              but a lead&apos;s reply won&apos;t stop the sequence on its own. Forward inbound email
              to <span className="text-zinc-300">/api/webhooks/lead-rescue/reply</span> and set{" "}
              <span className="text-zinc-300">LEAD_RESCUE_INBOUND_DOMAIN</span> plus{" "}
              <span className="text-zinc-300">LEAD_RESCUE_WEBHOOK_SECRET</span> to close the loop.
            </span>
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active sequences"
          value={active.toLocaleString()}
          hint="Leads currently being followed up"
          icon={<Zap className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
        />
        <StatCard
          label="Emails sent"
          value={sent30.toLocaleString()}
          hint="Delivered in the last 30 days"
          icon={<MailCheck className="h-4 w-4" aria-hidden="true" />}
          tone="fuchsia"
        />
        <StatCard
          label="Recovered leads"
          value={recovered.toLocaleString()}
          hint="Booked, replied or converted"
          icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="Completed sequences"
          value={completed.toLocaleString()}
          hint="Finished all follow-ups"
          icon={<UsersRound className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
      </div>

      <section className="mt-8">
        <SectionHeader
          title="Campaign settings"
          description="Configure each assistant, then switch autopilot on."
          action={
            <form method="get" action="/dashboard/lead-rescue" className="flex items-end gap-2">
              <div>
                <label
                  htmlFor="rescue-project"
                  className="mb-1.5 block text-[11px] uppercase tracking-[0.12em] text-zinc-500"
                >
                  Assistant
                </label>
                <select
                  id="rescue-project"
                  name="project"
                  defaultValue={String(selected.id)}
                  className="brand-input w-[200px] py-2"
                >
                  {projectRows.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.agentName || project.title}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="brand-btn-secondary py-2">
                Load
              </button>
            </form>
          }
        />

        <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500">
          <span>
            Lead Rescue usage:{" "}
            <span className="text-zinc-300">
              {usage.limit === null
                ? `${usage.used} this month · unlimited`
                : `${usage.used} of ${usage.limit} leads this month`}
            </span>
          </span>
          <span>
            {campaign.enabled ? (
              <span className="text-emerald-300">Autopilot on</span>
            ) : (
              <span className="text-zinc-400">Autopilot off</span>
            )}
          </span>
          <span>
            Sequence:{" "}
            <span className="text-zinc-300">
              {campaign.steps.map((step) => `${step.hours}h`).join(" → ")}
            </span>
          </span>
        </div>

        <div className="brand-card p-6">
          <CampaignForm
            projectId={selected.id}
            initial={campaign}
            canPreview={leadCount > 0}
            deliveryReady={deliveryReady}
          />
        </div>
      </section>

      <section className="mt-8">
        <SectionHeader
          title="Follow-up sequences"
          description={`Latest sequences for ${selected.agentName || selected.title}.`}
        />
        {rows.length === 0 ? (
          <EmptyState
            icon={<Send className="h-5 w-5" aria-hidden="true" />}
            title="No follow-up sequences yet"
            description={
              campaign.enabled
                ? "New leads captured by this assistant will be enrolled automatically. You can also send the next email manually from here."
                : "Turn autopilot on above to start following up with new leads automatically."
            }
          />
        ) : (
          <RescueTable rows={rows} />
        )}
      </section>
    </div>
  );
}
