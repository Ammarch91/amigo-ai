import { requireCustomerSession, fail, handleError, ok } from "@/lib/api";
import { deleteConnection } from "@/lib/google";
import { audit } from "@/lib/audit";

export async function POST() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    await deleteConnection(auth.session.user.id);
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "google.disconnect",
      entityType: "google_connection",
      entityId: auth.session.user.id,
    });
    return ok({ disconnected: true });
  } catch (err) {
    return handleError(err);
  }
}

export async function GET() {
  return fail("Use POST to disconnect.", 405);
}
