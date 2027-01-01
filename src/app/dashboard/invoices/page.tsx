import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Download, FileText, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { invoices } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Invoices" };

export default async function MyInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const page = parsePage(params.page);
  const where = eq(invoices.userId, session!.user.id);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(invoices).where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({ invoice: invoices })
    .from(invoices)
    .where(where)
    .orderBy(desc(invoices.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
        description="Invoices issued to your account."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
          title="No invoices yet"
          description="Your subscription invoices from Stripe will appear here after your first charge."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Invoice</th>
                  <th className="px-5 py-3.5 font-medium">Issued</th>
                  <th className="px-5 py-3.5 font-medium">Due</th>
                  <th className="px-5 py-3.5 font-medium">Amount</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 text-right font-medium">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map(({ invoice }) => (
                  <tr key={invoice.id} className="transition hover:bg-white/[0.025]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-200">
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <Link
                          href={`/dashboard/invoices/${invoice.id}`}
                          className="font-medium text-white transition hover:text-emerald-200"
                        >
                          {invoice.invoiceNumber}
                        </Link>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-zinc-400">{formatDate(invoice.issueDate)}</td>
                    <td className="px-5 py-4 text-zinc-400">{formatDate(invoice.dueDate)}</td>
                    <td className="whitespace-nowrap px-5 py-4 tabular-nums text-zinc-200">
                      {formatMoney(invoice.totalCents, invoice.currency)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={invoice.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={`/api/invoices/${invoice.id}/pdf`}
                        className="inline-flex items-center gap-1.5 text-sm text-emerald-300 hover:text-emerald-200"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" /> Download
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={current} total={total} basePath="/dashboard/invoices" />
        </div>
      )}
    </div>
  );
}
