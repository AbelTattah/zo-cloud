import Link from "next/link";
import { ActionButton } from "@/components/ActionButton";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await one<{ email: string; accepted_at: string | null; expires_at: string; workspace_name: string; inviter: string | null }>(
    `SELECT i.email, i.accepted_at, i.expires_at, w.name AS workspace_name, u.name AS inviter
       FROM workspace_invites i
       JOIN workspaces w ON w.id = i.workspace_id
       LEFT JOIN users u ON u.id = i.invited_by
      WHERE i.token = $1`,
    [token],
  ).catch(() => null);
  const user = await getCurrentUser().catch(() => null);

  let body: React.ReactNode;
  if (!invite) {
    body = <p className="text-[14px] text-[#a9b6d0]">This invite link is invalid.</p>;
  } else if (invite.accepted_at) {
    body = <p className="text-[14px] text-[#a9b6d0]">This invite has already been accepted.</p>;
  } else if (new Date(invite.expires_at) <= new Date()) {
    body = <p className="text-[14px] text-[#a9b6d0]">This invite has expired. Ask for a new one.</p>;
  } else if (!user) {
    body = (
      <div className="space-y-4">
        <p className="text-[14px] text-[#a9b6d0]">
          {invite.inviter || "A teammate"} invited <span className="font-semibold text-white">{invite.email}</span> to join <span className="font-semibold text-white">{invite.workspace_name}</span>.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={`/signup?invite=${token}&email=${encodeURIComponent(invite.email)}`} className="btn btn-primary">
            Create an account
          </Link>
          <Link href="/login" className="btn">
            Log in
          </Link>
        </div>
      </div>
    );
  } else if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    body = (
      <p className="text-[14px] text-[#a9b6d0]">
        This invite was sent to <span className="font-semibold text-white">{invite.email}</span>, but you&apos;re logged in as {user.email}. Log in with the invited email to accept it.
      </p>
    );
  } else {
    body = (
      <div className="space-y-4">
        <p className="text-[14px] text-[#a9b6d0]">
          You&apos;ve been invited to join <span className="font-semibold text-white">{invite.workspace_name}</span> on Zo Cloud.
        </p>
        <ActionButton href="/api/team/accept" body={{ token }} label="Join workspace" className="btn btn-primary" redirectTo="/dashboard" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#061025] px-4 py-12 text-[#f4f7ff]">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Link href="/">
            <Logo size={30} />
          </Link>
        </div>
        <div className="card p-6 sm:p-7">
          <h1 className="mb-3 text-[20px] font-bold tracking-tight">Workspace invite</h1>
          {body}
        </div>
      </div>
    </div>
  );
}
