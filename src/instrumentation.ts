import type { Instrumentation } from "next";
import { reportError } from "@/lib/observability";

/**
 * Captures unhandled server errors (Server Components, route handlers, server
 * actions and proxy) so they reach Sentry when SENTRY_DSN is configured.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  await reportError(error, {
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
  });
};
