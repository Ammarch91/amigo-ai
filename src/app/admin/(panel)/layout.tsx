import { redirect } from "next/navigation";
import { and, count, eq, isNull } from "drizzle-orm";
import { getSession, isAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session?.user) redirect("/admin/login");
  if (!isAdmin(session.user)) redirect("/dashboard");

  const [unread] = await db
    .select({ v: count() })
    .from(notifications)
    .where(and(eq(notifications.audience, "admin"), isNull(notifications.readAt)));

  return (
    <div className="min-h-screen bg-[#05040a]">
      <AdminSidebar
        email={session.user.email}
        name={session.user.name}
        unreadCount={Number(unread?.v ?? 0)}
      />
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
