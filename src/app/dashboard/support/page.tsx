import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { supportTickets } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { SupportForm } from "@/components/dashboard/support-form";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Support" };

export default async function SupportPage() {
  const session = await getSession();
  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, session!.user.id))
    .orderBy(desc(supportTickets.updatedAt));

  return (
    <div>
      <PageHeader title="Support" description="Ask a question or report an issue. We reply inside your ticket." />

      <div className="grid gap-6 lg:grid-cols-2">
        <SupportForm />

        <Card>
          <h2 className="text-base font-semibold text-white">Your tickets</h2>
          {tickets.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">
              You have not opened any support requests yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {tickets.map((ticket) => (
                <li key={ticket.id}>
                  <Link
                    href={`/dashboard/support/${ticket.id}`}
                    className="block rounded-xl border border-white/10 p-4 transition hover:border-violet-500/40"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-white">{ticket.subject}</p>
                      <StatusBadge status={ticket.status} />
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      {ticket.ticketNumber} · updated {formatDateTime(ticket.updatedAt)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
