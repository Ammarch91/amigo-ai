import { and, asc, eq } from "drizzle-orm";
import { db } from "./db";
import { agents, projects } from "./schema";
import { brandingFromRow, findVerifiedWorkspaceByDomain, normalizeHost } from "./workspace";

export type DomainAssistant = {
  projectId: number;
  title: string;
  assistantName: string;
  businessName: string;
  greeting: string;
};

export type CustomDomainTarget = {
  domain: string;
  userId: string;
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  supportEmail: string;
  chatFooterNote: string;
  hideBranding: boolean;
  assistants: DomainAssistant[];
};

/**
 * A verified domain may be recorded with or without the `www.` prefix while
 * visitors arrive with either, so both spellings are tried.
 */
export function domainCandidates(host: string) {
  const base = normalizeHost(host);
  if (!base) return [];
  const candidates = new Set<string>([base]);
  if (base.startsWith("www.")) candidates.add(base.slice(4));
  else candidates.add(`www.${base}`);
  return [...candidates];
}

export async function resolveCustomDomain(host: string): Promise<CustomDomainTarget | null> {
  for (const candidate of domainCandidates(host)) {
    const workspace = await findVerifiedWorkspaceByDomain(candidate);
    if (!workspace) continue;

    const rows = await db
      .select({
        projectId: projects.id,
        title: projects.title,
        assistantName: agents.name,
        businessName: agents.businessName,
        greeting: agents.greeting,
      })
      .from(projects)
      .innerJoin(agents, eq(agents.projectId, projects.id))
      .where(and(eq(projects.customerId, workspace.userId), eq(agents.status, "ready")))
      .orderBy(asc(projects.id));

    const branding = brandingFromRow(workspace);
    return {
      domain: candidate,
      userId: workspace.userId,
      brandName: branding.brandName,
      logoUrl: branding.logoUrl,
      primaryColor: branding.primaryColor,
      accentColor: branding.accentColor,
      supportEmail: branding.supportEmail,
      chatFooterNote: branding.chatFooterNote,
      hideBranding: branding.hideBranding,
      assistants: rows.map((row) => ({
        projectId: row.projectId,
        title: row.title,
        assistantName: row.assistantName,
        businessName: row.businessName,
        greeting: row.greeting,
      })),
    };
  }
  return null;
}
