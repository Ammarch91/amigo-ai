import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import {
  buildMonthlyReportText,
  getMonthlyReport,
  isValidMonthKey,
  monthKeyFor,
} from "@/lib/analytics";
import { sendEmail } from "@/lib/email";

const bodySchema = z.object({
  month: z.string().optional(),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  try {
    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "advancedAnalytics")) {
      return fail(
        "Advanced analytics and monthly reporting are included on the Scale plan.",
        402,
      );
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return fail("Invalid report request.", 422);
    const month = isValidMonthKey(parsed.data.month)
      ? parsed.data.month
      : monthKeyFor();

    const to = auth.session.user.email;
    if (!to) return fail("Your account has no email address.", 422);

    const report = await getMonthlyReport(auth.session.user.id, month);
    const { subject, body } = buildMonthlyReportText(report);
    const result = await sendEmail({ to, subject, body });

    return ok({
      delivered: result.delivered,
      provider: result.provider,
      detail: result.detail,
      month,
    });
  } catch (err) {
    return handleError(err);
  }
}
