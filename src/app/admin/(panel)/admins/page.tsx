import { desc, eq } from "drizzle-orm";
import { ShieldCheck, ShieldAlert, KeyRound, Users } from "lucide-react";
import { db } from "@/lib/db";
import { user as users } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatCard } from "@/components/ui-blocks";
import { AdminsManager } from "@/components/admin/admins-manager";

export const metadata = { title: "Admin users — Admin" };

export default async function AdminUsersPage() {
  const [session, rows] = await Promise.all([
    getSession(),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        banned: users.banned,
        banReason: users.banReason,
        twoFactorEnabled: users.twoFactorEnabled,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.role, "admin"))
      .orderBy(desc(users.createdAt)),
  ]);

  const admins = rows.map((row) => ({
    ...row,
    banned: Boolean(row.banned),
    twoFactorEnabled: Boolean(row.twoFactorEnabled),
    createdAt: row.createdAt.toISOString(),
  }));

  const active = admins.filter((admin) => !admin.banned).length;
  const suspended = admins.length - active;
  const withTwoFactor = admins.filter((admin) => admin.twoFactorEnabled).length;

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Admin users"
        icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
        description="Grant or revoke admin access for your team. Admins can manage customers, billing, plans and settings."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Admins" value={String(admins.length)} hint="Accounts with admin role" icon={<Users className="h-4 w-4" />} />
        <StatCard label="Active" value={String(active)} hint="Can currently sign in" tone="emerald" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label="Suspended" value={String(suspended)} hint="Blocked from signing in" tone="amber" icon={<ShieldAlert className="h-4 w-4" />} />
        <StatCard label="2FA enabled" value={String(withTwoFactor)} hint="Two-factor protected" tone="fuchsia" icon={<KeyRound className="h-4 w-4" />} />
      </div>

      <AdminsManager admins={admins} currentUserId={session?.user.id ?? ""} />
    </div>
  );
}
