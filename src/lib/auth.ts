import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import * as schema from "./schema";

const isProd = process.env.NODE_ENV === "production";

export const auth = betterAuth({
  appName: "BotFlow AI",
  baseURL: process.env.BETTER_AUTH_URL
    ? process.env.BETTER_AUTH_URL
    : {
        allowedHosts: ["*"],
        protocol: "auto",
      },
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
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          try {
            await db
              .insert(schema.customerProfiles)
              .values({ userId: createdUser.id })
              .onConflictDoNothing();
            await db.insert(schema.notifications).values({
              audience: "admin",
              type: "customer_registered",
              title: `New customer: ${createdUser.name}`,
              body: createdUser.email,
              link: `/admin/customers/${createdUser.id}`,
            });
          } catch (err) {
            console.error("[auth] post-signup hook failed", err);
          }
        },
      },
    },
  },
  advanced: {
    trustedProxyHeaders: true,
    defaultCookieAttributes: isProd
      ? undefined
      : { sameSite: "none", secure: true },
  },
  trustedOrigins: [
    "*",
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
