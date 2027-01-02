export type MaintenanceSettings = {
  enabled: boolean;
  title: string;
  message: string;
  expectedReturn: string;
};

export const defaultMaintenanceSettings: MaintenanceSettings = {
  enabled: false,
  title: "We're carrying out scheduled maintenance",
  message:
    "Our website and client dashboard are briefly unavailable while we upgrade the platform. Your assistants, leads and billing data are safe — please check back soon.",
  expectedReturn: "",
};

export function normalizeMaintenanceSettings(value: unknown): MaintenanceSettings {
  const input =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const title =
    typeof input.title === "string" && input.title.trim()
      ? input.title.trim().slice(0, 120)
      : defaultMaintenanceSettings.title;
  const message =
    typeof input.message === "string" && input.message.trim()
      ? input.message.trim().slice(0, 1200)
      : defaultMaintenanceSettings.message;
  return {
    enabled: input.enabled === true,
    title,
    message,
    expectedReturn:
      typeof input.expectedReturn === "string" ? input.expectedReturn.trim().slice(0, 160) : "",
  };
}

/**
 * Paths that stay reachable while maintenance mode is on: the maintenance
 * announcement itself, the admin panel, APIs (billing webhooks, cron, auth)
 * and static files such as /widget.js.
 */
export function isMaintenanceExemptPath(pathname: string) {
  if (pathname === "/maintenance" || pathname.startsWith("/maintenance/")) return true;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname === "/api" || pathname.startsWith("/api/")) return true;
  if (pathname.startsWith("/_next/")) return true;
  if (pathname === "/favicon.ico") return true;
  const lastSegment = pathname.split("/").pop() ?? "";
  if (lastSegment.includes(".")) return true;
  return false;
}
