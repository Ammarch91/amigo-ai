import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workspaceSettings } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getOrCreateWorkspace, serializeWorkspace, verifyDomainToken, domainVerifyHost } from "@/lib/workspace";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

export async function POST() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "customDomain")) {
      return fail("Custom domains are available on the Scale plan. Upgrade to verify your domain.", 402);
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

    return ok({ verified: true, workspace: serializeWorkspace(updated!) });
  } catch (err) {
    return handleError(err);
  }
}
