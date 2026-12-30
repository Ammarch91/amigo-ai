import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { LifeBuoy } from "lucide-react";
import { db } from "@/lib/db";
import { supportTickets, supportMessages, user as users } from "@/lib/schema";
import { BackLink, PageHeader, SectionHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { TicketReplyForm } from "@/components/admin/ticket-reply-form";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Ticket — Admin" };

export default async function AdminTicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticketId = Number(id);
  if (!Number.isFinite(ticketId)) notFound();

  const rows = await db
    .select({ ticket: supportTickets, customerName: users.name, customerEmail: users.email })
    .from(supportTickets)
    .leftJoin(users, eq(supportTickets.userId, users.id))
    .where(eq(supportTickets.id, ticketId))
    .limit(1);
  const row = rows[0];
  if (!row) notFound();
  const { ticket } = row;

  const messages = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.ticketId, ticket.id))
    .orderBy(asc(supportMessages.id));

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/admin/tickets">Back to tickets</BackLink>
      </div>
      <PageHeader
        eyebrow="Support ticket"
        title={ticket.subject}
        icon={<LifeBuoy className="h-5 w-5" aria-hidden="true" />}
        description={`${ticket.ticketNumber} · ${row.customerName ?? "Customer"} · ${row.customerEmail ?? ""}`}
        action={<StatusBadge status={ticket.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl border p-4 backdrop-blur-xl ${
                m.isInternal
                  ? "border-amber-500/30 bg-amber-500/[0.06]"
                  : "border-white/[0.08] bg-white/[0.025]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  {m.authorRole}
                  {m.isInternal ? " · internal note" : ""}
                </p>
                <p className="text-xs text-zinc-500">{formatDateTime(m.createdAt)}</p>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-200">{m.body}</p>
            </div>
          ))}
          {messages.length === 0 && <Card><p className="text-sm text-zinc-500">No messages yet.</p></Card>}
        </div>

        <div className="space-y-6">
          <Card>
            <SectionHeader title="Details" />
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Category</dt><dd className="capitalize text-zinc-200">{ticket.category.replace(/_/g, " ")}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Priority</dt><dd className="capitalize text-zinc-200">{ticket.priority}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Opened</dt><dd className="text-zinc-200">{formatDateTime(ticket.createdAt)}</dd></div>
            </dl>
          </Card>
          <TicketReplyForm ticketId={ticket.id} status={ticket.status} />
        </div>
      </div>
    </div>
  );
}
