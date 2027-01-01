import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Download, FileText, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { invoices, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Invoices — Admin" };

export default async function AdminInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(invoices);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({
      invoice: invoices,
      customerName: users.name,
      customerEmail: users.email,
    })
    .from(invoices)
    .leftJoin(users, eq(invoices.userId, users.id))
    .orderBy(desc(invoices.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
        description="Stripe subscription invoices are generated and updated automatically. Review them here, download PDFs and send payment reminders for any pending invoices."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
          title="No invoices yet"
          description="Subscription invoices from Stripe appear here automatically."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Invoice</th>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Issued</th>
                <th className="px-4 py-3.5 font-medium">Due</th>
                <th className="px-4 py-3.5 font-medium">Total</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map(({ invoice }) => (
                <tr key={invoice.id} className="transition hover:bg-white/[0.025]">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-200">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <Link href={`/admin/invoices/${invoice.id}`} className="font-medium text-white transition hover:text-emerald-200">
                        {invoice.invoiceNumber}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{invoice.billingName || "—"}</p>
                    <p className="text-xs text-zinc-500">{invoice.billingEmail}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(invoice.issueDate)}</td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(invoice.dueDate)}</td>
                  <td className="whitespace-nowrap px-4 py-4 tabular-nums text-zinc-200">{formatMoney(invoice.totalCents, invoice.currency)}</td>
                  <td className="px-4 py-4"><StatusBadge status={invoice.status} /></td>
                  <td className="px-4 py-4">
                    <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200">
                      <Download className="h-4 w-4" aria-hidden="true" /> PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/invoices" />
        </div>
      )}
    </div>
  );
}
