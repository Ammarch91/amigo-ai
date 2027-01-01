import { z } from "zod";
import { fail, guardRateLimit, ok } from "@/lib/api";
import { reportError } from "@/lib/observability";

const schema = z.object({
  message: z.string().min(1).max(500),
  stack: z.string().max(4000).optional(),
  url: z.string().max(500).optional(),
  digest: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  const limited = await guardRateLimit(req, "client-errors", 20, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Invalid error payload.", 422);
    await reportError(new Error(parsed.data.message), {
      scope: "client",
      stack: parsed.data.stack,
      url: parsed.data.url,
      digest: parsed.data.digest,
    });
    return ok({ received: true });
  } catch {
    return ok({ received: true });
  }
}
