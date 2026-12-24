import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, projectMilestones, services, user as users, orders } from "@/lib/schema";
import { PageHeader, StatusBadge } from "@/components/ui-blocks";
import { ProjectEditor } from "@/components/admin/project-editor";
import { AgentBuilder } from "@/components/agent-builder";
import { AgentTestChat } from "@/components/agent-test-chat";
import { getAgentByProject, serializeAgent } from "@/lib/agents";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Project — Admin" };

export default async function AdminProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isFinite(projectId)) notFound();

  const rows = await db
    .select({
      project: projects,
      customerName: users.name,
      customerEmail: users.email,
      serviceTitle: services.title,
      orderNumber: orders.orderNumber,
      orderBusinessName: orders.businessName,
    })
    .from(projects)
    .leftJoin(users, eq(projects.customerId, users.id))
    .leftJoin(services, eq(projects.serviceId, services.id))
    .leftJoin(orders, eq(projects.orderId, orders.id))
    .where(eq(projects.id, projectId))
    .limit(1);

  const row = rows[0];
  if (!row) notFound();
  const { project } = row;

  const [milestones, agentRow] = await Promise.all([
    db
      .select()
      .from(projectMilestones)
      .where(eq(projectMilestones.projectId, project.id))
      .orderBy(asc(projectMilestones.sortOrder)),
    getAgentByProject(project.id),
  ]);
  const agent = agentRow ? serializeAgent(agentRow) : null;

  const orderOptions = await db
    .select({ id: orders.id, orderNumber: orders.orderNumber })
    .from(orders)
    .where(eq(orders.userId, project.customerId))
    .orderBy(desc(orders.createdAt));

  return (
    <div>
      <Link href="/admin/projects" className="text-sm text-violet-300 hover:text-violet-200">← Back to projects</Link>
      <div className="mt-4">
        <PageHeader
          title={project.title}
          description={`${row.customerName ?? "Customer"} · ${row.serviceTitle ?? "Custom"}${row.orderNumber ? ` · Order ${row.orderNumber}` : ""}`}
          action={<StatusBadge status={project.status} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <ProjectEditor
          project={{
            id: project.id,
            title: project.title,
            description: project.description,
            status: project.status,
            progress: project.progress,
            deadline: project.deadline,
            internalNotes: project.internalNotes,
            orderId: project.orderId,
          }}
          orders={orderOptions.map((o) => ({ id: o.id, label: o.orderNumber }))}
          milestones={milestones.map((m) => ({
            id: m.id,
            title: m.title,
            description: m.description,
            status: m.status,
            dueDate: m.dueDate,
          }))}
        />

        <aside className="brand-card h-fit p-6 text-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Summary</h2>
          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-zinc-500">Customer</dt>
              <dd className="text-zinc-200">{row.customerName}</dd>
              <dd className="text-xs text-zinc-500">{row.customerEmail}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Created</dt>
              <dd className="text-zinc-200">{formatDate(project.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Deadline</dt>
              <dd className="text-zinc-200">{formatDate(project.deadline)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Order</dt>
              <dd className="text-zinc-200">
                {row.orderNumber ? (
                  <Link href={`/admin/orders/${project.orderId}`} className="text-violet-300">
                    {row.orderNumber}
                  </Link>
                ) : (
                  <span className="text-zinc-500">Not linked — choose an order in project details</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Customer record</dt>
              <dd>
                <Link href={`/admin/customers/${project.customerId}`} className="text-violet-300">
                  View customer
                </Link>
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      <div className="mt-6">
        <AgentBuilder
          apiBase={`/api/admin/projects/${project.id}/agent`}
          initialAgent={agent}
          defaultBusinessName={row.orderBusinessName ?? ""}
        />
      </div>

      <div className="mt-6">
        <AgentTestChat apiBase={`/api/admin/projects/${project.id}/agent`} projectId={project.id} />
      </div>
    </div>
  );
}
