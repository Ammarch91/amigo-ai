import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workspaceSettings } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getOrCreateWorkspace, serializeWorkspace } from "@/lib/workspace";

/** Removes the custom domain and its verification so a different host can be added. */
export async function DELETE(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  try {
    const limited = await guardRateLimit(req, `domain-remove:${auth.session.user.id}`, 10, 60_000);
    if (limited) return limited;

    const workspace = await getOrCreateWorkspace(auth.session.user.id);
    if (!workspace.customDomain && !workspace.domainToken && !workspace.domainVerifiedAt) {
      return fail("There is no custom domain to remove.", 422);
    }

    const previousDomain = workspace.customDomain;

    const [updated] = await db
      .update(workspaceSettings)
      .set({ customDomain: "", domainToken: "", domainVerifiedAt: null, updatedAt: new Date() })
      .where(eq(workspaceSettings.id, workspace.id))
      .returning();

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "workspace.domain.remove",
      entityType: "workspace",
      entityId: workspace.id,
      metadata: { domain: previousDomain },
    });

    return ok({ removed: true, workspace: serializeWorkspace(updated!) });
  } catch (err) {
    return handleError(err);
  }
}
