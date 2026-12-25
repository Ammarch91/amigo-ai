import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { setConversationStatus } from "@/lib/conversations";

const schema = z.object({ status: z.enum(["open", "archived"]) });

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const { id } = await context.params;
    const parsedId = z.coerce.number().int().positive().safeParse(id);
    if (!parsedId.success) return fail("Invalid conversation.", 400);

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose open or archived.", 422);

    const updated = await setConversationStatus(
      parsedId.data,
      auth.session.user.id,
      parsed.data.status,
    );
    if (!updated) return fail("Conversation not found.", 404);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "conversation.status",
      entityType: "conversation",
      entityId: updated.id,
      metadata: { status: parsed.data.status },
    });

    return ok({ id: updated.id, status: updated.status });
  } catch (err) {
    return handleError(err);
  }
}
