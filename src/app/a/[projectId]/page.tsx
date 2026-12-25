import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Bot } from "lucide-react";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { PublicAgentChat } from "@/components/public-agent-chat";
import { findProjectSettings, googleConfigured } from "@/lib/google";
import { getBrandingForProject } from "@/lib/workspace";

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isFinite(id)) return { title: "Chat" };
  const rows = await db
    .select({ name: agents.name, businessName: agents.businessName })
    .from(agents)
    .where(eq(agents.projectId, id))
    .limit(1);
  const agent = rows[0];
  if (!agent || !agent.name) return { title: "Chat" };
  return {
    title: agent.businessName ? `${agent.name} — ${agent.businessName}` : agent.name,
  };
}

export default async function PublicAgentPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isFinite(id)) notFound();

  const rows = await db
    .select({
      agent: agents,
      projectTitle: projects.title,
    })
    .from(agents)
    .innerJoin(projects, eq(agents.projectId, projects.id))
    .where(eq(agents.projectId, id))
    .limit(1);
  const row = rows[0];
  if (!row) notFound();

  const { agent } = row;
  const available = agent.status === "ready";
  const [branding, bookingEnabled] = await Promise.all([
    getBrandingForProject(id),
    available && googleConfigured()
      ? findProjectSettings(id).then((settings) => Boolean(settings?.bookingEnabled))
      : Promise.resolve(false),
  ]);
  const brandLabel = branding.brandName.trim() || "BotFlow AI";
  const brandInitial = brandLabel.slice(0, 1).toUpperCase();

  return (
    <div
      className="flex min-h-screen flex-col bg-[#05040a] text-white"
      style={
        {
          "--brand-from": branding.primaryColor,
          "--brand-to": branding.accentColor,
        } as React.CSSProperties
      }
    >
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {branding.logoUrl ? (
              <Image
                src={branding.logoUrl}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg object-cover"
              />
            ) : branding.brandName.trim() ? (
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold text-white"
                style={{
                  backgroundImage:
                    "linear-gradient(135deg, var(--brand-from, #7c3aed), var(--brand-to, #d946ef))",
                }}
              >
                {brandInitial}
              </span>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600">
                <Bot className="h-4 w-4 text-white" />
              </span>
            )}
            {branding.brandName.trim() ? (
              <span className="truncate text-sm font-semibold text-white">{brandLabel}</span>
            ) : (
              <span className="text-sm font-semibold text-white">
                BotFlow <span className="brand-gradient-text">AI</span>
              </span>
            )}
          </Link>
          {available && (
            <span className="max-w-[55%] truncate text-xs text-zinc-400">
              {agent.businessName || agent.name}
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {available ? (
          <>
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {agent.name || "AI assistant"}
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400">
                {agent.businessName
                  ? `Chat with ${agent.businessName}'s AI assistant.`
                  : "Ask a question and get an instant answer."}
              </p>
            </div>
            <PublicAgentChat
              projectId={id}
              bookingEnabled={bookingEnabled}
              agent={{
                name: agent.name,
                businessName: agent.businessName,
                greeting: agent.greeting,
                conversationQuestions: agent.conversationQuestions ?? [],
              }}
            />
          </>
        ) : (
          <div className="brand-card p-8 text-center sm:p-12">
            <h1 className="text-xl font-semibold text-white">This chat isn&apos;t available yet</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              The owner hasn&apos;t published this assistant. Please check back later or contact the
              business directly.
            </p>
          </div>
        )}
      </main>

      <footer className="border-t border-white/10 px-4 py-5 text-center text-xs text-zinc-600">
        {branding.chatFooterNote.trim() ? (
          <p className="mx-auto mb-2 max-w-md text-zinc-500">{branding.chatFooterNote}</p>
        ) : null}
        {branding.supportEmail ? (
          <p className="mb-2">
            <a
              href={`mailto:${branding.supportEmail}`}
              className="text-violet-300 hover:text-violet-200"
            >
              {branding.supportEmail}
            </a>
          </p>
        ) : null}
        {branding.hideBranding ? <p>{brandLabel}</p> : <p>Powered by BotFlow AI</p>}
      </footer>
    </div>
  );
}
