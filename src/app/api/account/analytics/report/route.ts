import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getMonthlyReportEmailCount, getUserPlan, hasPlanFeature } from "@/lib/plans";
import { audit } from "@/lib/audit";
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
        "Analytics and monthly reporting are available on the Growth and Scale plans.",
        402,
      );
    }

    const emailLimit = plan.limits.monthlyReportEmails;
    if (emailLimit !== null) {
      const sent = await getMonthlyReportEmailCount(auth.session.user.id);
      if (sent >= emailLimit) {
        return fail(
          `Your ${plan.planName} plan includes ${emailLimit} emailed report${emailLimit === 1 ? "" : "s"} per month. Upgrade to Scale for unlimited reports.`,
          402,
        );
      }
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
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "analytics.report_email",
      entityType: "analytics",
      entityId: month,
      metadata: { month, delivered: result.delivered },
    });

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
