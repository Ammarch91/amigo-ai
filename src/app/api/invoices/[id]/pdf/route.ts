import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { invoices } from "@/lib/schema";
import { buildInvoicePdf } from "@/lib/invoice-pdf";
import { getSession, isAdmin } from "@/lib/session";
import { fail } from "@/lib/api";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) return fail("Invalid invoice.", 400);

  const session = await getSession();
  if (!session?.user) return fail("Sign in required.", 401);

  const rows = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  const invoice = rows[0];
  if (!invoice) return fail("Invoice not found.", 404);
  if (invoice.userId !== session.user.id && !isAdmin(session.user)) {
    return fail("Not authorized.", 403);
  }

  const pdf = await buildInvoicePdf(invoiceId);
  if (!pdf) return fail("Invoice not found.", 404);

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
