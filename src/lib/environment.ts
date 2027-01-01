export type AppEnvironment = "production" | "staging" | "development";

/**
 * Which environment this deployment serves.
 *
 * `APP_ENV` wins when set (Vercel: set `APP_ENV=staging` on the staging
 * project). Otherwise a production build is treated as production, so existing
 * deployments keep their behaviour without any new configuration.
 */
export function appEnv(): AppEnvironment {
  const explicit = (process.env.APP_ENV ?? "").trim().toLowerCase();
  if (explicit === "production" || explicit === "staging" || explicit === "development") {
    return explicit;
  }
  return process.env.NODE_ENV === "production" ? "production" : "development";
}

export function isStaging() {
  return appEnv() === "staging";
}
