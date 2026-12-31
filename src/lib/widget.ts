/**
 * Embeddable widget helpers.
 *
 * The allowlist is optional: an empty list means "any site", which is what most
 * customers want on day one. Once they add domains we only serve the widget to
 * those hosts so other sites cannot borrow their conversation quota.
 */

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

export function widgetSnippet(origin: string, projectId: number) {
  const base = origin.replace(/\/+$/, "");
  return `<script src="${base}/widget.js" data-project="${projectId}" data-position="right" async></script>`;
}

export const WIDGET_DOMAIN_LIMIT = 20;
