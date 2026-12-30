import { eq } from "drizzle-orm";
import { Settings } from "lucide-react";
import { db } from "@/lib/db";
import { customerProfiles } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { AccountSettingsForm } from "@/components/dashboard/account-settings-form";

export const metadata = { title: "Account settings" };

export default async function AccountSettingsPage() {
  const session = await getSession();
  const rows = await db
    .select()
    .from(customerProfiles)
    .where(eq(customerProfiles.userId, session!.user.id))
    .limit(1);
  const profile = rows[0];

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Account settings"
        icon={<Settings className="h-5 w-5" aria-hidden="true" />}
        description="Update your profile, business details and password."
      />
      <AccountSettingsForm
        name={session!.user.name}
        email={session!.user.email}
        profile={{
          businessName: profile?.businessName ?? "",
          country: profile?.country ?? "",
          websiteUrl: profile?.websiteUrl ?? "",
          phone: profile?.phone ?? "",
        }}
      />
    </div>
  );
}
