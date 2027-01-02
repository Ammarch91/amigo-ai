import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workspaceSettings } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getOrCreateWorkspace, serializeWorkspace, verifyDomainToken, domainVerifyHost } from "@/lib/workspace";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { notifyOnce } from "@/lib/notifications";

export async function POST() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "customDomain")) {
      return fail("Custom domains are available on the Growth and Scale plans. Upgrade to verify your domain.", 402);
    }
    if (plan.limits.maxCustomDomains !== null && plan.limits.maxCustomDomains <= 0) {
      return fail("Your current plan doesn't include a custom domain.", 402);
    }

    const workspace = await getOrCreateWorkspace(auth.session.user.id);
    if (!workspace.customDomain || !workspace.domainToken) {
      return fail("Add a custom domain before verifying it.", 422);
    }
    if (workspace.domainVerifiedAt) {
      return ok({ verified: true, workspace: serializeWorkspace(workspace) });
    }

    const verified = await verifyDomainToken(workspace.customDomain, workspace.domainToken);
    if (!verified) {
      const recordName = domainVerifyHost(workspace.customDomain, workspace.domainToken);
      // One reminder per half day; repeated clicks should not flood the bell.
      await notifyOnce({
        audience: "customer",
        userId: auth.session.user.id,
        type: "domain_failed",
        title: "Domain verification still pending",
        body: `We couldn't find the TXT record for ${workspace.customDomain} yet. DNS changes can take a while to propagate.`,
        link: "/dashboard/workspace",
        withinMinutes: 720,
      });
      return fail(
        `We couldn't find the TXT record yet. Add ${workspace.domainToken} at ${recordName}, wait for DNS to propagate, then try again.`,
        422,
        { recordName, recordValue: workspace.domainToken },
      );
    }

    const [updated] = await db
      .update(workspaceSettings)
      .set({ domainVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(workspaceSettings.id, workspace.id))
      .returning();

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "workspace.domain.verify",
      entityType: "workspace",
      entityId: workspace.id,
      metadata: { domain: workspace.customDomain },
    });

    await notifyOnce({
      audience: "customer",
      userId: auth.session.user.id,
      type: "domain_verified",
      title: "Custom domain verified",
      body: `${workspace.customDomain} is now live and serving your Amigo assistant.`,
      link: "/dashboard/workspace",
      withinMinutes: 1440,
    });

    return ok({ verified: true, workspace: serializeWorkspace(updated!) });
  } catch (err) {
    return handleError(err);
  }
}
