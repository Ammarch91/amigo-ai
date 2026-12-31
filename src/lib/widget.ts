/**
 * Embeddable widget helpers.
 *
 * The allowlist is optional: an empty list means "any site", which is what most
 * customers want on day one. Once they add domains we only serve the widget to
 * those hosts so other sites cannot borrow their conversation quota.
 */

import {
  fontStack,
  resolveTeaserText,
  type ChatDesign,
} from "./chat-design";

export function normalizeHost(input: string) {
  const raw = input.trim().toLowerCase();
  if (!raw) return "";
  const withoutScheme = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  const host = withoutScheme.split("/")[0]?.split("?")[0]?.split("#")[0] ?? "";
  return host.replace(/:\d+$/, "").replace(/\.$/, "").replace(/^www\./, "");
}

export function parseDomainList(input: string | null | undefined) {
  if (!input) return [];
  const seen = new Set<string>();
  const hosts: string[] = [];
  for (const piece of input.split(/[\s,;]+/)) {
    const host = normalizeHost(piece);
    if (!host || !/^[a-z0-9.*-]+$/.test(host)) continue;
    if (host === "*") continue;
    if (seen.has(host)) continue;
    seen.add(host);
    hosts.push(host);
  }
  return hosts;
}

function matchesRule(host: string, rule: string) {
  if (rule === host) return true;
  if (rule.startsWith("*.")) {
    const suffix = rule.slice(2);
    return host === suffix || host.endsWith(`.${suffix}`);
  }
  return false;
}

/**
 * `list` empty  -> allowed (no restriction)
 * `host` empty  -> allowed only when the list is empty, since an unverified
 *                  referrer cannot prove where the widget is embedded.
 */
export function hostAllowed(host: string, list: string[]) {
  if (list.length === 0) return true;
  const normalized = normalizeHost(host);
  if (!normalized) return false;
  return list.some((rule) => matchesRule(normalized, rule));
}

export type WidgetPosition = {
  side?: "left" | "right";
  vertical?: "top" | "bottom";
};

export function widgetSnippet(origin: string, projectId: number, position: WidgetPosition = {}) {
  const base = origin.replace(/\/+$/, "");
  const side = position.side === "left" ? "left" : "right";
  const vertical = position.vertical === "top" ? "top" : "bottom";
  return `<script src="${base}/widget.js" data-project="${projectId}" data-position="${side}" data-vertical="${vertical}" async></script>`;
}

export const WIDGET_DOMAIN_LIMIT = 20;

/**
 * What the loader needs to paint the launcher before the chat is opened:
 * brand colours, the logo that replaces the chat icon and the greeting shown
 * next to the bubble.
 */
export type WidgetConfig = {
  projectId: number;
  label: string;
  side: "left" | "right";
  vertical: "top" | "bottom";
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  panelBackground: string;
  borderColor: string;
  headerText: string;
  textColor: string;
  fontFamily: string;
  teaser: string;
};

export function buildWidgetConfig(input: {
  projectId: number;
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  welcomeMessage: string;
  design: ChatDesign;
}): WidgetConfig {
  const brandName = input.brandName.trim();
  const logoUrl = input.design.showLauncherLogo ? input.logoUrl.trim() : "";
  return {
    projectId: input.projectId,
    label: brandName ? `Chat with ${brandName}` : "Chat with us",
    side: input.design.launcherSide,
    vertical: input.design.launcherVertical,
    brandName,
    logoUrl,
    primaryColor: input.primaryColor,
    accentColor: input.accentColor,
    panelBackground: input.design.panelBackground,
    borderColor: input.design.borderColor,
    headerText: input.design.headerText,
    textColor: input.design.textColor,
    fontFamily: fontStack(input.design.font),
    teaser: resolveTeaserText(input.design, input.welcomeMessage),
  };
}
