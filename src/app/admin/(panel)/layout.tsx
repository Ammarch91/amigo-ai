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
    <div data-theme-scope="app" className="brand-shell relative min-h-screen overflow-x-clip">
      <div
        className="brand-grid pointer-events-none fixed inset-0 opacity-[0.16] [mask-image:radial-gradient(ellipse_at_top,black,transparent_65%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -left-40 top-1/3 h-96 w-96 rounded-full bg-emerald-700/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative">
        <AdminSidebar
          email={session.user.email}
          name={session.user.name}
          unreadCount={Number(unread?.v ?? 0)}
        />
        <div className="lg:pl-[268px]">
          <main className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-10 lg:py-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
