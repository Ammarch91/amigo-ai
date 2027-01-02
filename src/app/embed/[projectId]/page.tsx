import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { MessageSquareOff } from "lucide-react";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { PublicAgentChat } from "@/components/public-agent-chat";
import { EmbedCloseButton } from "@/components/embed/embed-close-button";
import { findProjectSettings, googleConfigured } from "@/lib/google";
import { getBrandingForProject } from "@/lib/workspace";
import { fontStack } from "@/lib/chat-design";
import { hostAllowed, parseDomainList } from "@/lib/widget";

export const metadata: Metadata = {
  title: "Chat",
  robots: { index: false, follow: false },
};

function Unavailable({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex h-dvh w-full items-center justify-center bg-[#1a1a1a] p-6 text-center">
      <div className="max-w-xs">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-zinc-400">
          <MessageSquareOff className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-3 text-sm font-semibold text-white">{title}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">{message}</p>
      </div>
    </div>
  );
}

export default async function EmbedPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ host?: string }>;
}) {
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isFinite(id) || id <= 0) {
    return <Unavailable title="Chat unavailable" message="This widget link is not valid." />;
  }

  const rows = await db
    .select({ agent: agents })
    .from(agents)
    .innerJoin(projects, eq(agents.projectId, projects.id))
    .where(eq(agents.projectId, id))
    .limit(1);
  const row = rows[0];
  if (!row) {
    return <Unavailable title="Chat unavailable" message="This assistant no longer exists." />;
  }

  const { agent } = row;
  if (agent.status !== "ready" || !agent.widgetEnabled) {
    return (
      <Unavailable
        title="Chat isn't live yet"
        message="The business hasn't published this assistant. Please contact them directly."
      />
    );
  }

  const allowed = parseDomainList(agent.widgetDomains);
  const requestHeaders = await headers();
  const { host: queryHost } = await searchParams;
  let refererHost = "";
  const referer = requestHeaders.get("referer") ?? "";
  if (referer) {
    try {
      refererHost = new URL(referer).host;
    } catch {
      refererHost = "";
    }
  }
  const embeddingHost = refererHost || queryHost || "";
  if (!hostAllowed(embeddingHost, allowed)) {
    return (
      <Unavailable
        title="This domain isn't allowed"
        message="The business has limited this chat to specific websites. Add this domain to the widget settings to continue."
      />
    );
  }

  const [branding, bookingEnabled] = await Promise.all([
    getBrandingForProject(id),
    googleConfigured()
      ? findProjectSettings(id).then((settings) => Boolean(settings?.bookingEnabled))
      : Promise.resolve(false),
  ]);

  const brandLabel = branding.brandName.trim() || agent.businessName.trim() || "Amigo AI";
  const brandInitial = brandLabel.slice(0, 1).toUpperCase();

  return (
    <div
      className="brand-shell h-dvh w-full overflow-hidden text-white"
      style={
        {
          "--brand-from": branding.primaryColor,
          "--brand-to": branding.accentColor,
          fontFamily: fontStack(branding.chatDesign.font),
          backgroundColor: branding.chatDesign.panelBackground,
        } as React.CSSProperties
      }
    >
      <div className="flex h-full min-h-0 flex-col">
        <header
          className="flex h-14 shrink-0 items-center gap-2.5 border-b px-3 backdrop-blur-xl"
          style={{
            backgroundColor: branding.chatDesign.headerBackground,
            borderColor: branding.chatDesign.borderColor,
            color: branding.chatDesign.headerText,
          }}
        >
          {branding.logoUrl ? (
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.06]">
              <Image
                src={branding.logoUrl}
                alt=""
                width={32}
                height={32}
                className="h-full w-full object-contain p-0.5"
                unoptimized
              />
            </span>
          ) : branding.brandName.trim() ? (
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--brand-from, #c2410c)" }}
            >
              {brandInitial}
            </span>
          ) : (
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#121212]">
              <Image
                src="/brand/amigo-ai-mark.png"
                alt=""
                width={512}
                height={346}
                className="h-5 w-auto"
              />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-sm font-semibold"
              style={{ color: branding.chatDesign.headerText }}
            >
              {agent.name || brandLabel}
            </p>
            <p
              className="truncate text-[11px]"
              style={{ color: branding.chatDesign.headerText, opacity: 0.65 }}
            >
              {agent.businessName || branding.brandName || "AI assistant"}
            </p>
          </div>
          <EmbedCloseButton />
        </header>

        <div className="min-h-0 flex-1">
          <PublicAgentChat
            projectId={id}
            variant="embed"
            design={branding.chatDesign}
            logoUrl={branding.logoUrl}
            welcomeMessage={branding.welcomeMessage}
            bookingEnabled={bookingEnabled}
            source="widget"
            host={embeddingHost}
            agent={{
              name: agent.name,
              businessName: agent.businessName,
              greeting: agent.greeting,
              conversationQuestions: agent.conversationQuestions ?? [],
            }}
          />
        </div>

        <footer
          className="shrink-0 border-t px-3 py-2 text-center text-[11px] text-zinc-600"
          style={{ borderColor: branding.chatDesign.borderColor }}
        >
          {branding.chatFooterNote.trim() ? (
            <p className="mb-1 truncate text-zinc-500">{branding.chatFooterNote}</p>
          ) : null}
          {branding.supportEmail ? (
            <a
              href={`mailto:${branding.supportEmail}`}
              className="text-orange-300 hover:text-orange-200"
            >
              {branding.supportEmail}
            </a>
          ) : null}
          {branding.hideBranding ? null : <p className={branding.supportEmail ? "mt-1" : ""}>Powered by Amigo AI</p>}
        </footer>
      </div>
    </div>
  );
}
