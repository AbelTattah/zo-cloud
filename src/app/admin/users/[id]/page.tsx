import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminNav } from "@/components/AdminNav";
import { AuditTable, type AuditEntryRow } from "@/components/AuditTable";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { one, query } from "@/lib/db";
import { categoryLabel, priorityBadge, priorityLabel, statusBadge as ticketStatusBadge, statusLabel } from "@/lib/support";
import { fmtDate, fmtDateTime, fmtGhs, statusBadge as appStatusBadge } from "@/lib/ui";

export const dynamic = "force-dynamic";

type AdminUserRow = {
  id: string;
  email: string;
  name: string | null;
  is_admin: boolean;
  login_notifications: boolean;
  github_login: string | null;
  github_connected_at: string | null;
  github_connected: boolean;
  has_password: boolean;
  passkey_count: number;
  created_at: string;
};

type UserWorkspaceRow = {
  id: string;
  name: string;
  slug: string;
  plan_code: string;
  subscription_status: string;
  billing_cycle: string;
  trial_ends_at: string | null;
  current_period_end: string | null;
  created_at: string;
  apps: number;
  databases: number;
  role: string;
};

type UserAppRow = {
  id: string;
  name: string;
  workspace_name: string;
  url: string | null;
  status: string;
  repo_url: string;
  branch: string;
  build_pack: string;
  auto_deploy: boolean;
  last_deployment_status: string | null;
  created_at: string;
};

type UserPaymentRow = {
  id: string;
  reference: string;
  plan_code: string;
  billing_cycle: string;
  mode: string;
  amount_pesewas: number;
  status: string;
  created_at: string;
  workspace_name: string | null;
};

type UserTicketRow = {
  id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  updated_at: string;
  workspace_name: string;
};

type UserSessionRow = {
  id: string;
  ip: string | null;
  method: string;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string | null;
  expires_at: string;
  active: boolean;
};

type UserAuditRow = AuditEntryRow & { id: string };

