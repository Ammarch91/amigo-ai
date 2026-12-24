import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_BYTES = 1_500_000;
const MAX_TEXT = 18_000;
const MAX_REDIRECTS = 4;

export class WebsiteScanError extends Error {}

function isPrivateIpv4(ip: string) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

export function isPrivateAddress(ip: string) {
  const version = isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice("::ffff:".length);
      if (isIP(mapped) === 4) return isPrivateIpv4(mapped);
      return true;
    }
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(lower)) return true;
    if (lower.startsWith("ff")) return true;
    return false;
  }
  return true;
}

function parseWebsiteUrl(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) throw new WebsiteScanError("Enter your website URL first.");
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new WebsiteScanError("That does not look like a valid website URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new WebsiteScanError("Only http and https websites can be scanned.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new WebsiteScanError("That website address is not allowed.");
  }
  if (isIP(host) && isPrivateAddress(host)) {
    throw new WebsiteScanError("That website address is not allowed.");
  }
  return url;
}

async function assertPublicWebsite(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new WebsiteScanError("That website address is not allowed.");
    return;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new WebsiteScanError("We could not find that website. Check the URL and try again.");
  }
  if (!addresses.length) throw new WebsiteScanError("We could not find that website.");
  for (const entry of addresses) {
    if (isPrivateAddress(entry.address)) throw new WebsiteScanError("That website address is not allowed.");
  }
}

function decodeEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    ndash: "–",
    mdash: "—",
    hellip: "…",
    rsquo: "’",
    lsquo: "‘",
    rdquo: "”",
    ldquo: "“",
  };
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code.startsWith("#")) {
      const hex = code[1]?.toLowerCase() === "x";
      const parsed = Number.parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 0x10ffff) {
        try {
          return String.fromCodePoint(parsed);
        } catch {
          return match;
        }
      }
      return match;
    }
    return named[code.toLowerCase()] ?? match;
  });
}

export function extractPageContent(html: string) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? decodeEntities(titleMatch[1] ?? "").replace(/\s+/g, " ").trim().slice(0, 200)
    : "";
  const text = decodeEntities(
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT);
  return { title, text };
}

async function readLimitedText(response: Response) {
  const declared = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_BYTES) {
    throw new WebsiteScanError("That page is too large to scan.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new WebsiteScanError("That page is too large to scan.");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))));
}

export async function scanWebsite(rawUrl: string) {
  let url = parseWebsiteUrl(rawUrl);

  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    await assertPublicWebsite(url);
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(12_000),
        headers: {
          "User-Agent": "BotFlowAI-SiteScanner/1.0",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        },
      });
    } catch (err) {
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new WebsiteScanError("That website took too long to respond.");
      }
      throw new WebsiteScanError("We could not reach that website. Check the URL and try again.");
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new WebsiteScanError("That website returned an invalid redirect.");
      let next: URL;
      try {
        next = new URL(location, url);
      } catch {
        throw new WebsiteScanError("That website returned an invalid redirect.");
      }
      if (next.protocol !== "http:" && next.protocol !== "https:") {
        throw new WebsiteScanError("That website redirected to an unsupported address.");
      }
      url = next;
      continue;
    }

    if (!response.ok) {
      throw new WebsiteScanError(`That page responded with an error (${response.status}).`);
    }

    const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      throw new WebsiteScanError("That URL does not point to a readable web page.");
    }

    const body = await readLimitedText(response);
    const { title, text } = extractPageContent(body);
    if (text.length < 40) {
      throw new WebsiteScanError("We could not read enough content from that page.");
    }
    return { url: url.toString(), title, text };
  }

  throw new WebsiteScanError("That website redirected too many times.");
}
