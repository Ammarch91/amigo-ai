import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, services, user as users, orders } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatDate } from "@/lib/format";
import { ProjectForm } from "@/components/admin/project-form";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Projects — Admin" };

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(projects);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const [rows, customers, serviceRows, orderRows] = await Promise.all([
    db
      .select({ project: projects, customerName: users.name, customerEmail: users.email, serviceTitle: services.title })
      .from(projects)
      .leftJoin(users, eq(projects.customerId, users.id))
      .leftJoin(services, eq(projects.serviceId, services.id))
      .orderBy(desc(projects.createdAt))
      .limit(PAGE_SIZE)
      .offset((current - 1) * PAGE_SIZE),
    db.select().from(users).where(eq(users.role, "customer")).orderBy(desc(users.createdAt)),
    db.select().from(services).orderBy(services.sortOrder),
    db
      .select({ id: orders.id, orderNumber: orders.orderNumber, customerId: orders.userId })
      .from(orders)
      .orderBy(desc(orders.createdAt)),
  ]);

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Delivery projects linked to orders and customers."
        action={
          <ProjectForm
            customers={customers.map((c) => ({ id: c.id, label: `${c.name} (${c.email})` }))}
            services={serviceRows.map((s) => ({ id: s.id, label: s.title }))}
            orders={orderRows.map((o) => ({ id: o.id, label: o.orderNumber, customerId: o.customerId }))}
          />
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No projects yet" description="Create a project from a paid order or directly here." />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Project</th>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Service</th>
                <th className="px-4 py-3.5 font-medium">Progress</th>
                <th className="px-4 py-3.5 font-medium">Deadline</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ project, customerName, customerEmail, serviceTitle }) => (
                <tr key={project.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-4 py-4">
                    <Link href={`/admin/projects/${project.id}`} className="font-medium text-violet-300 hover:text-violet-200">
                      {project.title}
                    </Link>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{customerName ?? "—"}</p>
                    <p className="text-xs text-zinc-500">{customerEmail}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-300">{serviceTitle ?? "—"}</td>
                  <td className="px-4 py-4 text-zinc-300">{project.progress}%</td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(project.deadline)}</td>
                  <td className="px-4 py-4"><StatusBadge status={project.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/projects" />
        </div>
      )}
    </div>
  );
}
