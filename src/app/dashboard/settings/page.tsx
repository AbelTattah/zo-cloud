import Link from "next/link";
import { CopyField } from "@/components/CopyField";
import { requireUser } from "@/lib/auth";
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

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-[22px] font-bold tracking-tight">Settings</h2>
        <p className="mt-1 text-[14px] text-[#94a3bd]">Your account, GitHub connection and workspace details.</p>
      </div>

      {sp.github === "connected" && <div className="ok-box text-[13.5px]">GitHub connected as @{user.github_login}. You can now pick private repos and start the trial.</div>}

      <section className="card space-y-4">
        <h3 className="text-[16px] font-semibold">GitHub account</h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[13.5px] text-[#a9b6d0]">
            {user.github_login ? (
              <>
                Connected as <span className="font-semibold text-white">@{user.github_login}</span>
                {user.github_connected_at ? <span className="text-[#8394b3]"> · since {fmtDateTime(user.github_connected_at)}</span> : null}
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
          <p className="text-[12.5px] text-[#7f90ae]">
            An admin needs to add GitHub OAuth credentials in{" "}
            <Link href="/admin" className="link">
              the admin panel
            </Link>{" "}
            (callback URL <span className="mono">{base}/api/auth/github/callback</span>).
          </p>
        )}
      </section>

      <section className="card space-y-4">
        <h3 className="text-[16px] font-semibold">Account</h3>
        <div className="grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Name</div>
            <div className="mt-1 font-medium">{user.name || "—"}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Email</div>
            <div className="mt-1 font-medium">{user.email}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Password</div>
            <div className="mt-1 font-medium">{user.password_hash ? "Set" : "Not set (GitHub only)"}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Member since</div>
            <div className="mt-1 font-medium">{fmtDateTime(user.created_at)}</div>
          </div>
        </div>
      </section>

      <section className="card space-y-4">
        <h3 className="text-[16px] font-semibold">Workspace</h3>
        <div className="grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Workspace name</div>
            <div className="mt-1 font-medium">{workspace.name}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Your role</div>
            <div className="mt-1 font-medium capitalize">{role}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">Plan</div>
            <div className="mt-1 font-medium">{plan.name}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="text-[11.5px] uppercase tracking-wider text-[#7f90ae]">App base domain</div>
            <div className="mono mt-1 text-[12.5px]">*.apps</div>
          </div>
        </div>
        <CopyField label="Invite / referral link" value={`${base}/signup?referral=${workspace.slug}`} />
      </section>
    </div>
  );
}
