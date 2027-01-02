import { randomBytes } from "node:crypto";
import { resolveTxt } from "node:dns/promises";
import { and, eq, isNotNull, ne } from "drizzle-orm";
import { db } from "./db";
import { agents, projects, workspaceSettings } from "./schema";
import { getUserPlan, hasPlanFeature } from "./plans";
import { logoAssetPath } from "./assets";
import type { ChatDesign } from "./chat-design";
import {
  defaultChatDesign,
  normalizeChatDesign,
  normalizeWelcomeMessage,
} from "./chat-design";

export const DEFAULT_PRIMARY_COLOR = "#c2410c";
export const DEFAULT_ACCENT_COLOR = "#fb923c";

export type WorkspaceRow = typeof workspaceSettings.$inferSelect;

export type WorkspaceBranding = {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  supportEmail: string;
  chatFooterNote: string;
  welcomeMessage: string;
  chatDesign: ChatDesign;
  hideBranding: boolean;
};

export type WorkspaceData = WorkspaceBranding & {
  customDomain: string;
  domainToken: string;
  domainVerifiedAt: string | null;
  logoAssetId: number | null;
  logoPreviewUrl: string;
};

export function defaultBranding(): WorkspaceBranding {
  return {
    brandName: "",
    logoUrl: "",
    primaryColor: DEFAULT_PRIMARY_COLOR,
    accentColor: DEFAULT_ACCENT_COLOR,
    supportEmail: "",
    chatFooterNote: "",
    welcomeMessage: "",
    chatDesign: defaultChatDesign(),
    hideBranding: false,
  };
}

export function defaultWorkspaceData(): WorkspaceData {
  return {
    ...defaultBranding(),
    customDomain: "",
    domainToken: "",
    domainVerifiedAt: null,
    logoAssetId: null,
    logoPreviewUrl: "",
  };
}

export function serializeWorkspace(row: WorkspaceRow | null): WorkspaceData {
  if (!row) return defaultWorkspaceData();
  return {
    brandName: row.brandName,
    logoUrl: row.logoUrl,
    primaryColor: row.primaryColor || DEFAULT_PRIMARY_COLOR,
    accentColor: row.accentColor || DEFAULT_ACCENT_COLOR,
    supportEmail: row.supportEmail,
    chatFooterNote: row.chatFooterNote,
    welcomeMessage: normalizeWelcomeMessage(row.welcomeMessage),
    chatDesign: normalizeChatDesign(row.chatDesign),
    hideBranding: row.hideBranding,
    customDomain: row.customDomain,
    domainToken: row.domainToken,
    domainVerifiedAt: row.domainVerifiedAt ? row.domainVerifiedAt.toISOString() : null,
    logoAssetId: row.logoAssetId ?? null,
    logoPreviewUrl: row.logoAssetId ? logoAssetPath(row.userId, row.logoAssetId) : row.logoUrl,
  };
}

export function brandingFromRow(row: WorkspaceRow | null): WorkspaceBranding {
  const data = serializeWorkspace(row);
  return {
    brandName: data.brandName,
    logoUrl: data.logoPreviewUrl,
    primaryColor: data.primaryColor,
    accentColor: data.accentColor,
    supportEmail: data.supportEmail,
    chatFooterNote: data.chatFooterNote,
    welcomeMessage: data.welcomeMessage,
    chatDesign: data.chatDesign,
    hideBranding: data.hideBranding,
  };
}

export async function getWorkspace(userId: string) {
  const rows = await db
    .select()
    .from(workspaceSettings)
    .where(eq(workspaceSettings.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getOrCreateWorkspace(userId: string) {
  const existing = await getWorkspace(userId);
  if (existing) return existing;
  await db.insert(workspaceSettings).values({ userId }).onConflictDoNothing();
  return (await getWorkspace(userId))!;
}

export async function getBrandingForProject(projectId: number): Promise<WorkspaceBranding> {
  const rows = await db
    .select({ workspace: workspaceSettings, customerId: projects.customerId })
    .from(projects)
    .leftJoin(workspaceSettings, eq(workspaceSettings.userId, projects.customerId))
    .where(eq(projects.id, projectId))
    .limit(1);
  const row = rows[0];
  const branding = brandingFromRow(row?.workspace ?? null);
  if (!row) return branding;
  const plan = await getUserPlan(row.customerId);
  return {
    ...branding,
    hideBranding: branding.hideBranding && hasPlanFeature(plan, "whiteLabel"),
  };
}

export function isValidHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

export function normalizeDomain(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "")
    .replace(/^www\./, "");
}

export function isValidDomain(domain: string) {
  if (!domain || domain.length > 253) return false;
  if (domain === "localhost" || domain.endsWith(".local")) return false;
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(domain);
}

export function normalizeHost(host: string | null | undefined) {
  if (!host) return "";
  return host.split(",")[0]!.trim().toLowerCase().replace(/:\d+$/, "");
}

export function newDomainToken() {
  return `amigo-verify=${randomBytes(16).toString("hex")}`;
}

/**
 * The DNS host that holds the verification TXT record for a given token.
 * Workspaces created before the Amigo rename still carry a `botflow-verify=`
 * token, so they keep being verified at the legacy host.
 */
export function domainVerifyHost(domain: string, token: string) {
  const legacy = token.startsWith("botflow-verify=");
  return `${legacy ? "_botflow-verify" : "_amigo-verify"}.${domain}`;
}

export async function domainTakenByOther(domain: string, userId: string) {
  const rows = await db
    .select({ id: workspaceSettings.id })
    .from(workspaceSettings)
    .where(and(eq(workspaceSettings.customDomain, domain), ne(workspaceSettings.userId, userId)))
    .limit(1);
  return Boolean(rows[0]);
}

export async function findVerifiedWorkspaceByDomain(host: string) {
  const domain = normalizeHost(host);
  if (!isValidDomain(domain)) return null;
  const rows = await db
    .select()
    .from(workspaceSettings)
    .where(
      and(
        eq(workspaceSettings.customDomain, domain),
        isNotNull(workspaceSettings.domainVerifiedAt),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const plan = await getUserPlan(row.userId);
  if (!hasPlanFeature(plan, "customDomain")) return null;
  if (plan.limits.maxCustomDomains !== null && plan.limits.maxCustomDomains <= 0) return null;
  return row;
}

export async function getFirstReadyProject(userId: string) {
  const rows = await db
    .select({ id: projects.id })
    .from(projects)
    .innerJoin(agents, eq(agents.projectId, projects.id))
    .where(and(eq(projects.customerId, userId), eq(agents.status, "ready")))
    .limit(1);
  return rows[0]?.id ?? null;
}

export async function verifyDomainToken(domain: string, token: string) {
  // Check the host matching this token, plus the legacy host for compatibility.
  const hosts = new Set([domainVerifyHost(domain, token), `_botflow-verify.${domain}`]);
  for (const host of hosts) {
    try {
      const records = await resolveTxt(host);
      const flat = records.map((chunks) => chunks.join(""));
      if (flat.some((record) => record.includes(token))) return true;
    } catch {
      continue;
    }
  }
  return false;
}
