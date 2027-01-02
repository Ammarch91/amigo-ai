import { fail, requireCustomerSession } from "@/lib/api";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import {
  buildMonthlyReportCsv,
  getMonthlyReport,
  isValidMonthKey,
  monthKeyFor,
} from "@/lib/analytics";

export async function GET(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  const plan = await getUserPlan(auth.session.user.id);
  if (!hasPlanFeature(plan, "advancedAnalytics")) {
    return fail(
      "Analytics and monthly reporting are available on the Growth and Scale plans.",
      402,
    );
  }

  const url = new URL(req.url);
  const monthParam = url.searchParams.get("month");
  const month = isValidMonthKey(monthParam) ? monthParam : monthKeyFor();
  const report = await getMonthlyReport(auth.session.user.id, month);
  const csv = buildMonthlyReportCsv(report);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="amigo-report-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
