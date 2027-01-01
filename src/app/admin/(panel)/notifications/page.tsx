import { desc, eq } from "drizzle-orm";
import { Bell } from "lucide-react";
import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { PageHeader, EmptyState, SectionHeader } from "@/components/ui-blocks";
import { NotificationsList } from "@/components/admin/notifications-list";
import { AnnouncementForm } from "@/components/admin/announcement-form";

export const metadata = { title: "Notifications — Admin" };

export default async function AdminNotificationsPage() {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.audience, "admin"))
    .orderBy(desc(notifications.createdAt))
    .limit(100);

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Notifications"
        icon={<Bell className="h-5 w-5" aria-hidden="true" />}
        description="New orders, payments and support activity that need your attention."
      />
      <section className="mb-6 brand-card p-5">
        <SectionHeader
          title="Send an announcement"
          description="Appears in every customer's notification bell. Use an in-app link such as /dashboard/plan."
        />
        <AnnouncementForm />
      </section>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" aria-hidden="true" />}
          title="No notifications"
          description="You're all caught up. New orders and support requests will appear here."
        />
      ) : (
        <NotificationsList
          notifications={rows.map((n) => ({
            id: n.id,
            type: n.type,
            title: n.title,
            body: n.body,
            link: n.link,
            readAt: n.readAt ? n.readAt.toISOString() : null,
            createdAt: n.createdAt.toISOString(),
          }))}
        />
      )}
    </div>
  );
}
