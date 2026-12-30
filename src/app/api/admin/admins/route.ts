import { randomUUID } from "crypto";
import { z } from "zod";
import { and, count, eq, isNull, or } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import { account, session, user as users } from "@/lib/schema";
import { fail, handleError, ok, requireAdminSession, logAdminAction } from "@/lib/api";

const emailSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.email(),
);

async function activeAdminCount() {
  const [row] = await db
    .select({ value: count() })
    .from(users)
    .where(
      and(eq(users.role, "admin"), or(eq(users.banned, false), isNull(users.banned))),
    );
  return Number(row?.value ?? 0);
}

export async function POST(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(160),
        email: emailSchema,
        password: z.string().min(8).max(200),
      })
      .safeParse(body);
    if (!parsed.success) {
      return fail("Enter a name, a valid email and a password of at least 8 characters.", 422);
    }

    const { name, email, password } = parsed.data;
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (existing) {
      if (existing.role === "admin") {
        return fail("That email already belongs to an admin.", 409);
      }
      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({ role: "admin", banned: false, banReason: null, banExpires: null })
          .where(eq(users.id, existing.id));
        const [credential] = await tx
          .select()
          .from(account)
          .where(and(eq(account.userId, existing.id), eq(account.providerId, "credential")))
          .limit(1);
        if (!credential) {
          await tx.insert(account).values({
            id: randomUUID(),
            accountId: existing.id,
            providerId: "credential",
            userId: existing.id,
            password: await hashPassword(password),
          });
        }
      });
      await logAdminAction(auth.session.user.id, "admin.promote", "admin", existing.id, { email });
      return ok({ promoted: true });
    }

    const userId = randomUUID();
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        role: "admin",
      });
      await tx.insert(account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
    });
    await logAdminAction(auth.session.user.id, "admin.create", "admin", userId, { email });
    return ok({ created: true, id: userId });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const parsed = z
      .object({
        id: z.string().min(1),
        action: z.enum(["promote", "demote", "ban", "unban"]),
        banReason: z.string().trim().max(300).optional(),
      })
      .safeParse(body);
    if (!parsed.success) return fail("Invalid admin update.", 422);

    const { id, action, banReason } = parsed.data;
    const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!target) return fail("User not found.", 404);

    const isSelf = target.id === auth.session.user.id;

    if (action === "promote") {
      if (target.role === "admin") return fail("That user is already an admin.", 409);
      await db
        .update(users)
        .set({ role: "admin", banned: false, banReason: null, banExpires: null })
        .where(eq(users.id, id));
      await logAdminAction(auth.session.user.id, "admin.promote", "admin", id, {
        email: target.email,
      });
      return ok({ updated: true });
    }

    if (action === "demote") {
      if (isSelf) return fail("You can't remove your own admin access.", 400);
      if (target.role !== "admin") return fail("That user is not an admin.", 400);
      if ((await activeAdminCount()) <= 1) return fail("At least one admin is required.", 400);
      await db.transaction(async (tx) => {
        await tx.update(users).set({ role: "customer" }).where(eq(users.id, id));
        await tx.delete(session).where(eq(session.userId, id));
      });
      await logAdminAction(auth.session.user.id, "admin.demote", "admin", id, {
        email: target.email,
      });
      return ok({ updated: true });
    }

    if (action === "ban") {
      if (isSelf) return fail("You can't suspend your own account.", 400);
      if (target.role === "admin" && (await activeAdminCount()) <= 1) {
        return fail("At least one admin is required.", 400);
      }
      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({ banned: true, banReason: banReason || "Suspended by an administrator." })
          .where(eq(users.id, id));
        await tx.delete(session).where(eq(session.userId, id));
      });
      await logAdminAction(auth.session.user.id, "admin.ban", "admin", id, {
        email: target.email,
      });
      return ok({ updated: true });
    }

    await db
      .update(users)
      .set({ banned: false, banReason: null, banExpires: null })
      .where(eq(users.id, id));
    await logAdminAction(auth.session.user.id, "admin.unban", "admin", id, {
      email: target.email,
    });
    return ok({ updated: true });
  } catch (err) {
    return handleError(err);
  }
}
