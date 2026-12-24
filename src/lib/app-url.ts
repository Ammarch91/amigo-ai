export function appUrl(path = "") {
  const base = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "";
  if (!base) return path;
  const suffix = path ? (path.startsWith("/") ? path : `/${path}`) : "";
  return `${base.replace(/\/+$/, "")}${suffix}`;
}
