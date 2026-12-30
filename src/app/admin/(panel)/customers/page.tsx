import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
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
      <PageHeader title="Customers" description="Accounts, business details and AI assistants." />

      <form className="mb-5 flex gap-3" action="/admin/customers">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name, email or business"
          className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
        />
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white">
          Search
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No customers found" description="Try another search term." />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Business</th>
                <th className="px-4 py-3.5 font-medium">Country</th>
                <th className="px-4 py-3.5 font-medium">Assistants</th>
                <th className="px-4 py-3.5 font-medium">Joined</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ user, profile, assistantCount }) => (
                <tr key={user.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-4 py-4">
                    <Link href={`/admin/customers/${user.id}`} className="font-medium text-violet-300 hover:text-violet-200">
                      {user.name}
                    </Link>
                    <p className="text-xs text-zinc-500">{user.email}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-300">{profile?.businessName ?? "—"}</td>
                  <td className="px-4 py-4 text-zinc-400">{profile?.country ?? "—"}</td>
                  <td className="px-4 py-4 text-zinc-300">{assistantCount}</td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-4">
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
