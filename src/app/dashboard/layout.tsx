import Link from "next/link";
import { cookies } from "next/headers";
import { DashboardShell } from "@/components/DashboardShell";
import { requireUser } from "@/lib/auth";
import { getActiveWorkspace, workspaceStatusLabel } from "@/lib/workspaces";
import { PLANS } from "@/lib/plans";

export const dynamic = "force-dynamic";

function daysLeft(date: string | null): number {
  if (!date) return 0;
  return Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000));
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) throw new Error("Could not load workspace");
  const { workspace, role, workspaces } = active;
  const plan = PLANS[workspace.plan_code] ?? PLANS.trial;
  const cookieStore = await cookies();
  const initialCollapsed = cookieStore.get("zo_sidebar_collapsed")?.value === "1";

  let banner: React.ReactNode = null;
  if (workspace.subscription_status === "inactive" || workspace.subscription_status === "canceled") {
    banner = (
      <div className="warn-box flex flex-wrap items-center justify-between gap-3">
        <span>Your workspace is not on an active plan yet. Start a 7-day free trial or choose a plan to deploy apps.</span>
        <Link href="/dashboard/billing" className="btn btn-primary btn-sm">
          Start trial / pick plan
        </Link>
      </div>
    );
  } else if (workspace.subscription_status === "trialing") {
    banner = (
      <div className="ok-box flex flex-wrap items-center justify-between gap-3">
        <span>
          Trial · {plan.name} limits · {daysLeft(workspace.trial_ends_at)} day{daysLeft(workspace.trial_ends_at) === 1 ? "" : "s"} left. No card needed until you upgrade.
        </span>
        <Link href="/dashboard/billing" className="btn btn-primary btn-sm">
          Choose a plan
        </Link>
      </div>
    );
  } else if (workspace.subscription_status === "past_due") {
    banner = (
      <div className="error-box flex flex-wrap items-center justify-between gap-3">
        <span>
          Payment due · your workspace will be suspended in {daysLeft(workspace.grace_until)} day{daysLeft(workspace.grace_until) === 1 ? "" : "s"} unless we receive payment.
        </span>
        <Link href="/dashboard/billing" className="btn btn-primary btn-sm">
          Pay now
        </Link>
      </div>
    );
  } else if (workspace.subscription_status === "suspended") {
    banner = (
      <div className="error-box flex flex-wrap items-center justify-between gap-3">
        <span>Workspace suspended · your apps and databases are stopped. Pay to bring them back online.</span>
        <Link href="/dashboard/billing" className="btn btn-primary btn-sm">
          Reactivate
        </Link>
      </div>
    );
  }

  return (
    <DashboardShell
      initialCollapsed={initialCollapsed}
      user={{ name: user.name, email: user.email }}
      workspaces={workspaces.map((w) => ({ id: w.id, name: w.name }))}
      activeId={workspace.id}
      isAdmin={user.is_admin}
    >
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3 border-b border-[#dfe2ea] pb-5">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">{workspace.name}</h1>
          <p className="mt-1.5 text-[13px] text-[#5d657a]">
            {workspaceStatusLabel(workspace)} · {plan.name}
          </p>
        </div>
        {role !== "owner" && <span className="badge">{role}</span>}
      </div>
      {banner && <div className="mb-6">{banner}</div>}
      {children}
    </DashboardShell>
  );
}
