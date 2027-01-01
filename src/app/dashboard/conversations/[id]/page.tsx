import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, MessagesSquare } from "lucide-react";
import { getSession } from "@/lib/session";
import { BackLink, PageHeader, StatusBadge } from "@/components/ui-blocks";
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
      <BackLink href="/dashboard/conversations">Back to conversations</BackLink>
      <div className="mt-4">
        <PageHeader
          eyebrow="Conversation"
          title={visitorLabel}
          icon={<MessagesSquare className="h-5 w-5" aria-hidden="true" />}
          description={[
            conversation.visitorEmail,
            projectTitle,
            formatDateTime(conversation.createdAt),
          ]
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
            <div className="flex items-center gap-2.5">
              <span className="brand-icon-chip h-8 w-8 rounded-lg">
                <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Transcript
              </h2>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-500">
              {messages.length} message{messages.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="mt-5">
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
            <dl className="mt-4 space-y-3.5">
              <div>
                <dt className="text-xs text-zinc-500">Assistant</dt>
                <dd className="mt-1">
                  <Link
                    href={`/dashboard/projects/${conversation.projectId}`}
                    className="font-medium text-emerald-300 transition hover:text-emerald-200"
                  >
                    {projectTitle}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={conversation.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Started</dt>
                <dd className="mt-1 text-zinc-200">{formatDateTime(conversation.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Last message</dt>
                <dd className="mt-1 text-zinc-200">{formatDateTime(conversation.lastMessageAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Visitor</dt>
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
                className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/20"
              >
                View captured lead <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <p className="mt-5 rounded-xl border border-white/[0.07] bg-black/20 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-500">
                This visitor hasn&apos;t submitted their details yet.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
