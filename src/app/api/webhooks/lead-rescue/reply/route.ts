import { z } from "zod";
import { fail, handleError, ok } from "@/lib/api";
import {
  emailFromValue,
  checkInboundAuth,
  pickField,
  readInboundFields,
  replyTokenFromValues,
} from "@/lib/reply-inbound";
import { parseReplyToken, stopEnrollmentForReply, stopRescueByEmail } from "@/lib/lead-rescue";

export const dynamic = "force-dynamic";

/**
 * Inbound reply detection.
 *
 * Two ways a reply can arrive:
 *
 * 1. Reply-To addressing (recommended). Follow-ups are sent with
 *    `Reply-To: reply+<signed token>@<LEAD_RESCUE_INBOUND_DOMAIN>`. An inbound
 *    email provider (Mailgun, SendGrid Inbound Parse, Postmark, ...) posts the
 *    parsed message here and the token identifies the enrollment exactly.
 * 2. Explicit `{ "email": "lead@example.com" }`, used by manual calls or a
 *    relay such as Gmail + Apps Script.
 *
 * Authentication: `Authorization: Bearer <secret>`, `x-rescue-secret`, or a
 * `?key=<secret>` query param for providers that cannot set headers.
 */
const manualSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(200).optional(),
  token: z.string().trim().max(400).optional(),
  projectId: z.number().int().positive().optional(),
});

const RECIPIENT_KEYS = ["recipient", "to", "OriginalRecipient", "envelope", "Rcpt"];
const SENDER_KEYS = ["email", "from", "sender", "From", "Sender", "fromFull"];

export async function POST(req: Request) {
  const auth = checkInboundAuth(req);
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
    const fields = await readInboundFields(req);

    const parsed = manualSchema.safeParse({
      email: fields.email || undefined,
      token: fields.token || undefined,
      projectId: fields.projectId ? Number(fields.projectId) : undefined,
    });
    if (!parsed.success) {
      return fail("Provide the replying email address or reply token.", 422);
    }

    if (parsed.data.token) {
      const enrollmentId = parseReplyToken(parsed.data.token);
      if (!enrollmentId) return fail("That reply token is not valid.", 422);
      return ok(await stopEnrollmentForReply(enrollmentId));
    }

    // A reply+<token> recipient is the most reliable signal and is immune to
    // sender spoofing, so it wins over the from address.
    const addressed = replyTokenFromValues(
      Object.values(fields).concat(pickField(fields, RECIPIENT_KEYS)),
    );
    if (addressed) {
      return ok(await stopEnrollmentForReply(addressed));
    }

    const sender = emailFromValue(pickField(fields, SENDER_KEYS));
    if (!sender) {
      return fail("Provide the replying email address or reply token.", 422);
    }

    const result = await stopRescueByEmail({
      email: sender,
      projectId: parsed.data.projectId,
      reason: "replied",
      detail: "Lead replied to a follow-up email.",
    });
    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}
