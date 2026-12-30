import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { LeadTranscript } from "@/components/leads/lead-transcript";
import { ConversationStatusButton } from "@/components/conversations/conversation-status-button";
import { getConversationForUser } from "@/lib/conversations";
import { formatDateTime } from "@/lib/format";
import type { LeadTranscriptMessage } from "@/lib/leads";

export const metadata = { title: "Conversation" };

export default async function DashboardConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const conversationId = Number(id);
  if (!Number.isFinite(conversationId)) notFound();

  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const data = await getConversationForUser(conversationId, session.user.id);
  if (!data) notFound();
  const { conversation, projectTitle, messages } = data;

  const visitorLabel = conversation.visitorName.trim() || "Anonymous visitor";

  return (
    <div>
      <Link
        href="/dashboard/conversations"
        className="text-sm text-violet-300 hover:text-violet-200"
      >
        ← Back to conversations
      </Link>
      <div className="mt-4">
        <PageHeader
          title={visitorLabel}
          description={[conversation.visitorEmail, projectTitle, formatDateTime(conversation.createdAt)]
            .filter(Boolean)
            .join(" · ")}
          action={
            <ConversationStatusButton
              conversationId={conversation.id}
              status={conversation.status}
            />
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="brand-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Transcript
            </h2>
            <span className="text-xs text-zinc-500">
              {messages.length} message{messages.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="mt-4">
            <LeadTranscript
              transcript={messages.map((message) => ({
                role: message.role as LeadTranscriptMessage["role"],
                content: message.content,
              }))}
            />
          </div>
        </div>

        <aside className="space-y-6">
          <div className="brand-card h-fit p-6 text-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Summary
            </h2>
            <dl className="mt-4 space-y-3">
              <div>
                <dt className="text-zinc-500">Assistant</dt>
                <dd className="mt-1">
                  <Link
                    href={`/dashboard/projects/${conversation.projectId}`}
                    className="text-violet-300"
                  >
                    {projectTitle}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">Status</dt>
                <dd className="mt-1 capitalize text-zinc-200">{conversation.status}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Started</dt>
                <dd className="mt-1 text-zinc-200">{formatDateTime(conversation.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Last message</dt>
                <dd className="mt-1 text-zinc-200">{formatDateTime(conversation.lastMessageAt)}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Visitor</dt>
                <dd className="mt-1 text-zinc-200">
                  {conversation.visitorName.trim() || conversation.visitorEmail ? (
                    <>
                      {conversation.visitorName || "—"}
                      <span className="block break-all text-xs text-zinc-500">
                        {conversation.visitorEmail}
                      </span>
                    </>
                  ) : (
                    <span className="text-zinc-500">No contact details shared</span>
                  )}
                </dd>
              </div>
            </dl>

            {conversation.leadId ? (
              <Link
                href={`/dashboard/leads/${conversation.leadId}`}
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2 text-sm font-medium text-violet-200 transition hover:bg-violet-500/20"
              >
                View captured lead
              </Link>
            ) : (
              <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-zinc-500">
                This visitor hasn&apos;t submitted their details yet.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
