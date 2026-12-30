import Link from "next/link";
import { eq } from "drizzle-orm";
import { Settings } from "lucide-react";
import { db } from "@/lib/db";
import { user as users } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { PageHeader, SectionHeader, Card } from "@/components/ui-blocks";
import { SettingsForm } from "@/components/admin/settings-form";

export const metadata = { title: "Settings — Admin" };

function StatusRow({ label, ok, note }: { label: string; ok: boolean; note: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] py-2.5 last:border-0">
      <div>
        <p className="text-sm text-zinc-200">{label}</p>
        <p className="text-xs text-zinc-500">{note}</p>
      </div>
      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${ok ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-amber-500/30 bg-amber-500/15 text-amber-300"}`}>
        {ok ? "configured" : "not configured"}
      </span>
    </div>
  );
}

export default async function AdminSettingsPage() {
  const [settings, session, adminUsers] = await Promise.all([
    getSettings(),
    getSession(),
    db
      .select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt })
      .from(users)
      .where(eq(users.role, "admin")),
  ]);
  const admin = session?.user;

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Settings"
        icon={<Settings className="h-5 w-5" aria-hidden="true" />}
        description="Business profile, Payoneer payment instructions, invoicing and email."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsForm settings={settings} />
        </div>

        <div className="space-y-6">
          <Card>
            <SectionHeader title="Integration status" />
            <div>
              <StatusRow label="PostgreSQL database" ok note="Connected via Drizzle ORM." />
              <StatusRow
                label="Payoneer"
                ok={Boolean(
                  settings.payoneer.enabled &&
                    (settings.payoneer.accountEmail ||
                      (settings.payoneer.mode === "payment_link" && settings.payoneer.paymentLink)),
                )}
                note="Manual verification only — no official Payoneer API is connected."
              />
              <StatusRow
                label="Email provider"
                ok={settings.emailNotifications.enabled && settings.emailNotifications.provider !== "console"}
                note={
                  !settings.emailNotifications.enabled
                    ? "Email notifications are turned off."
                    : settings.emailNotifications.provider === "console"
                      ? "Logging to server console."
                      : `Provider: ${settings.emailNotifications.provider}`
                }
              />
              <StatusRow label="Authentication" ok note="Better Auth with admin + 2FA support." />
            </div>
          </Card>

          <Card>
            <SectionHeader title="Signed in as" />
            <p className="text-sm text-white">{admin?.name ?? "Admin"}</p>
            <p className="text-xs text-zinc-500">{admin?.email ?? ""}</p>
            <p className="mt-2 text-xs text-zinc-500">
              Role: <span className="capitalize text-zinc-300">{admin?.role ?? "admin"}</span>
            </p>
          </Card>

          <Card>
            <SectionHeader title="Admin users" />
            <ul className="space-y-2">
              {adminUsers.map((u) => (
                <li key={u.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <p className="text-sm text-zinc-200">{u.name}</p>
                  <p className="text-xs text-zinc-500">{u.email}</p>
                </li>
              ))}
              {adminUsers.length === 0 && <li className="text-xs text-zinc-500">No admin users found.</li>}
            </ul>
            <p className="mt-3 text-xs text-zinc-500">
              Add teammates, promote existing accounts and suspend access from the admin users page.
            </p>
            <Link href="/admin/admins" className="brand-btn-secondary mt-3 text-xs">
              Manage admin users
            </Link>
          </Card>

          <Card>
            <SectionHeader title="Security notes" />
            <ul className="space-y-2 text-xs leading-relaxed text-zinc-500">
              <li>Admin access is enforced server-side on every admin page and API route.</li>
              <li>Only verified (paid) payments are counted as revenue.</li>
              <li>Card numbers and CVVs are never collected or stored.</li>
              <li>Recurring plans are manually invoiced — never auto-charged.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
