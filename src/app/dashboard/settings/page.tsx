import { eq } from "drizzle-orm";
import { Settings } from "lucide-react";
import { db } from "@/lib/db";
import { customerProfiles, user as userTable } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { AccountSettingsForm } from "@/components/dashboard/account-settings-form";
import { SecurityCard } from "@/components/dashboard/security-card";
import { PasswordCard } from "@/components/dashboard/password-card";

export const metadata = { title: "Account settings" };

const VERIFY_ERRORS: Record<string, string> = {
  TOKEN_EXPIRED: "That verification link has expired. Send a new one below.",
  INVALID_TOKEN: "That verification link is not valid. Send a new one below.",
  USER_NOT_FOUND: "We could not find an account for that link.",
  INVALID_USER: "That verification link was started in another session. Send a new one below.",
};

export default async function AccountSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  const [{ error: verifyError }, rows, securityRows] = await Promise.all([
    searchParams,
    db
      .select()
      .from(customerProfiles)
      .where(eq(customerProfiles.userId, session!.user.id))
      .limit(1),
    db
      .select({
        emailVerified: userTable.emailVerified,
        twoFactorEnabled: userTable.twoFactorEnabled,
      })
      .from(userTable)
      .where(eq(userTable.id, session!.user.id))
      .limit(1),
  ]);

  const profile = rows[0];
  const security = securityRows[0];

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Account settings"
        icon={<Settings className="h-5 w-5" aria-hidden="true" />}
        description="Update your profile, business details, password and account security."
      />
      {verifyError ? (
        <p
          role="alert"
          className="mb-4 max-w-6xl rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-200"
        >
          {VERIFY_ERRORS[verifyError] ?? "That verification link could not be used."}
        </p>
      ) : null}
      <div className="grid max-w-6xl items-start gap-6 lg:grid-cols-2">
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
        <div className="space-y-6">
          <SecurityCard
            email={session!.user.email}
            emailVerified={Boolean(security?.emailVerified)}
            twoFactorEnabled={Boolean(security?.twoFactorEnabled)}
          />
          <PasswordCard />
        </div>
      </div>
    </div>
  );
}
