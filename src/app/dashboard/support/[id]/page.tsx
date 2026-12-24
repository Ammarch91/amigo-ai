import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportMessages, supportTickets } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, Card } from "@/components/ui-blocks";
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

  return (
    <div>
      <Link href="/dashboard/support" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to support
      </Link>
      <div className="mt-4">
        <PageHeader
          title={ticket.subject}
          description={`${ticket.ticketNumber} · opened ${formatDateTime(ticket.createdAt)}`}
          action={<StatusBadge status={ticket.status} />}
        />
      </div>

      <Card>
        <ul className="space-y-4">
          {messages
            .filter((m) => !m.isInternal)
            .map((message) => (
              <li
                key={message.id}
                className={`rounded-xl border p-4 ${
                  message.authorRole === "admin"
                    ? "border-violet-500/25 bg-violet-500/[0.06]"
                    : "border-white/10"
                }`}
              >
                <div className="flex items-center justify-between gap-3 text-xs text-zinc-500">
                  <span className="font-medium text-zinc-300">
                    {message.authorRole === "admin" ? "BotFlow AI Support" : "You"}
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
