import { z } from "zod";
import { fail, handleError, ok } from "@/lib/api";
import { stopRescueByEmail } from "@/lib/lead-rescue";

export const dynamic = "force-dynamic";

/**
 * Inbound reply detection.
 *
 * The Google integration only requests the `gmail.send` scope, so the app cannot
 * read the inbox to detect replies. Forward inbound replies (for example from a
 * Gmail filter or mail provider webhook) to this endpoint to stop follow-ups.
 * Customers can also mark a lead as contacted/qualified in the dashboard.
 */
type AuthResult = "ok" | "unconfigured" | "unauthorized";

function checkAuth(req: Request): AuthResult {
  const secret =
    process.env.LEAD_RESCUE_WEBHOOK_SECRET?.trim() || process.env.CRON_SECRET?.trim() || "";
  if (!secret) return "unconfigured";
  const header = req.headers.get("authorization") ?? "";
  const key = req.headers.get("x-rescue-secret") ?? "";
  return header === `Bearer ${secret}` || key === secret ? "ok" : "unauthorized";
}

const schema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(200),
  projectId: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const auth = checkAuth(req);
  if (auth === "unconfigured") {
    return fail(
      "Reply webhooks are not configured for this workspace. Set LEAD_RESCUE_WEBHOOK_SECRET.",
      503,
    );
  }
  if (auth === "unauthorized") {
    return fail("Not authorized.", 401);
  }
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Provide the replying email address.", 422);
    const result = await stopRescueByEmail({
      email: parsed.data.email,
      projectId: parsed.data.projectId,
      reason: "replied",
      detail: "Lead replied to a follow-up email.",
    });
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}
