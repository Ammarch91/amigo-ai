import { timingSafeEqual } from "crypto";
import { parseReplyToken } from "./lead-rescue";

export type InboundAuthResult = "ok" | "unconfigured" | "unauthorized";

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (!a || !b || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Inbound webhook auth. Providers that cannot set headers (Mailgun, SendGrid)
 * pass the secret as `?key=`. Header auth still works for manual calls.
 */
export function checkInboundAuth(
  req: Request,
  secretNames: string[] = ["LEAD_RESCUE_WEBHOOK_SECRET", "CRON_SECRET"],
): InboundAuthResult {
  const secret =
    secretNames
      .map((name) => process.env[name]?.trim() ?? "")
      .find((value) => value.length > 0) ?? "";
  if (!secret) return "unconfigured";

  const header = req.headers.get("authorization") ?? "";
  const key = req.headers.get("x-rescue-secret") ?? "";
  const queryKey = new URL(req.url).searchParams.get("key") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (safeEqual(bearer, secret) || safeEqual(key, secret) || safeEqual(queryKey, secret)) {
    return "ok";
  }
  return "unauthorized";
}

export function emailFromValue(value: string) {
  const angled = value.match(/<([^>]+)>/);
  const raw = (angled ? angled[1] : value).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return "";
  return raw;
}

/** Extracts the signed reply token from any address that uses reply+<token>@ */
export function replyTokenFromValues(values: string[]): number | null {
  for (const value of values) {
    const match = value.match(/reply\+([A-Za-z0-9_.\-]+)@/i);
    if (!match) continue;
    const enrollmentId = parseReplyToken(match[1]);
    if (enrollmentId) return enrollmentId;
  }
  return null;
}

export function pickField(fields: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    const direct = fields[key];
    if (direct) return direct;
    const lower = Object.keys(fields).find(
      (candidate) => candidate.toLowerCase() === key.toLowerCase(),
    );
    if (lower && fields[lower]) return fields[lower];
  }
  return "";
}

/**
 * Normalises JSON and form payloads (Mailgun, SendGrid Inbound Parse, Postmark,
 * Resend) into a flat string map.
 */
export async function readInboundFields(req: Request): Promise<Record<string, string>> {
  const contentType = req.headers.get("content-type") ?? "";
  const fields: Record<string, string> = {};

  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => null)) as unknown;
    if (body && typeof body === "object") {
      for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
        if (typeof value === "string") fields[key] = value;
        else if (typeof value === "number") fields[key] = String(value);
        else if (Array.isArray(value)) {
          const first = value.find((entry) => typeof entry === "string");
          if (typeof first === "string") fields[key] = first;
        }
      }
    }
    return fields;
  }

  if (contentType.includes("form")) {
    const form = await req.formData().catch(() => null);
    if (form) {
      for (const [key, value] of form.entries()) {
        if (typeof value === "string") fields[key] = value;
      }
    }
  }
  return fields;
}
