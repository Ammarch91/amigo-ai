/**
 * Absolute base URL for links that leave the app (emails, redirects).
 *
 * Resolution order:
 *   1. BETTER_AUTH_URL (canonical public URL, set this in production)
 *   2. NEXT_PUBLIC_APP_URL
 *   3. Vercel's production/preview URL, when running on Vercel
 *   4. localhost during local development
 */
export function siteBaseUrl() {
  const explicit = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (explicit) return explicit.replace(/\/+$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "";
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  if (process.env.NODE_ENV !== "production") {
    return `http://localhost:${process.env.PORT || 4000}`;
  }
  return "";
}

export function appUrl(path = "") {
  const base = siteBaseUrl();
  if (!base) return path;
  const suffix = path ? (path.startsWith("/") ? path : `/${path}`) : "";
  return `${base}${suffix}`;
}
