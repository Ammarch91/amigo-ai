import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, leads, projects, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge } from "@/components/ui-blocks";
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
      <Link href="/admin/leads" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to leads
      </Link>
      <div className="mt-4">
        <PageHeader
          title={lead.name}
          description={[lead.email, lead.phone].filter(Boolean).join(" · ")}
          action={<StatusBadge status={lead.status} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <div className="brand-card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Lead details
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-zinc-500">Email</dt>
                <dd className="mt-1 break-all text-sm text-zinc-200">
                  <a href={`mailto:${lead.email}`} className="text-violet-300 hover:text-violet-200">
                    {lead.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Phone</dt>
                <dd className="mt-1 text-sm text-zinc-200">
                  {lead.phone ? (
                    <a href={`tel:${lead.phone}`} className="text-violet-300 hover:text-violet-200">
                      {lead.phone}
                    </a>
                  ) : (
                    <span className="text-zinc-500">Not provided</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Received</dt>
                <dd className="mt-1 text-sm text-zinc-200">{formatDateTime(lead.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Source</dt>
                <dd className="mt-1 text-sm capitalize text-zinc-200">{lead.source}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-zinc-500">Message</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">
                  {lead.message || <span className="text-zinc-500">No extra message provided.</span>}
                </dd>
              </div>
            </dl>
          </div>

          <LeadBookings bookings={leadBookings} />

          <div className="brand-card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Chat transcript
            </h2>
            <div className="mt-4">
              <LeadTranscript transcript={(lead.transcript ?? []) as LeadTranscriptMessage[]} />
            </div>
          </div>
        </div>

        <aside className="space-y-6">
          <div className="brand-card p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Follow-up
            </h2>
            <div className="mt-4">
              <LeadStatusForm
                leadId={lead.id}
                initialStatus={lead.status}
                apiBase={`/api/admin/leads/${lead.id}`}
              />
            </div>
          </div>

          <div className="brand-card h-fit p-6 text-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Summary</h2>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="text-zinc-500">Assistant</dt>
                <dd className="text-zinc-200">
                  {row.projectId ? (
                    <Link href={`/admin/projects/${row.projectId}`} className="text-violet-300">
                      {row.projectTitle}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Agent</dt>
                <dd className="text-zinc-200">{row.agentName ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Customer</dt>
                <dd className="text-zinc-200">
                  {row.customerId ? (
                    <Link href={`/admin/customers/${row.customerId}`} className="text-violet-300">
                      {row.customerName ?? row.customerEmail}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
                <dd className="text-xs text-zinc-500">{row.customerEmail}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Last updated</dt>
                <dd className="text-zinc-200">{formatDateTime(lead.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
