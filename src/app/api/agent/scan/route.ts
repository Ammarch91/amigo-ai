import { z } from "zod";
import { fail, guardRateLimit, ok } from "@/lib/api";
import { getSession } from "@/lib/session";
import { WebsiteScanError, scanWebsite } from "@/lib/website-scan";

const schema = z.object({
  url: z.string().trim().min(4).max(500),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user) return fail("Sign in required.", 401);

  const limited = await guardRateLimit(req, "agent-website-scan", 8, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Enter a valid website URL.", 422);
    const result = await scanWebsite(parsed.data.url);
    return ok(result);
  } catch (err) {
    if (err instanceof WebsiteScanError) return fail(err.message, 422);
    console.error("[agent-scan]", err);
    return fail("We could not scan that website. Please try again.", 500);
  }
}
