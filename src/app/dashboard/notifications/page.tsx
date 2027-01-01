import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { getSession } from "@/lib/session";
import { getCustomerNotifications, getUnreadNotificationCount } from "@/lib/notifications";
import { EmptyState, PageHeader } from "@/components/ui-blocks";
import { NotificationList } from "@/components/dashboard/notification-list";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");
  const userId = session.user.id;

  const [items, unread] = await Promise.all([
    getCustomerNotifications(userId, 100),
    getUnreadNotificationCount(userId),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Notifications"
        icon={<Bell className="h-5 w-5" aria-hidden="true" />}
        description="New leads, bookings, billing and account updates — all in one place."
      />
      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" aria-hidden="true" />}
          title="No notifications yet"
          description="When a visitor becomes a lead, books a call, or your account changes, it will appear here."
        />
      ) : (
        <NotificationList items={items} unread={unread} />
      )}
    </div>
  );
}
