import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, Headset, LifeBuoy, Lock, Mail, Phone, Ticket } from "lucide-react";
import { db } from "@/lib/db";
import { customerProfiles, supportTickets } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, SectionHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { SupportForm } from "@/components/dashboard/support-form";
import { formatDateTime } from "@/lib/format";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Support" };

export default async function SupportPage() {
  const session = await getSession();
  const userId = session!.user.id;
  const [tickets, plan, profileRows, settings] = await Promise.all([
    db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.updatedAt)),
    getUserPlan(userId),
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, userId)).limit(1),
    getSettings(),
  ]);
  const profile = profileRows[0];
  const hasManager = hasPlanFeature(plan, "accountManager");
  const managerName = profile?.accountManagerName?.trim() ?? "";
  const managerEmail = profile?.accountManagerEmail?.trim() ?? "";
  const managerPhone = profile?.accountManagerPhone?.trim() ?? "";
  const managerNote = profile?.accountManagerNote?.trim() ?? "";
  const hasManagerDetails = Boolean(managerName || managerEmail || managerPhone);

  return (
    <div>
      <PageHeader
        eyebrow="Help"
        title="Support"
        icon={<LifeBuoy className="h-5 w-5" aria-hidden="true" />}
        description="Ask a question or report an issue. We reply inside your ticket."
      />

      <div className="brand-panel relative mb-6 overflow-hidden p-6">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="brand-icon-chip h-9 w-9 rounded-xl">
                <Headset className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
                Dedicated account manager
              </h2>
            </div>
            {!hasManager ? (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
                A dedicated account manager is included on the Scale plan.{" "}
                <Link href="/dashboard/plan" className="text-emerald-300 hover:text-emerald-200">
                  See plans
                </Link>
              </p>
            ) : hasManagerDetails ? (
              <>
                <p className="mt-3 text-base font-medium text-white">
                  {managerName || "Your account manager"}
                </p>
                {managerNote ? (
                  <p className="mt-1 max-w-xl text-sm text-zinc-400">{managerNote}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  {managerEmail ? (
                    <a
                      href={`mailto:${managerEmail}`}
                      className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200"
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" /> {managerEmail}
                    </a>
                  ) : null}
                  {managerPhone ? (
                    <a
                      href={`tel:${managerPhone.replace(/[^+\d]/g, "")}`}
                      className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200"
                    >
                      <Phone className="h-4 w-4" aria-hidden="true" /> {managerPhone}
                    </a>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
                Your dedicated manager is being assigned to your account. In the meantime, reach us
                {settings.email ? (
                  <>
                    {" "}
                    at{" "}
                    <a
                      href={`mailto:${settings.email}`}
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      {settings.email}
                    </a>
                  </>
                ) : (
                  " through a support ticket below"
                )}
                {settings.phone ? ` or call ${settings.phone}` : ""}.
              </p>
            )}
          </div>
          {!hasManager ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-400">
              <Lock className="h-3 w-3" aria-hidden="true" /> Scale
            </span>
          ) : null}
        </div>
        {!hasManager ? (
          <Link href="/dashboard/plan" className="brand-btn-primary relative mt-5 py-2">
            Upgrade to Scale <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SupportForm />

        <Card>
          <SectionHeader
            title="Your tickets"
            action={
              <span className="brand-eyebrow gap-1.5">
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" /> {tickets.length}
              </span>
            }
          />
          {tickets.length === 0 ? (
            <p className="text-sm text-zinc-500">
              You have not opened any support requests yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {tickets.map((ticket) => (
                <li key={ticket.id}>
                  <Link
                    href={`/dashboard/support/${ticket.id}`}
                    className="block rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 transition hover:border-emerald-500/40 hover:bg-white/[0.04]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-medium text-white">{ticket.subject}</p>
                      <StatusBadge status={ticket.status} />
                    </div>
                    <p className="mt-1.5 text-xs text-zinc-500">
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
