import { NextResponse } from "next/server";
import { getSession, isAdmin } from "./session";
import { audit } from "./audit";
import { clientKey, rateLimit } from "./rate-limit";
import { reportError } from "./observability";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error: message, ...extra }, { status });
}

export function handleError(err: unknown) {
  console.error("[api]", err);
  void reportError(err, { scope: "api" }).catch(() => undefined);
  if (err instanceof Error && err.message.includes("duplicate key")) {
    return fail("That record already exists.", 409);
  }
  return fail("Something went wrong. Please try again.", 500);
}

export async function requireAdminSession() {
  const session = await getSession();
  if (!session?.user) return { error: fail("Sign in required.", 401) } as const;
  if (!isAdmin(session.user)) return { error: fail("Not authorized.", 403) } as const;
  return { session } as const;
}

export async function requireCustomerSession() {
  const session = await getSession();
  if (!session?.user) return { error: fail("Sign in required.", 401) } as const;
  return { session } as const;
}

export async function guardRateLimit(
  req: Request,
  scope: string,
  limit = 30,
  windowMs = 60_000,
) {
  const result = await rateLimit(clientKey(req, scope), limit, windowMs);
  if (!result.ok) {
    return fail(`Too many requests. Try again in ${result.retryAfterSeconds}s.`, 429, {
      retryAfter: result.retryAfterSeconds,
    });
  }
  return null;
}

export async function logAdminAction(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string | number | null,
  metadata?: Record<string, unknown>,
) {
  await audit({
    actorId,
    actorRole: "admin",
    action,
    entityType,
    entityId,
    metadata,
  });
}