function workspaceBadge(status: string): string {
  if (status === "active") return "badge badge-green";
  if (status === "trialing") return "badge badge-orange";
  if (status === "past_due" || status === "suspended") return "badge badge-red";
  return "badge";
}

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();

  const user = await one<AdminUserRow>(
    `SELECT u.id, u.email, u.name, u.is_admin, u.login_notifications, u.github_login, u.github_connected_at, u.created_at,
            (u.github_token IS NOT NULL) AS github_connected,
            (u.password_hash IS NOT NULL) AS has_password,
            (SELECT count(*)::int FROM passkeys p WHERE p.user_id = u.id) AS passkey_count
       FROM users u WHERE u.id = $1`,
    [id],
  ).catch(() => null);
  if (!user) notFound();

  const workspaceSelect = `SELECT w.id, w.name, w.slug, w.plan_code, w.subscription_status, w.billing_cycle,
            w.trial_ends_at, w.current_period_end, w.created_at,
            (SELECT count(*)::int FROM apps a WHERE a.workspace_id = w.id AND a.status <> 'deleted') AS apps,
            (SELECT count(*)::int FROM databases d WHERE d.workspace_id = w.id) AS databases`;

  const [ownedWorkspaces, memberWorkspaces, apps, payments, tickets, sessions, audit] = await Promise.all([
    query<UserWorkspaceRow>(
      `${workspaceSelect}, 'owner'::text AS role FROM workspaces w WHERE w.owner_id = $1 ORDER BY w.created_at DESC`,
      [user.id],
    ),
    query<UserWorkspaceRow>(
      `${workspaceSelect}, m.role::text AS role FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = $1 AND w.owner_id <> $1 ORDER BY w.created_at DESC`,
      [user.id],
    ),
    query<UserAppRow>(
      `SELECT a.id, a.name, w.name AS workspace_name, a.url, a.status, a.repo_url, a.branch, a.build_pack,
              a.auto_deploy, a.last_deployment_status, a.created_at
         FROM apps a
         JOIN workspaces w ON w.id = a.workspace_id
        WHERE a.status <> 'deleted'
          AND (w.owner_id = $1 OR EXISTS (SELECT 1 FROM workspace_members m WHERE m.workspace_id = w.id AND m.user_id = $1))
        ORDER BY a.created_at DESC`,
      [user.id],
    ),
    query<UserPaymentRow>(
      `SELECT p.id, p.reference, p.plan_code, p.billing_cycle, p.mode, p.amount_pesewas, p.status, p.created_at, w.name AS workspace_name
         FROM payments p
         LEFT JOIN workspaces w ON w.id = p.workspace_id
        WHERE p.user_id = $1 OR w.owner_id = $1
        ORDER BY p.created_at DESC
        LIMIT 15`,
      [user.id],
    ),
    query<UserTicketRow>(
      `SELECT t.id, t.subject, t.category, t.priority, t.status, t.updated_at, w.name AS workspace_name
         FROM support_tickets t
         JOIN workspaces w ON w.id = t.workspace_id
        WHERE t.user_id = $1 OR w.owner_id = $1
        ORDER BY t.updated_at DESC
        LIMIT 15`,
      [user.id],
    ),
    query<UserSessionRow>(
      `SELECT id, ip, method, user_agent, created_at, last_seen_at, expires_at, (expires_at > now()) AS active
         FROM sessions
        WHERE user_id = $1
        ORDER BY COALESCE(last_seen_at, created_at) DESC
        LIMIT 10`,
      [user.id],
    ),
    query<UserAuditRow>(
      `SELECT a.*, w.name AS workspace_name
         FROM audit_logs a
         LEFT JOIN workspaces w ON w.id = a.workspace_id
        WHERE a.user_id = $1 OR a.actor_email = $2 OR w.owner_id = $1
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT 20`,
      [user.id, user.email],
    ),
  ]);

  const workspaces: UserWorkspaceRow[] = [...ownedWorkspaces, ...memberWorkspaces];
  const auditHref = `/admin/audit?q=${encodeURIComponent(user.email)}`;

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
      <main className="container-x max-w-[1150px] space-y-6 py-8">
        <div>
          <Link href="/admin/users" className="link text-[13px]">← All users</Link>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">{user.name || user.email}</h1>
                {user.is_admin && <span className="badge badge-orange">Admin</span>}
              </div>
              <p className="mt-1 text-[13.5px] text-[#5d657a]">
                {user.email} · Joined {fmtDateTime(user.created_at)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a href={`mailto:${user.email}`} className="btn btn-sm">Email user</a>
              <Link href={auditHref} className="btn btn-sm">Full audit log</Link>
            </div>
          </div>
        </div>

        <section className="card grid gap-3 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Role</div>
            <div className="mt-1 font-medium text-[#07080c]">{user.is_admin ? "Platform administrator" : "Customer"}</div>
            <div className="mt-0.5 text-[12px] text-[#5d657a]">{user.login_notifications ? "Login alerts on" : "Login alerts off"}</div>
          </div>
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Security</div>
            <div className="mt-1 font-medium text-[#07080c]">{user.has_password ? "Password set" : "No password"}</div>
            <div className="mt-0.5 text-[12px] text-[#5d657a]">{user.passkey_count} passkey{user.passkey_count === 1 ? "" : "s"}</div>
          </div>
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">GitHub</div>
            <div className="mt-1 truncate font-medium text-[#07080c]">{user.github_login ? `@${user.github_login}` : "Not connected"}</div>
            <div className="mt-0.5 text-[12px] text-[#5d657a]">{user.github_connected_at ? `Connected ${fmtDate(user.github_connected_at)}` : "No GitHub OAuth token"}</div>
          </div>
          <div className="subcard p-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Footprint</div>
            <div className="mt-1 font-medium text-[#07080c]">{workspaces.length} workspace{workspaces.length === 1 ? "" : "s"} · {apps.length} app{apps.length === 1 ? "" : "s"}</div>
            <div className="mt-0.5 text-[12px] text-[#5d657a]">{tickets.length} ticket{tickets.length === 1 ? "" : "s"} · {payments.length} payment{payments.length === 1 ? "" : "s"}</div>
          </div>
        </section>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Workspaces</h2>
            <span className="text-[12.5px] text-[#5d657a]">{workspaces.length} total</span>
          </div>
          {workspaces.length === 0 ? (
            <p className="text-[13px] text-[#5d657a]">This user does not own or belong to any workspace.</p>
          ) : (
            <div className="overflow-x-auto border border-[#dfe2ea]">
              <table className="w-full text-left text-[13px]">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Workspace</th>
                    <th className="px-3 py-2.5 font-semibold">Role</th>
                    <th className="px-3 py-2.5 font-semibold">Plan</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Renews</th>
                    <th className="px-3 py-2.5 font-semibold">Apps</th>
                    <th className="px-3 py-2.5 font-semibold">Databases</th>
                    <th className="px-3 py-2.5 font-semibold">Created</th>
                    <th className="px-3 py-2.5 font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {workspaces.map((w) => (
                    <tr key={w.id} className="table-row">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#07080c]">{w.name}</div>
                        <div className="mono text-[11.5px] text-[#5d657a]">{w.slug}</div>
                      </td>
                      <td className="px-3 py-2.5 capitalize text-[#5d657a]">{w.role}</td>
                      <td className="px-3 py-2.5 text-[#5d657a]">{w.plan_code} · {w.billing_cycle}</td>
                      <td className="px-3 py-2.5"><span className={workspaceBadge(w.subscription_status)}>{w.subscription_status}</span></td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">
                        {w.subscription_status === "trialing" ? (w.trial_ends_at ? `Trial ends ${fmtDate(w.trial_ends_at)}` : "Trial") : w.current_period_end ? fmtDate(w.current_period_end) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[#5d657a]">{w.apps}</td>
                      <td className="px-3 py-2.5 text-[#5d657a]">{w.databases}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDate(w.created_at)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <Link href={`/admin/audit?ws=${w.id}`} className="link text-[12.5px]">Activity</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Apps</h2>
            <span className="text-[12.5px] text-[#5d657a]">{apps.length} app{apps.length === 1 ? "" : "s"}</span>
          </div>
          {apps.length === 0 ? (
            <p className="text-[13px] text-[#5d657a]">No apps in this user&apos;s workspaces.</p>
          ) : (
            <div className="overflow-x-auto border border-[#dfe2ea]">
              <table className="w-full text-left text-[13px]">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">App</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">URL</th>
                    <th className="px-3 py-2.5 font-semibold">Repository</th>
                    <th className="px-3 py-2.5 font-semibold">Auto-deploy</th>
                    <th className="px-3 py-2.5 font-semibold">Last deploy</th>
                    <th className="px-3 py-2.5 font-semibold">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {apps.map((a) => {
                    const badge = appStatusBadge(a.status);
                    return (
                      <tr key={a.id} className="table-row">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#07080c]">{a.name}</div>
                          <div className="text-[12px] text-[#5d657a]">{a.workspace_name} · {a.build_pack}</div>
                        </td>
                        <td className="px-3 py-2.5"><span className={badge.cls}>{badge.label}</span></td>
                        <td className="max-w-[220px] px-3 py-2.5">
                          {a.url ? (
                            <a href={a.url} target="_blank" rel="noreferrer" className="link block truncate text-[12.5px]" title={a.url}>
                              {a.url.replace(/^https?:\/\//, "")} ↗
                            </a>
                          ) : (
                            <span className="text-[#5d657a]">—</span>
                          )}
                        </td>
                        <td className="max-w-[240px] px-3 py-2.5">
                          <div className="mono truncate text-[11.5px] text-[#3f4760]" title={a.repo_url}>{a.repo_url.replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\.git$/, "")}</div>
                          <div className="text-[11.5px] text-[#5d657a]">branch {a.branch}</div>
                        </td>
                        <td className="px-3 py-2.5 text-[#5d657a]">{a.auto_deploy ? "On" : "Off"}</td>
                        <td className="px-3 py-2.5 text-[#5d657a]">{a.last_deployment_status || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDate(a.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card space-y-3">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Payments</h2>
            {payments.length === 0 ? (
              <p className="text-[13px] text-[#5d657a]">No payments from this user yet.</p>
            ) : (
              <div className="space-y-2">
                {payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#07080c]">{p.plan_code} · {p.billing_cycle} · {p.mode}</div>
                      <div className="mono truncate text-[11.5px] text-[#5d657a]">{p.reference}</div>
                      <div className="truncate text-[11.5px] text-[#5d657a]">{p.workspace_name || "—"} · {fmtDateTime(p.created_at)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-[#07080c]">{fmtGhs(p.amount_pesewas)}</div>
                      <div className={p.status === "success" ? "text-[#0b6b4f]" : "text-[#b45309]"}>{p.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card space-y-3">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Support tickets</h2>
            {tickets.length === 0 ? (
              <p className="text-[13px] text-[#5d657a]">No support tickets from this user yet.</p>
            ) : (
              <div className="space-y-2">
                {tickets.map((t) => (
                  <Link key={t.id} href={`/admin/support/${t.id}`} className="block border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2 text-[12.5px] transition-colors hover:border-[#07080c]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[#07080c]">{t.subject}</span>
                      <span className={ticketStatusBadge(t.status)}>{statusLabel(t.status, true)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-[#5d657a]">
                      <span>{t.workspace_name}</span>
                      <span>·</span>
                      <span>{categoryLabel(t.category)}</span>
                      <span>·</span>
                      <span className={priorityBadge(t.priority)}>{priorityLabel(t.priority)}</span>
                      <span>·</span>
                      <span>{fmtDateTime(t.updated_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Sessions</h2>
            <span className="text-[12.5px] text-[#5d657a]">{sessions.length} recent</span>
          </div>
          {sessions.length === 0 ? (
            <p className="text-[13px] text-[#5d657a]">No sessions recorded.</p>
          ) : (
            <div className="overflow-x-auto border border-[#dfe2ea]">
              <table className="w-full text-left text-[13px]">
                <thead className="table-head">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Method</th>
                    <th className="px-3 py-2.5 font-semibold">IP</th>
                    <th className="px-3 py-2.5 font-semibold">Device</th>
                    <th className="px-3 py-2.5 font-semibold">Last seen</th>
                    <th className="px-3 py-2.5 font-semibold">Signed in</th>
                    <th className="px-3 py-2.5 font-semibold">Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id} className="table-row">
                      <td className="px-3 py-2.5"><span className={s.active ? "badge badge-green" : "badge"}>{s.active ? "Active" : "Expired"}</span></td>
                      <td className="px-3 py-2.5 capitalize text-[#5d657a]">{s.method}</td>
                      <td className="mono px-3 py-2.5 text-[12px] text-[#5d657a]">{s.ip || "—"}</td>
                      <td className="max-w-[300px] truncate px-3 py-2.5 text-[12px] text-[#5d657a]" title={s.user_agent ?? ""}>{s.user_agent || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(s.last_seen_at || s.created_at)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(s.created_at)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(s.expires_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[18px] font-bold text-[#07080c]">Recent activity</h2>
            <Link href={auditHref} className="link text-[12.5px]">View all in audit log →</Link>
          </div>
          <div className="card overflow-hidden p-0">
            <AuditTable entries={audit} showWorkspace />
          </div>
        </section>
      </main>
    </div>
  );
}
