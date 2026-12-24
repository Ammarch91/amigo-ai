import { randomBytes, randomInt } from "crypto";

export function orderNumber(prefix = "BF") {
  const year = new Date().getUTCFullYear();
  const seq = String(randomInt(0, 99999)).padStart(5, "0");
  return `${prefix}-${year}-${seq}`;
}

export function invoiceNumber(prefix = "BF") {
  const year = new Date().getUTCFullYear();
  const seq = String(randomInt(0, 99999)).padStart(5, "0");
  return `${prefix}-INV-${year}-${seq}`;
}

export function subscriptionNumber(prefix = "BF") {
  const year = new Date().getUTCFullYear();
  const seq = String(randomInt(0, 99999)).padStart(5, "0");
  return `${prefix}-SUB-${year}-${seq}`;
}

export function ticketNumber() {
  const seq = String(randomInt(0, 99999)).padStart(5, "0");
  return `BF-TKT-${seq}`;
}

export function transactionId() {
  return `TXN-${randomBytes(8).toString("hex").toUpperCase()}`;
}

export function paymentReference(prefix = "BF") {
  const seq = String(randomInt(0, 999999)).padStart(6, "0");
  return `${prefix}-${seq}`;
}
