import { notFound } from "next/navigation";
import { Bot } from "lucide-react";
import { HostedAssistant, hostedAssistantMetadata } from "@/components/hosted-assistant";
import { findVerifiedWorkspaceByDomain, getFirstReadyProject, normalizeHost } from "@/lib/workspace";

async function resolveHost(host: string) {
  const domain = normalizeHost(host);
  if (!domain) return null;
  const workspace = await findVerifiedWorkspaceByDomain(domain);
  if (!workspace) return null;
  return { workspace, projectId: await getFirstReadyProject(workspace.userId) };
}

export async function generateMetadata({ params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const resolved = await resolveHost(host);
  if (!resolved?.projectId) return { title: "Chat" };
  return hostedAssistantMetadata(resolved.projectId);
}

export default async function CustomDomainPage({ params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const resolved = await resolveHost(host);
  if (!resolved) notFound();

  if (!resolved.projectId) {
    return (
      <div className="brand-shell flex min-h-screen items-center justify-center px-4 py-16 text-white">
        <div className="brand-panel max-w-md p-8 text-center">
          <span className="brand-icon-chip mx-auto">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-white">Nothing is published yet</h1>
          <p className="mt-2 text-sm text-zinc-400">
            This domain is verified, but there is no live assistant to show. Publish an assistant in
            your dashboard and it will appear here.
          </p>
        </div>
      </div>
    );
  }

  return <HostedAssistant projectId={resolved.projectId} />;
}
