import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, twoFactor } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import * as schema from "./schema";
import { sendEmail } from "./email";

const isProd = process.env.NODE_ENV === "production";

function verificationEmailHtml(url: string) {
  return `<div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#0a101b;padding:32px">
  <div style="max-width:520px;margin:0 auto;background:#111a28;border:1px solid #243044;border-radius:16px;padding:32px">
    <p style="margin:0 0 8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#34d399">Amigo AI</p>
    <h1 style="margin:0 0 16px;font-size:22px;color:#ffffff">Confirm your email address</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#a1a1aa">Tap the button below to verify this email address. The link works for 24 hours.</p>
    <a href="${url}" style="display:inline-block;background:linear-gradient(135deg,#047857,#0f766e);color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:10px">Verify email</a>
    <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#71717a">If the button does not work, paste this link into your browser:<br><span style="color:#a1a1aa;word-break:break-all">${url}</span></p>
  </div>
</div>`;
}

export const auth = betterAuth({
  appName: "Amigo AI",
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
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      try {
        await sendEmail({
          to: user.email,
          subject: "Confirm your Amigo AI email address",
          body: [
            `Hi ${user.name || "there"},`,
            "",
            "Confirm this email address to finish setting up your Amigo AI account:",
            url,
            "",
            "The link works for 24 hours. If you did not create an account, you can ignore this email.",
            "",
            "— Amigo AI",
          ].join("\n"),
          html: verificationEmailHtml(url),
        });
      } catch (err) {
        console.error("[auth] verification email failed", err);
      }
    },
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
