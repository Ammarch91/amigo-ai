import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Bot, MessageSquare } from "lucide-react";
import { HostedAssistant, hostedAssistantMetadata } from "@/components/hosted-assistant";
import { resolveCustomDomain } from "@/lib/domain-routing";

export async function generateMetadata({ params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const target = await resolveCustomDomain(host);
  if (!target?.assistants.length) return { title: "Chat" };
  if (target.assistants.length === 1) {
    return hostedAssistantMetadata(target.assistants[0]!.projectId);
  }
  return {
    title: target.brandName.trim() ? `${target.brandName} — Chat` : "Chat with us",
  };
}

function BrandMark({
  brandName,
  logoUrl,
  primaryColor,
  accentColor,
}: {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
}) {
  const initial = brandName.trim().slice(0, 1).toUpperCase();
  return (
    <div className="flex items-center gap-2.5">
      {logoUrl ? (
        <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.06]">
          <Image
            src={logoUrl}
            alt=""
            width={36}
            height={36}
            className="h-full w-full object-contain p-0.5"
            unoptimized
          />
        </span>
      ) : brandName.trim() ? (
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-semibold text-white"
          style={{ backgroundImage: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
        >
          {initial}
        </span>
      ) : (
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-teal-700">
          <Bot className="h-4 w-4 text-white" aria-hidden="true" />
        </span>
      )}
      <span className="text-sm font-semibold text-white">
        {brandName.trim() || (
          <>
            Amigo <span className="brand-gradient-text">AI</span>
          </>
        )}
      </span>
    </div>
  );
}

export default async function CustomDomainPage({ params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const target = await resolveCustomDomain(host);
  if (!target) notFound();

  const style = {
    "--brand-from": target.primaryColor,
    "--brand-to": target.accentColor,
  } as React.CSSProperties;

  if (target.assistants.length === 1) {
    return <HostedAssistant projectId={target.assistants[0]!.projectId} source="domain" />;
  }

  return (
    <div
      className="brand-shell relative flex min-h-screen flex-col overflow-hidden text-white"
      style={style}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden"
        aria-hidden="true"
      >
        <div className="brand-grid absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute left-1/2 top-[-12rem] h-[22rem] w-[40rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-emerald-700/15 blur-[100px]" />
      </div>

      <header className="relative border-b border-white/[0.07] bg-[#0a101b]/40 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4 sm:px-6">
          <BrandMark
            brandName={target.brandName}
            logoUrl={target.logoUrl}
            primaryColor={target.primaryColor}
            accentColor={target.accentColor}
          />
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {target.assistants.length === 0 ? (
          <div className="brand-panel p-8 text-center sm:p-12">
            <span className="brand-icon-chip mx-auto">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-xl font-semibold text-white">Nothing is published yet</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              This domain is verified, but there is no live assistant to show. Publish an assistant
              in your dashboard and it will appear here.
            </p>
          </div>
        ) : (
          <>
            <p className="brand-eyebrow mb-2">Choose a chat</p>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {target.brandName.trim() ? `Chat with ${target.brandName}` : "How can we help?"}
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Pick the assistant that fits your question and you will get an instant answer.
            </p>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {target.assistants.map((assistant) => (
                <li key={assistant.projectId}>
                  <Link
                    href={`/a/${assistant.projectId}`}
                    className="brand-card group flex h-full flex-col justify-between gap-4 p-5 transition hover:-translate-y-0.5 hover:border-emerald-500/40"
                  >
                    <div>
                      <span className="brand-icon-chip h-9 w-9 rounded-xl">
                        <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <p className="mt-3 text-base font-semibold text-white">
                        {assistant.assistantName || assistant.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-zinc-400">
                        {assistant.greeting ||
                          (assistant.businessName
                            ? `Ask ${assistant.businessName} anything.`
                            : "Ask a question and get an instant answer.")}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm text-emerald-300 group-hover:text-emerald-200">
                      Start chat
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      <footer className="relative border-t border-white/[0.07] px-4 py-5 text-center text-xs text-zinc-600">
        {target.chatFooterNote.trim() ? (
          <p className="mx-auto mb-2 max-w-md text-zinc-500">{target.chatFooterNote}</p>
        ) : null}
        {target.supportEmail ? (
          <p className="mb-2">
            <a
              href={`mailto:${target.supportEmail}`}
              className="text-emerald-300 hover:text-emerald-200"
            >
              {target.supportEmail}
            </a>
          </p>
        ) : null}
        {target.hideBranding ? (
          <p>{target.brandName.trim() || "Chat"}</p>
        ) : (
          <p>Powered by Amigo AI</p>
        )}
      </footer>
    </div>
  );
}
