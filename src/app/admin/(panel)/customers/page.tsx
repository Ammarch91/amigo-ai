import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Search, Users } from "lucide-react";
import { db } from "@/lib/db";
import { customerProfiles, projects, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatDate } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Customers — Admin" };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";

  const page = parsePage(params.page);
  const where = q
    ? sql`lower(${users.name}) like ${`%${q.toLowerCase()}%`} or lower(${users.email}) like ${`%${q.toLowerCase()}%`} or lower(coalesce(${customerProfiles.businessName}, '')) like ${`%${q.toLowerCase()}%`}`
    : sql`${users.role} = 'customer' or ${users.role} is null`;
  const [countRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(users)
    .leftJoin(customerProfiles, eq(customerProfiles.userId, users.id))
    .where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({
      user: users,
      profile: customerProfiles,
      assistantCount: sql<string>`(select count(*) from ${projects} where ${projects.customerId} = ${users.id})`,
    })
    .from(users)
    .leftJoin(customerProfiles, eq(customerProfiles.userId, users.id))
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Customers"
        title="Customers"
        icon={<Users className="h-5 w-5" aria-hidden="true" />}
        description="Accounts, business details and AI assistants."
      />

      <form className="brand-card mb-5 flex flex-wrap items-center gap-3 p-4" action="/admin/customers">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="admin-customer-search" className="sr-only">
            Search customers
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden="true"
          />
          <input
            id="admin-customer-search"
            name="q"
            defaultValue={q}
            placeholder="Search name, email or business"
            className="brand-input pl-10"
          />
        </div>
        <button type="submit" className="brand-btn-primary">
          Search
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="No customers found"
          description="Try another search term."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Customer</th>
                  <th className="px-5 py-3.5 font-medium">Business</th>
                  <th className="px-5 py-3.5 font-medium">Country</th>
                  <th className="px-5 py-3.5 font-medium">Assistants</th>
                  <th className="px-5 py-3.5 font-medium">Joined</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map(({ user, profile, assistantCount }) => (
                  <tr key={user.id} className="transition hover:bg-white/[0.025]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-semibold text-emerald-200">
                          {user.name.trim().slice(0, 1).toUpperCase() || "?"}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/customers/${user.id}`}
                            className="font-medium text-white transition hover:text-emerald-200"
                          >
                            {user.name}
                          </Link>
                          <p className="truncate text-xs text-zinc-500">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-zinc-300">{profile?.businessName ?? "—"}</td>
                    <td className="px-5 py-4 text-zinc-400">{profile?.country ?? "—"}</td>
                    <td className="px-5 py-4 tabular-nums text-zinc-300">{assistantCount}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-zinc-400">{formatDate(user.createdAt)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status={profile?.accountStatus ?? "active"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/customers" query={{ q }} />
        </div>
      )}
    </div>
  );
}
