import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { paymentEvidence, payments } from "@/lib/schema";
import { fail, handleError } from "@/lib/api";
import { getSession, isAdmin } from "@/lib/session";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session?.user) return fail("Sign in required.", 401);

    const { id } = await context.params;
    const evidenceId = Number(id);
    if (!Number.isFinite(evidenceId)) return fail("Invalid evidence.", 400);

    const rows = await db
      .select({
        evidence: paymentEvidence,
        paymentUserId: payments.userId,
      })
      .from(paymentEvidence)
      .leftJoin(payments, eq(paymentEvidence.paymentId, payments.id))
      .where(eq(paymentEvidence.id, evidenceId))
      .limit(1);

    const row = rows[0];
    if (!row) return fail("Evidence not found.", 404);

    const allowed = isAdmin(session.user) || row.paymentUserId === session.user.id;
    if (!allowed) return fail("Not authorized.", 403);

    const bytes = new Uint8Array(Buffer.from(row.evidence.dataBase64, "base64"));
    const fileName = row.evidence.fileName.replace(/["\r\n]/g, "_");

    return new Response(bytes, {
      headers: {
        "Content-Type": row.evidence.mimeType,
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleError(err);
  }
}
