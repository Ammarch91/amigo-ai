import { eq } from "drizzle-orm";
import { db } from "./db";
import { settings } from "./schema";

export type BusinessSettings = {
  businessName: string;
  legalName: string;
  email: string;
  phone: string;
  website: string;
  logoUrl: string;
  address: string;
  country: string;
  supportedCurrencies: string[];
  defaultCurrency: string;
  taxEnabled: boolean;
  taxRateBps: number;
  invoicePrefix: string;
  invoiceTerms: string;
  orderPrefix: string;
  payoneer: {
    enabled: boolean;
    accountName: string;
    accountEmail: string;
    paymentLink: string;
    paymentInstructions: string;
    referencePrefix: string;
    autoCollection: boolean;
    mode: "manual_request" | "payment_link";
  };
  emailNotifications: {
    enabled: boolean;
    provider: string;
    fromAddress: string;
  };
  security: {
    adminSetupComplete: boolean;
  };
};

export const defaultSettings: BusinessSettings = {
  businessName: "BotFlow AI",
  legalName: "BotFlow AI",
  email: "",
  phone: "",
  website: "",
  logoUrl: "",
  address: "",
  country: "",
  supportedCurrencies: ["USD"],
  defaultCurrency: "USD",
  taxEnabled: false,
  taxRateBps: 0,
  invoicePrefix: "BF",
  invoiceTerms: "Payment due within the stated due date.",
  orderPrefix: "BF",
  payoneer: {
    enabled: false,
    accountName: "",
    accountEmail: "",
    paymentLink: "",
    paymentInstructions:
      "Pay via Payoneer using the payment reference shown on your invoice. Send the receipt to us so we can verify and release your project.",
    referencePrefix: "BF",
    autoCollection: false,
    mode: "manual_request",
  },
  emailNotifications: {
    enabled: false,
    provider: "console",
    fromAddress: "",
  },
  security: {
    adminSetupComplete: false,
  },
};

export async function getSettings(): Promise<BusinessSettings> {
  const rows = await db.select().from(settings);
  const merged: BusinessSettings = structuredClone(defaultSettings);
  for (const row of rows) {
    const value = row.value as Record<string, unknown>;
    if (row.key === "business") {
      Object.assign(merged, value);
    } else if (row.key === "payoneer") {
      merged.payoneer = { ...merged.payoneer, ...(value as object) } as BusinessSettings["payoneer"];
    } else if (row.key === "email") {
      merged.emailNotifications = {
        ...merged.emailNotifications,
        ...(value as object),
      } as BusinessSettings["emailNotifications"];
    } else if (row.key === "security") {
      merged.security = { ...merged.security, ...(value as object) } as BusinessSettings["security"];
    }
  }
  return merged;
}

export async function saveSettings(patch: {
  business?: Partial<BusinessSettings>;
  payoneer?: Partial<BusinessSettings["payoneer"]>;
  email?: Partial<BusinessSettings["emailNotifications"]>;
  security?: Partial<BusinessSettings["security"]>;
}) {
  const existing = await db.select().from(settings);
  const current = Object.fromEntries(existing.map((r) => [r.key, r.value]));

  const upserts: (typeof settings.$inferInsert)[] = [];

  if (patch.business) {
    upserts.push({
      key: "business",
      value: { ...(current.business as object | undefined), ...patch.business } as never,
    });
  }
  if (patch.payoneer) {
    upserts.push({
      key: "payoneer",
      value: { ...(current.payoneer as object | undefined), ...patch.payoneer } as never,
    });
  }
  if (patch.email) {
    upserts.push({
      key: "email",
      value: { ...(current.email as object | undefined), ...patch.email } as never,
    });
  }
  if (patch.security) {
    upserts.push({
      key: "security",
      value: { ...(current.security as object | undefined), ...patch.security } as never,
    });
  }

  for (const row of upserts) {
    await db
      .insert(settings)
      .values(row)
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: row.value, updatedAt: new Date() },
      });
  }
}
