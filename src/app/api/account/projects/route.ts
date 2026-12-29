import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getUserPlan } from "@/lib/plans";

const schema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const user = auth.session.user;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail("Give your assistant a name (at least 2 characters).", 422);
    }

    const plan = await getUserPlan(user.id);
    if (!plan.hasAccess) {
      return fail("Choose a subscription plan to create an AI assistant.", 402, {
        planUrl: "/dashboard/plan",
      });
    }

    const [{ count }] = await db
      .select({ count: sql<string>`count(*)` })
      .from(projects)
      .where(eq(projects.customerId, user.id));

    const limit = plan.limits.maxAssistants;
    if (limit !== null && Number(count) >= limit) {
      return fail(
        limit === 0
          ? "Your current plan doesn't include assistants. Upgrade to create one."
          : `Your ${plan.planName} plan includes ${limit} assistant${limit === 1 ? "" : "s"}. Upgrade to add more.`,
        402,
        { planUrl: "/dashboard/plan" },
      );
    }

    const [project] = await db
      .insert(projects)
      .values({
        title: parsed.data.title,
        description: parsed.data.description || "",
        customerId: user.id,
        status: "in_progress",
        progress: 0,
      })
      .returning();

    return ok({ id: project!.id, title: project!.title });
  } catch (err) {
    return handleError(err);
  }
}
