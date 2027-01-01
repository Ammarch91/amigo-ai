import { fail, ok } from "@/lib/api";
import { processDueRescues } from "@/lib/lead-rescue";
import { isStaging } from "@/lib/environment";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const secret =
    process.env.LEAD_RESCUE_CRON_SECRET?.trim() || process.env.CRON_SECRET?.trim() || "";
  if (!secret) {
    // Local development and preview environments have no scheduler secret.
    return process.env.NODE_ENV !== "production";
  }
  const header = req.headers.get("authorization") ?? "";
  const key = req.headers.get("x-cron-secret") ?? "";
  return header === `Bearer ${secret}` || key === secret;
}

async function run(req: Request) {
  if (isStaging()) {
    // Staging runs on a copy of production data; never email real leads from it.
    return fail("Lead Rescue scheduler is disabled in staging.", 403);
  }
  if (!authorized(req)) return fail("Not authorized.", 401);

  const url = new URL(req.url);
  const projectParam = Number(url.searchParams.get("projectId"));
  const limitParam = Number(url.searchParams.get("limit"));

  const summary = await processDueRescues({
    projectId: Number.isInteger(projectParam) && projectParam > 0 ? projectParam : undefined,
    limit: Number.isInteger(limitParam) && limitParam > 0 ? limitParam : undefined,
  });
  return ok(summary);
}

export async function GET(req: Request) {
  return run(req);
}

export async function POST(req: Request) {
  return run(req);
}
