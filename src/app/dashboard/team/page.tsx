import { ActionButton } from "@/components/ActionButton";
import { CopyField } from "@/components/CopyField";
import { TeamInviteForm } from "@/components/TeamInviteForm";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { appUrl } from "@/lib/settings";
import { fmtDate } from "@/lib/ui";
import { countPendingInvites, countSeats, getActiveWorkspace, planFor } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

type Member = { user_id: string; email: string; name: string | null; role: string; github_login: string | null };
type Invite = { id: string; email: string; role: string; token: string; expires_at: string; created_at: string };

export default async function TeamPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  const { workspace, role } = active;
  const plan = planFor(workspace);
  const canManage = role === "owner" || role === "admin";
  const isOwner = role === "owner";

  const [members, invites, seats, pending] = await Promise.all([
    query<Member>(
      `SELECT m.user_id, u.email, u.name, m.role, u.github_login
         FROM workspace_members m JOIN users u ON u.id = m.user_id
        WHERE m.workspace_id = $1 ORDER BY m.created_at ASC`,
      [workspace.id],
    ),
    query<Invite>("SELECT id, email, role, token, expires_at, created_at FROM workspace_invites WHERE workspace_id = $1 AND accepted_at IS NULL AND expires_at > now() ORDER BY created_at DESC", [workspace.id]),
    countSeats(workspace.id),
    countPendingInvites(workspace.id),
  ]);
  const base = await appUrl();
  const full = seats + pending >= plan.seats;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#07080c]">Team</h2>
        <p className="mt-1 text-[14px] text-[#5d657a]">
          {plan.name} plan includes {plan.seats} seat{plan.seats === 1 ? "" : "s"}. {seats} member{seats === 1 ? "" : "s"} + {pending} pending invite{pending === 1 ? "" : "s"}.
        </p>
      </div>

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">Invite a teammate</h3>
        <TeamInviteForm
          disabled={!canManage || full}
          disabledReason={
            !canManage
              ? "Only owners and admins can invite teammates."
              : full
                ? plan.seats === 1
                  ? "Team seats start on the Pro plan (3 seats). Upgrade to add teammates."
                  : `All ${plan.seats} seats on your ${plan.name} plan are in use. Upgrade for more seats.`
                : undefined
          }
        />
      </section>

      <section className="card space-y-4">
        <h3 className="font-display text-[17px] font-bold text-[#07080c]">Members</h3>
        <div className="overflow-x-auto border border-[#dfe2ea]">
          <table className="w-full text-left text-[13px]">
            <thead className="table-head">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Member</th>
                <th className="px-3 py-2.5 font-semibold">Role</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.user_id} className="table-row">
                  <td className="px-3 py-3">
                    <div className="font-semibold text-[#07080c]">{m.name || m.email}</div>
                    <div className="text-[12px] text-[#5d657a]">
                      {m.email}
                      {m.github_login ? ` · GitHub @${m.github_login}` : ""}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={m.role === "owner" ? "badge badge-orange" : "badge"}>{m.role}</span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    {isOwner && m.role !== "owner" && m.user_id !== user.id && (
                      <ActionButton
                        href={`/api/team/members/${m.user_id}`}
                        method="DELETE"
                        label="Remove"
                        className="btn btn-ghost btn-sm text-[#b91c1c]"
                        confirm={`Remove ${m.email} from ${workspace.name}? They will lose access to this workspace's apps, databases and billing.`}
                        confirmTitle="Remove teammate"
                        confirmLabel="Remove"
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {invites.length > 0 && (
        <section className="card space-y-4">
          <h3 className="font-display text-[17px] font-bold text-[#07080c]">Pending invites</h3>
          <div className="space-y-4">
            {invites.map((inv) => (
              <div key={inv.id} className="subcard">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-semibold text-[#07080c]">{inv.email}</div>
                    <div className="text-[12px] text-[#5d657a]">
                      Invited {fmtDate(inv.created_at)} · expires {fmtDate(inv.expires_at)}
                    </div>
                  </div>
                  {canManage && <ActionButton href={`/api/team/invites/${inv.id}`} method="DELETE" label="Revoke" className="btn btn-ghost btn-sm text-[#b91c1c]" confirm={`Revoke the pending invite for ${inv.email}? The invite link will stop working.`} confirmTitle="Revoke invite" confirmLabel="Revoke" />}
                </div>
                <div className="mt-3">
                  <CopyField label="Invite link" value={`${base}/invite/${inv.token}`} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
