import Link from "next/link";
import { CopyField } from "@/components/CopyField";
import { LoginAlertsToggle, PasskeyManager, PasswordForm, SessionManager, type PasskeyItem, type SessionItem } from "@/components/SecurityPanels";
import { currentSession, requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { describeDevice } from "@/lib/device";
import { appUrl, getGithubOAuth } from "@/lib/settings";
import { fmtDateTime } from "@/lib/ui";
import { getActiveWorkspace, planFor } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ github?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const plan = planFor(workspace);
  const base = await appUrl();
  const ghConfigured = Boolean(await getGithubOAuth().catch(() => null));
  const hasPassword = Boolean(user.password_hash);

  const [pkRows, sessionRows, current] = await Promise.all([
    query<{ id: string; name: string; created_at: string; last_used_at: string | null; backed_up: boolean; device_type: string | null }>(
      "SELECT id, name, created_at::text AS created_at, last_used_at::text AS last_used_at, backed_up, device_type FROM passkeys WHERE user_id = $1 ORDER BY created_at DESC",
      [user.id]
    ).catch(() => []),
    query<{ id: string; token_hash: string; ip: string | null; user_agent: string | null; method: string; created_at: string; last_seen_at: string | null }>(
      `SELECT id::text AS id, token_hash, ip, user_agent, method, created_at::text AS created_at, last_seen_at::text AS last_seen_at
         FROM sessions
        WHERE user_id = $1 AND expires_at > now()
        ORDER BY GREATEST(COALESCE(last_seen_at, created_at), created_at) DESC
        LIMIT 30`,
      [user.id]
    ).catch(() => []),
    currentSession().catch(() => null),
  ]);

  const passkeys: PasskeyItem[] = pkRows.map((p) => ({
    id: p.id,
    name: p.name,
    createdAt: p.created_at,
    lastUsedAt: p.last_used_at,
    backedUp: p.backed_up,
    synced: p.device_type === "singleDevice",
  }));

  const sessions: SessionItem[] = sessionRows.map((s) => ({
    id: s.id,
    device: describeDevice(s.user_agent),
    ip: s.ip || "unknown IP",
    method: s.method || "password",
    createdAt: s.created_at,
    lastSeenAt: s.last_seen_at,
    current: Boolean(current && s.token_hash === current.tokenHash),
  }));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">Settings</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">Your account, sign-in security, GitHub connection and workspace details.</p>
      </div>

      {sp.github === "connected" && <div className="ok-box text-[13.5px]">GitHub connected as @{user.github_login}. You can now pick private repos and start the trial.</div>}

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">GitHub account</h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[13.5px] text-[#5d657a]">
            {user.github_login ? (
              <>
                Connected as <span className="font-semibold text-[#07080c]">@{user.github_login}</span>
                {user.github_connected_at ? <span className="text-[#5d657a]"> · since {fmtDateTime(user.github_connected_at)}</span> : null}
              </>
            ) : (
              "Not connected. Connecting GitHub lets you deploy private repos, pick from your repo list and start the 7-day trial."
            )}
          </div>
          {ghConfigured ? (
            <a href="/api/auth/github?mode=link" className="btn">
              {user.github_login ? "Reconnect GitHub" : "Connect GitHub"}
            </a>
          ) : (
            <span className="badge badge-amber">GitHub OAuth not configured</span>
          )}
        </div>
        {!ghConfigured && (
          <p className="text-[12.5px] text-[#5d657a]">
            An admin needs to add GitHub OAuth credentials in{" "}
            <Link href="/admin" className="link">
              the admin panel
            </Link>{" "}
            (callback URL <span className="mono">{base}/api/auth/github/callback</span>).
          </p>
        )}
      </section>

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">Account</h3>
        <div className="grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Name</div>
            <div className="mt-1 font-medium">{user.name || "—"}</div>
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Email</div>
            <div className="mt-1 font-medium">{user.email}</div>
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Password</div>
            <div className="mt-1 font-medium">{user.password_hash ? "Set" : "Not set (GitHub only)"}</div>
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Member since</div>
            <div className="mt-1 font-medium">{fmtDateTime(user.created_at)}</div>
          </div>
        </div>
      </section>

      <section className="card space-y-6">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Security</h3>
          <p className="mt-1 text-[13px] text-[#5d657a]">Passkeys, password, active sign-ins and sign-in alerts.</p>
        </div>

        <div className="space-y-2">
          <h4 className="text-[13.5px] font-semibold text-[#07080c]">Passkeys</h4>
          <PasskeyManager passkeys={passkeys} hasPassword={hasPassword} />
        </div>

        <div className="space-y-3 border-t border-[#e9ebf1] pt-5">
          <h4 className="text-[13.5px] font-semibold text-[#07080c]">{hasPassword ? "Change password" : "Set a password"}</h4>
          <PasswordForm hasPassword={hasPassword} />
        </div>

        <div className="space-y-3 border-t border-[#e9ebf1] pt-5">
          <h4 className="text-[13.5px] font-semibold text-[#07080c]">Active sessions</h4>
          <SessionManager sessions={sessions} />
        </div>

        <div className="space-y-3 border-t border-[#e9ebf1] pt-5">
          <h4 className="text-[13.5px] font-semibold text-[#07080c]">Email notifications</h4>
          <LoginAlertsToggle enabled={Boolean(user.login_notifications)} />
        </div>
      </section>

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">Workspace</h3>
        <div className="grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Workspace name</div>
            <div className="mt-1 font-medium">{workspace.name}</div>
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Your role</div>
            <div className="mt-1 font-medium capitalize">{role}</div>
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Plan</div>
            <div className="mt-1 font-medium">{plan.name}</div>
          </div>
          <div className="subcard p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">App base domain</div>
            <div className="mono mt-1 text-[12.5px]">*.apps</div>
          </div>
        </div>
        <CopyField label="Invite / referral link" value={`${base}/signup?referral=${workspace.slug}`} />
      </section>
    </div>
  );
}
