import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { AuditTable, type AuditEntryRow } from "@/components/AuditTable";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const ACTION_GROUPS = ["auth", "app", "env", "domain", "database", "backup", "billing", "team", "admin", "support"];

type AuditRow = AuditEntryRow & { id: string };

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ws?: string; action?: string; page?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const ws = /^[0-9a-f-]{36}$/i.test(sp.ws ?? "") ? (sp.ws as string) : "";
  const action = ACTION_GROUPS.includes(sp.action ?? "") ? (sp.action as string) : "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const where: string[] = [];
  const params: unknown[] = [];
  if (q) {
    params.push(`%${q}%`);
    const n = params.length;
    where.push(`(a.action ILIKE $${n} OR a.actor_email ILIKE $${n} OR a.target_id ILIKE $${n} OR a.detail::text ILIKE $${n})`);
  }
  if (ws) {
    params.push(ws);
    where.push(`a.workspace_id = $${params.length}::uuid`);
  }
  if (action) {
    params.push(`${action}.%`);
    where.push(`a.action LIKE $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [rows, workspaces] = await Promise.all([
    query<AuditRow>(
      `SELECT a.*, w.name AS workspace_name
         FROM audit_logs a
         LEFT JOIN workspaces w ON w.id = a.workspace_id
         ${whereSql}
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE],
    ),
    query<{ id: string; name: string }>("SELECT id, name FROM workspaces ORDER BY created_at DESC LIMIT 200"),
  ]);
  const hasNext = rows.length > PAGE_SIZE;
  const entries = rows.slice(0, PAGE_SIZE);

  function pageHref(n: number) {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (ws) p.set("ws", ws);
    if (action) p.set("action", action);
    if (n > 1) p.set("page", String(n));
    const qs = p.toString();
    return qs ? `/admin/audit?${qs}` : "/admin/audit";
  }

  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]">
      <header className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/"><Logo className="h-10 w-auto" /></Link>
            <AdminNav />
          </div>
          <div className="flex items-center gap-2">
            <span className="badge badge-orange">Admin</span>
            <Link href="/dashboard" className="btn btn-sm">Dashboard</Link>
          </div>
        </div>
      </header>
      <main className="container-x max-w-[1200px] space-y-6 py-8">
        <div>
          <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[#07080c]">Audit log</h1>
          <p className="mt-1 text-[13.5px] text-[#5d657a]">Every sensitive action across all workspaces: sign-ins, deploys, env vars, domains, databases, team, billing, support and admin settings. Env values are never recorded.</p>
        </div>

        <form method="GET" action="/admin/audit" className="card flex flex-wrap items-end gap-3">
          <div className="min-w-[200px] flex-1">
            <label className="label" htmlFor="audit-q">Search</label>
            <input id="audit-q" name="q" defaultValue={q} className="input" placeholder="action, email, target id or detail" />
          </div>
          <div>
            <label className="label" htmlFor="audit-ws">Workspace</label>
            <select id="audit-ws" name="ws" defaultValue={ws} className="select min-w-[180px]">
              <option value="">All workspaces</option>
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="audit-action">Category</label>
            <select id="audit-action" name="action" defaultValue={action} className="select min-w-[140px]">
              <option value="">All actions</option>
              {ACTION_GROUPS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" className="btn btn-primary btn-sm">Filter</button>
            <Link href="/admin/audit" className="btn btn-sm">Reset</Link>
          </div>
        </form>

        <section className="card p-0">
          <AuditTable entries={entries} showWorkspace />
        </section>

        {(page > 1 || hasNext) && (
          <div className="flex items-center justify-between">
            <div className="text-[12.5px] text-[#5d657a]">Page {page}</div>
            <div className="flex items-center gap-2">
              {page > 1 ? <Link href={pageHref(page - 1)} className="btn btn-sm">← Newer</Link> : null}
              {hasNext ? <Link href={pageHref(page + 1)} className="btn btn-sm">Older →</Link> : null}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
