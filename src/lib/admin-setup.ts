/**
 * Create (or promote) the first BotFlow AI admin.
 *
 * Credentials are NEVER hardcoded. Provide them via environment variables:
 *   ADMIN_EMAIL     required
 *   ADMIN_PASSWORD  required, minimum 8 characters
 *   ADMIN_NAME      optional (defaults to "BotFlow Admin")
 *
 * Usage:
 *   ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='a-strong-password' bun run admin:setup
 *
 * Safe to re-run: if the user already exists their role is set to admin, but
 * their password is only set when the account has no credential password yet.
 */
import "dotenv/config";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "./db";
import { settings } from "./schema";
import { user, account } from "./schema/auth-schema";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "BotFlow Admin";

  if (!email || !password) {
    console.error(
      "Missing credentials.\n" +
        "Set ADMIN_EMAIL and ADMIN_PASSWORD, then run:\n" +
        "  ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='a-strong-password' bun run admin:setup",
    );
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  const existing = await db.select().from(user).where(eq(user.email, email)).limit(1);
  let userId: string;

  if (existing[0]) {
    userId = existing[0].id;
    await db
      .update(user)
      .set({ role: "admin", updatedAt: new Date() })
      .where(eq(user.id, userId));
    const accounts = await db.select().from(account).where(eq(account.userId, userId));
    const credential = accounts.find((a) => a.providerId === "credential");
    if (!credential) {
      await db.insert(account).values({
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: await hashPassword(password),
      });
      console.info("Existing user promoted to admin and a credential password was set.");
    } else {
      console.info("Existing user promoted to admin. Password left unchanged.");
    }
  } else {
    userId = randomUUID();
    await db.insert(user).values({
      id: userId,
      name,
      email,
      emailVerified: true,
      role: "admin",
    });
    await db.insert(account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: await hashPassword(password),
    });
    console.info("Admin user created.");
  }

  await db
    .insert(settings)
    .values({ key: "security", value: { adminSetupComplete: true } })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: { adminSetupComplete: true }, updatedAt: new Date() },
    });

  console.info(`Admin ready: ${email}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Admin setup failed:", err);
  process.exit(1);
});
