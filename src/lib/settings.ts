import { eq } from "drizzle-orm";
import { db } from "./db";
import { settings } from "./schema";

export type BusinessSettings = {
  businessName: string;
  legalName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  defaultCurrency: string;
  taxEnabled: boolean;
  taxRateBps: number;
  invoicePrefix: string;
  invoiceTerms: string;
  orderPrefix: string;
  emailNotifications: {
    enabled: boolean;
    provider: string;
    fromAddress: string;
  };
};

export const defaultSettings: BusinessSettings = {
  businessName: "Amigo AI",
  legalName: "Amigo AI",
  email: "",
  phone: "",
  website: "",
  address: "",
  defaultCurrency: "USD",
  taxEnabled: false,
  taxRateBps: 0,
  invoicePrefix: "AM",
  invoiceTerms: "Payment due within the stated due date.",
  orderPrefix: "AM",
  emailNotifications: {
    enabled: false,
    provider: "console",
    fromAddress: "",
  },
};

export async function getSettings(): Promise<BusinessSettings> {
  const rows = await db.select().from(settings);
  const merged: BusinessSettings = structuredClone(defaultSettings);
  for (const row of rows) {
    const value = row.value as Record<string, unknown>;
    if (row.key === "business") {
      Object.assign(merged, value);
    } else if (row.key === "email") {
      merged.emailNotifications = {
        ...merged.emailNotifications,
        ...(value as object),
      } as BusinessSettings["emailNotifications"];
    }
  }
  return merged;
}

export async function saveSettings(patch: {
  business?: Partial<BusinessSettings>;
  email?: Partial<BusinessSettings["emailNotifications"]>;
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
  if (patch.email) {
    upserts.push({
      key: "email",
      value: { ...(current.email as object | undefined), ...patch.email } as never,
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
