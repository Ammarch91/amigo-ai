import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import * as schema from "./schema";

const isProd = process.env.NODE_ENV === "production";

export const auth = betterAuth({
  appName: "BotFlow AI",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  plugins: [
    admin({
      adminRoles: ["admin"],
      defaultRole: "customer",
    }),
    twoFactor(),
    nextCookies(),
  ],
  advanced: {
    defaultCookieAttributes: isProd
      ? undefined
      : { sameSite: "none", secure: true },
  },
  trustedOrigins: [
    "http://localhost:4000",
    "http://localhost:3000",
    "https://*.ideavo.ai",
    "https://*.app",
    "https://*.dev",
    "https://*.ai",
  ],
  secret: process.env.BETTER_AUTH_SECRET,
});

export type Session = typeof auth.$Infer.Session;
export type AuthUser = typeof auth.$Infer.Session.user;
