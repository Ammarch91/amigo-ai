import { notFound } from "next/navigation";
import { HostedAssistant, hostedAssistantMetadata } from "@/components/hosted-assistant";

export async function generateMetadata({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isFinite(id)) return { title: "Chat" };
  return hostedAssistantMetadata(id);
}

export default async function PublicAgentPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const id = Number(projectId);
  if (!Number.isFinite(id)) notFound();

  return <HostedAssistant projectId={id} />;
}
