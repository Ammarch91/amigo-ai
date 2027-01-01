import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { LifeBuoy, MessageSquare } from "lucide-react";
import { db } from "@/lib/db";
import { supportMessages, supportTickets } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { BackLink, PageHeader, SectionHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { TicketReplyForm } from "@/components/dashboard/ticket-reply-form";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Support ticket" };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticketId = Number(id);
  const session = await getSession();
  if (!Number.isFinite(ticketId)) notFound();

  const rows = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
  const ticket = rows[0];
  if (!ticket || ticket.userId !== session!.user.id) notFound();

  const messages = await db
    .select()
    .from(supportMessages)
    .where(eq(supportMessages.ticketId, ticket.id))
    .orderBy(asc(supportMessages.createdAt));

  const visible = messages.filter((m) => !m.isInternal);

  return (
    <div className="max-w-3xl">
      <div className="mb-4">
        <BackLink href="/dashboard/support">Back to support</BackLink>
      </div>
      <PageHeader
        eyebrow="Support ticket"
        title={ticket.subject}
        icon={<LifeBuoy className="h-5 w-5" aria-hidden="true" />}
        description={`${ticket.ticketNumber} · opened ${formatDateTime(ticket.createdAt)}`}
        action={<StatusBadge status={ticket.status} />}
      />

      <Card>
        <SectionHeader
          title="Conversation"
          action={
            <span className="brand-eyebrow gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> {visible.length}
            </span>
          }
        />
        <ul className="space-y-4">
          {visible.map((message) => (
            <li
              key={message.id}
              className={`rounded-2xl border p-4 ${
                message.authorRole === "admin"
                  ? "border-emerald-500/25 bg-emerald-500/[0.06]"
                  : "border-white/[0.08] bg-white/[0.02]"
              }`}
            >
              <div className="flex items-center justify-between gap-3 text-xs text-zinc-500">
                <span className="font-medium text-zinc-300">
                  {message.authorRole === "admin" ? "Amigo AI Support" : "You"}
                </span>
                <span>{formatDateTime(message.createdAt)}</span>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-200">
                {message.body}
              </p>
            </li>
          ))}
        </ul>
        {ticket.status !== "closed" && (
          <div className="mt-6 border-t border-white/10 pt-5">
            <TicketReplyForm ticketId={ticket.id} />
          </div>
        )}
      </Card>
    </div>
  );
}
