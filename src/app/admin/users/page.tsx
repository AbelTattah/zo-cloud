import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { fmtDateTime } from "@/lib/ui";

export const dynamic = "force-dynamic";

type UserListRow = {
  id: string;
  email: string;
  name: string | null;
  is_admin: boolean;
  github_login: string | null;
  created_at: string;
  workspaces_count: number;
  apps_count: number;
  active_sessions: number;
  last_seen: string | null;
  workspace_summary: string | null;
};

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);

  const params: unknown[] = [];
  let whereSql = "";
  if (q) {
    params.push(`%${q}%`);
    whereSql = "WHERE u.email ILIKE $1 OR COALESCE(u.name, '') ILIKE $1 OR COALESCE(u.github_login, '') ILIKE $1";
  }

  const users = await query<UserListRow>(
    `SELECT u.id, u.email, u.name, u.is_admin, u.github_login, u.created_at,
            (SELECT count(*)::int FROM workspaces w WHERE w.owner_id = u.id) AS workspaces_count,
            (SELECT count(*)::int FROM apps a JOIN workspaces w ON w.id = a.workspace_id WHERE w.owner_id = u.id AND a.status <> 'deleted') AS apps_count,
            (SELECT count(*)::int FROM sessions s WHERE s.user_id = u.id AND s.expires_at > now()) AS active_sessions,
            (SELECT max(s.last_seen_at) FROM sessions s WHERE s.user_id = u.id) AS last_seen,
            (SELECT string_agg(w.name || ' · ' || w.plan_code, ', ' ORDER BY w.created_at DESC) FROM workspaces w WHERE w.owner_id = u.id) AS workspace_summary
       FROM users u
       ${whereSql}
      ORDER BY u.created_at DESC
      LIMIT 200`,
    params,
  );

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
          <h1 className="font-display text-[28px] font-bold tracking-[-0.025em] text-[#07080c]">Users</h1>
          <p className="mt-1 text-[13.5px] text-[#5d657a]">Every account on Tattah Cloud. Open a user to see their profile, workspaces, apps, billing, support tickets, sessions and recent activity.</p>
        </div>

        <form method="GET" action="/admin/users" className="card flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label className="label" htmlFor="users-q">Search</label>
            <input id="users-q" name="q" defaultValue={q} className="input" placeholder="email, name or GitHub username" />
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" className="btn btn-primary btn-sm">Search</button>
            <Link href="/admin/users" className="btn btn-sm">Reset</Link>
          </div>
        </form>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">
              {q ? `Results for "${q}"` : "All users"}
            </h2>
            <span className="text-[12.5px] text-[#5d657a]">{users.length} user{users.length === 1 ? "" : "s"}</span>
          </div>
          <div className="overflow-x-auto border border-[#dfe2ea]">
            <table className="w-full text-left text-[13px]">
              <thead className="table-head">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">User</th>
                  <th className="px-3 py-2.5 font-semibold">Workspaces</th>
                  <th className="px-3 py-2.5 font-semibold">Apps</th>
                  <th className="px-3 py-2.5 font-semibold">GitHub</th>
                  <th className="px-3 py-2.5 font-semibold">Sessions</th>
                  <th className="px-3 py-2.5 font-semibold">Last active</th>
                  <th className="px-3 py-2.5 font-semibold">Joined</th>
                  <th className="px-3 py-2.5 font-semibold"></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="table-row">
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link href={`/admin/users/${u.id}`} className="font-semibold text-[#07080c] underline-offset-2 hover:text-[#c2410c] hover:underline">
                          {u.name || u.email}
                        </Link>
                        {u.is_admin && <span className="badge badge-orange">Admin</span>}
                      </div>
                      <div className="truncate text-[12px] text-[#5d657a]">{u.email}</div>
                    </td>
                    <td className="max-w-[240px] px-3 py-2.5 text-[#5d657a]">
                      <div className="text-[#0c1530]">{u.workspaces_count}</div>
                      {u.workspace_summary && <div className="truncate text-[12px]" title={u.workspace_summary}>{u.workspace_summary}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{u.apps_count}</td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{u.github_login ? <span className="mono text-[12px]">@{u.github_login}</span> : "—"}</td>
                    <td className="px-3 py-2.5 text-[#5d657a]">{u.active_sessions} active</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(u.last_seen)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(u.created_at)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Link href={`/admin/users/${u.id}`} className="btn btn-sm">Open</Link>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-[#5d657a]">{q ? "No users match that search." : "No users yet."}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
