import Link from "next/link";
import { NewAppForm, type RepoOption } from "@/components/NewAppForm";
import { requireUser } from "@/lib/auth";
import { decryptSecret } from "@/lib/crypto";
import { listGithubRepos } from "@/lib/github";
import { PLANS } from "@/lib/plans";
import { appBaseDomain } from "@/lib/settings";
import { countApps, getActiveWorkspace, isUsableWorkspace, subscriptionBlocker } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function NewAppPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const plan = PLANS[workspace.plan_code] ?? PLANS.trial;
  const canManage = role === "owner" || role === "admin";
  const usable = isUsableWorkspace(workspace);
  const count = await countApps(workspace.id);
  const atLimit = count >= plan.apps;
  const baseDomain = await appBaseDomain().catch(() => "apps.tattahtech.com");

  let repos: RepoOption[] = [];
  if (user.github_token) {
    try {
      const token = decryptSecret(user.github_token);
      const list = token ? await listGithubRepos(token) : [];
      repos = list.map((r) => ({ fullName: r.full_name, defaultBranch: r.default_branch, private: r.private }));
    } catch {
      repos = [];
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <Link href="/dashboard" className="link text-[13px]">
          ← Back to apps
        </Link>
        <h2 className="mt-2 font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">New app</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">
          We create the app in Coolify, build it and give you a live HTTPS URL. {plan.name} plan: {count}/{plan.apps} apps used.
        </p>
      </div>

      {!canManage ? (
        <div className="warn-box text-[13.5px]">Only workspace owners and admins can create apps.</div>
      ) : !usable ? (
        <div className="warn-box text-[13.5px]">{subscriptionBlocker(workspace)}</div>
      ) : atLimit ? (
        <div className="warn-box text-[13.5px]">
          Your {plan.name} plan includes {plan.apps} app{plan.apps === 1 ? "" : "s"}.{" "}
          <Link href="/dashboard/billing" className="link">
            Upgrade your plan
          </Link>{" "}
          to add more.
        </div>
      ) : (
        <div className="card">
          <NewAppForm repos={repos} baseDomain={baseDomain} />
        </div>
      )}

      {canManage && usable && !user.github_token && (
        <p className="text-[13px] text-[#5d657a]">
          Tip:{" "}
          <Link href="/dashboard/settings" className="link">
            connect your GitHub account
          </Link>{" "}
          to pick from your repositories instead of pasting URLs.
        </p>
      )}
    </div>
  );
}
