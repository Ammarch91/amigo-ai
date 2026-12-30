/**
 * Payoneer integration.
 *
 * Amigo AI collects through the owner's Payoneer business account. This
 * module intentionally does NOT call Payoneer endpoints: Payoneer's public
 * API access is limited to certain account types and no official API
 * credentials are configured for this deployment.
 *
 * What it does instead is a safe, fully tracked manual workflow:
 *   1. Admin creates a payment request for an order/invoice/subscription.
 *   2. The customer receives the amount, currency, reference and instructions.
 *   3. The customer pays on their own Payoneer account / via the account's
 *      payment link if the business has one configured.
 *   4. Admin independently verifies the payment in Payoneer and records it.
 *
 * Automated recurring collection is therefore NOT available. Subscriptions are
 * "manually invoiced recurring services": a schedule generates invoices and
 * payment requests, and the admin verifies each payment.
 */

import { getSettings } from "./settings";
import { paymentReference } from "./ids";

export type PaymentRequest = {
  provider: "payoneer";
  mode: "manual_request" | "payment_link";
  automatedCollection: false;
  amountCents: number;
  currency: string;
  reference: string;
  paymentLink: string | null;
  instructions: string;
  accountName: string;
  accountEmail: string;
};

export async function buildPaymentRequest(input: {
  amountCents: number;
  currency?: string;
}): Promise<PaymentRequest> {
  const settings = await getSettings();
  const currency = input.currency ?? settings.defaultCurrency;

  return {
    provider: "payoneer",
    mode: settings.payoneer.mode,
    automatedCollection: false,
    amountCents: input.amountCents,
    currency,
    reference: paymentReference(settings.payoneer.referencePrefix || "AM"),
    paymentLink:
      settings.payoneer.mode === "payment_link" ? settings.payoneer.paymentLink || null : null,
    instructions: settings.payoneer.paymentInstructions,
    accountName: settings.payoneer.accountName,
    accountEmail: settings.payoneer.accountEmail,
  };
}

export function paymentInstructionsBlock(request: PaymentRequest, label: string) {
  const lines = [
    `${label} — Payoneer`,
    `Amount: ${(request.amountCents / 100).toFixed(2)} ${request.currency}`,
    `Payment reference: ${request.reference}`,
  ];
  if (request.paymentLink) lines.push(`Payment link: ${request.paymentLink}`);
  if (request.accountName) lines.push(`Pay to: ${request.accountName}`);
  if (request.accountEmail) lines.push(`Payoneer account email: ${request.accountEmail}`);
  lines.push(request.instructions);
  return lines.join("\n");
}
