import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  Bot,
  CalendarClock,
  ClipboardList,
  Mail,
  MessageSquare,
  Phone,
  UserRound,
} from "lucide-react";
import { db } from "@/lib/db";
import { agents, leads, projects, user as users } from "@/lib/schema";
import { BackLink, PageHeader, SectionHeader, StatusBadge } from "@/components/ui-blocks";
import { LeadStatusForm } from "@/components/leads/lead-status-form";
import { LeadTranscript } from "@/components/leads/lead-transcript";
import { LeadBookings } from "@/components/leads/lead-bookings";
import { listBookingsForLead } from "@/lib/google";
import type { LeadTranscriptMessage } from "@/lib/leads";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Lead — Admin" };

export default async function AdminLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const leadId = Number(id);
  if (!Number.isFinite(leadId)) notFound();

  const rows = await db
    .select({
      lead: leads,
      projectTitle: projects.title,
      projectId: projects.id,
      customerId: projects.customerId,
      customerName: users.name,
      customerEmail: users.email,
      agentName: agents.name,
    })
    .from(leads)
    .leftJoin(projects, eq(leads.projectId, projects.id))
    .leftJoin(agents, eq(leads.agentId, agents.id))
    .leftJoin(users, eq(projects.customerId, users.id))
    .where(eq(leads.id, leadId))
    .limit(1);

  const row = rows[0];
  if (!row) notFound();
  const { lead } = row;
  const leadBookings = await listBookingsForLead(lead.id);

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/admin/leads">Back to leads</BackLink>
      </div>
      <PageHeader
        eyebrow="Lead"
        title={lead.name}
        icon={<UserRound className="h-5 w-5" aria-hidden="true" />}
        description={[lead.email, lead.phone].filter(Boolean).join(" · ") || undefined}
        action={<StatusBadge status={lead.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="brand-card p-6">
            <SectionHeader
              title="Lead details"
              action={
                <span className="brand-eyebrow gap-1.5">
                  <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" /> Profile
                </span>
              }
            />
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  <Mail className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> Email
                </dt>
                <dd className="mt-1.5 break-all text-sm text-zinc-200">
                  <a href={`mailto:${lead.email}`} className="text-emerald-300 hover:text-emerald-200">
                    {lead.email}
                  </a>
                </dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  <Phone className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> Phone
                </dt>
                <dd className="mt-1.5 text-sm text-zinc-200">
                  {lead.phone ? (
                    <a href={`tel:${lead.phone}`} className="text-emerald-300 hover:text-emerald-200">
                      {lead.phone}
                    </a>
                  ) : (
                    <span className="text-zinc-500">Not provided</span>
                  )}
                </dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  <CalendarClock className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> Received
                </dt>
                <dd className="mt-1.5 text-sm text-zinc-200">{formatDateTime(lead.createdAt)}</dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                  <MessageSquare className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> Source
                </dt>
                <dd className="mt-1.5 text-sm capitalize text-zinc-200">{lead.source}</dd>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 sm:col-span-2">
                <dt className="text-[11px] uppercase tracking-[0.12em] text-zinc-500">Message</dt>
                <dd className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">
                  {lead.message || <span className="text-zinc-500">No extra message provided.</span>}
                </dd>
              </div>
            </dl>
          </div>

          <LeadBookings bookings={leadBookings} />

          <div className="brand-card p-6">
            <SectionHeader
              title="Chat transcript"
              action={
                <span className="brand-eyebrow gap-1.5">
                  <Bot className="h-3.5 w-3.5" aria-hidden="true" /> Conversation
                </span>
              }
            />
            <LeadTranscript transcript={(lead.transcript ?? []) as LeadTranscriptMessage[]} />
          </div>
        </div>

        <aside className="space-y-6">
          <div className="brand-card p-6">
            <SectionHeader title="Follow-up" />
            <LeadStatusForm
              leadId={lead.id}
              initialStatus={lead.status}
              apiBase={`/api/admin/leads/${lead.id}`}
            />
          </div>

          <div className="brand-card h-fit p-6 text-sm">
            <SectionHeader title="Summary" />
            <dl className="space-y-3.5">
              <div>
                <dt className="text-xs text-zinc-500">Assistant</dt>
                <dd className="mt-0.5 text-zinc-200">
                  {row.projectId ? (
                    <Link
                      href={`/admin/projects/${row.projectId}`}
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      {row.projectTitle}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Agent</dt>
                <dd className="mt-0.5 text-zinc-200">{row.agentName ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Customer</dt>
                <dd className="mt-0.5 text-zinc-200">
                  {row.customerId ? (
                    <Link
                      href={`/admin/customers/${row.customerId}`}
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      {row.customerName ?? row.customerEmail}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
                <dd className="text-xs text-zinc-500">{row.customerEmail}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Last updated</dt>
                <dd className="mt-0.5 text-zinc-200">{formatDateTime(lead.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
