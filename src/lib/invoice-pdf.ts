import PDFDocument from "pdfkit";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { subscriptions } from "./schema";
import { getInvoiceWithItems } from "./revenue";
import { getSettings } from "./settings";

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}

export async function buildInvoicePdf(invoiceId: number): Promise<Buffer | null> {
  const data = await getInvoiceWithItems(invoiceId);
  if (!data) return null;
  const { invoice, items } = data;
  const settings = await getSettings();

  let stripeManaged = false;
  if (invoice.subscriptionId) {
    const subRows = await db
      .select({
        stripeSubscriptionId: subscriptions.stripeSubscriptionId,
        collectionMode: subscriptions.collectionMode,
      })
      .from(subscriptions)
      .where(eq(subscriptions.id, invoice.subscriptionId))
      .limit(1);
    const sub = subRows[0];
    stripeManaged = Boolean(sub?.stripeSubscriptionId) || sub?.collectionMode === "stripe";
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(20).fillColor("#111827").text(settings.businessName || "Amigo AI", { continued: false });
    if (settings.email) doc.fontSize(9).fillColor("#6b7280").text(settings.email);
    if (settings.address) doc.fontSize(9).fillColor("#6b7280").text(settings.address);

    doc.moveDown(1.5);
    doc.fontSize(18).fillColor("#111827").text("INVOICE", { align: "right" });
    doc.fontSize(10).fillColor("#374151");
    doc.text(`Invoice number: ${invoice.invoiceNumber}`, { align: "right" });
    doc.text(`Issue date: ${invoice.issueDate}`, { align: "right" });
    doc.text(`Due date: ${invoice.dueDate}`, { align: "right" });
    doc.text(`Status: ${invoice.status.replace(/_/g, " ")}`, { align: "right" });

    doc.moveDown(1.5);
    doc.fontSize(11).fillColor("#111827").text("Billed to");
    doc.fontSize(10).fillColor("#374151");
    doc.text(invoice.billingName || "Customer");
    if (invoice.billingEmail) doc.text(invoice.billingEmail);
    if (invoice.billingAddress) doc.text(invoice.billingAddress);

    doc.moveDown(1.5);
    const tableTop = doc.y;
    doc.fontSize(10).fillColor("#111827");
    doc.text("Description", 50, tableTop);
    doc.text("Qty", 350, tableTop, { width: 50, align: "right" });
    doc.text("Amount", 420, tableTop, { width: 125, align: "right" });
    doc.moveTo(50, tableTop + 16).lineTo(545, tableTop + 16).strokeColor("#d1d5db").stroke();

    let y = tableTop + 26;
    for (const item of items) {
      doc.fontSize(10).fillColor("#374151");
      doc.text(item.description, 50, y, { width: 290 });
      doc.text(String(item.quantity), 350, y, { width: 50, align: "right" });
      doc.text(money(item.amountCents, invoice.currency), 420, y, { width: 125, align: "right" });
      y += Math.max(20, doc.heightOfString(item.description, { width: 290 }) + 10);
    }

    doc.moveTo(50, y + 4).lineTo(545, y + 4).strokeColor("#d1d5db").stroke();
    y += 16;

    doc.fontSize(10).fillColor("#374151");
    doc.text("Subtotal", 350, y, { width: 70 });
    doc.text(money(invoice.subtotalCents, invoice.currency), 420, y, { width: 125, align: "right" });
    y += 18;
    if (invoice.taxCents > 0) {
      doc.text("Tax", 350, y, { width: 70 });
      doc.text(money(invoice.taxCents, invoice.currency), 420, y, { width: 125, align: "right" });
      y += 18;
    }
    doc.fontSize(12).fillColor("#111827").text("Total", 350, y, { width: 70 });
    doc.text(money(invoice.totalCents, invoice.currency), 420, y, { width: 125, align: "right" });
    y += 40;

    if (stripeManaged) {
      doc.fontSize(11).fillColor("#111827").text("Payment", 50, y);
      doc
        .fontSize(10)
        .fillColor("#374151")
        .text(
          "This invoice is charged automatically to the saved card on file via Stripe. No manual payment is required.",
          50,
          y + 16,
          { width: 495 },
        );
      y = doc.y + 20;
    }
    if (invoice.paymentInstructions) {
      doc.fontSize(11).fillColor("#111827").text("Payment instructions", 50, y);
      doc.fontSize(10).fillColor("#374151").text(invoice.paymentInstructions, 50, y + 16, { width: 495 });
      y = doc.y + 20;
    }
    if (invoice.notes) {
      doc.fontSize(11).fillColor("#111827").text("Notes", 50, y);
      doc.fontSize(10).fillColor("#374151").text(invoice.notes, 50, y + 16, { width: 495 });
      y = doc.y + 20;
    }
    if (settings.invoiceTerms) {
      doc.fontSize(11).fillColor("#111827").text("Terms", 50, y);
      doc.fontSize(9).fillColor("#6b7280").text(settings.invoiceTerms, 50, y + 16, { width: 495 });
    }

    doc.end();
  });
}
