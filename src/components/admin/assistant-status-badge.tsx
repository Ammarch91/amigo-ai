import { StatusBadge } from "@/components/ui-blocks";

const statusLabels: Record<string, string> = {
  ready: "Published",
  testing: "Testing",
  draft: "Draft",
};

export function AssistantStatusBadge({ status }: { status: string | null | undefined }) {
  if (!status) {
    return <StatusBadge status="not_configured" label="Not configured" />;
  }
  return <StatusBadge status={status} label={statusLabels[status]} />;
}
