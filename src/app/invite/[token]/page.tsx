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
    body = <p className="text-[14px] text-[#5d657a]">This invite link is invalid.</p>;
  } else if (invite.accepted_at) {
    body = <p className="text-[14px] text-[#5d657a]">This invite has already been accepted.</p>;
  } else if (new Date(invite.expires_at) <= new Date()) {
    body = <p className="text-[14px] text-[#5d657a]">This invite has expired. Ask for a new one.</p>;
  } else if (!user) {
    body = (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-[#5d657a]">
          {invite.inviter || "A teammate"} invited <span className="font-semibold text-[#0c1530]">{invite.email}</span> to join{" "}
          <span className="font-semibold text-[#0c1530]">{invite.workspace_name}</span>.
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
      <p className="text-[14px] leading-relaxed text-[#5d657a]">
        This invite was sent to <span className="font-semibold text-[#0c1530]">{invite.email}</span>, but you&apos;re logged in as {user.email}. Log in with the
        invited email to accept it.
      </p>
    );
  } else {
    body = (
      <div className="space-y-4">
        <p className="text-[14px] leading-relaxed text-[#5d657a]">
          You&apos;ve been invited to join <span className="font-semibold text-[#0c1530]">{invite.workspace_name}</span> on Tattah Cloud.
        </p>
        <ActionButton href="/api/team/accept" body={{ token }} label="Join workspace" className="btn btn-primary" redirectTo="/dashboard" />
      </div>
    );
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="auth-side hidden flex-col justify-between p-10 lg:flex xl:p-14">
        <Link href="/" aria-label="Tattah Cloud home" className="self-start">
          <Logo variant="on-dark" className="h-12 w-auto" />
        </Link>
        <div>
          <span className="hero-tag">Team invite</span>
          <h2 className="mt-5 font-display text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-white">
            Build together.
            <br />
            <span className="text-[#ff7a3d]">Ship together.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/70">
            Join a shared Tattah Cloud workspace to deploy apps, manage databases and keep billing in one place.
          </p>
        </div>
        <div className="flex gap-6 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-white/40">
          <span>Accra, Ghana</span>
          <span>info@tattahtech.com</span>
        </div>
      </aside>

      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex lg:hidden">
            <Link href="/" aria-label="Tattah Cloud home">
              <Logo className="h-10 w-auto" />
            </Link>
          </div>
          <div className="eyebrow">Workspace invite</div>
          <h1 className="mb-5 mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">Join your team</h1>
          <div className="card p-6 sm:p-7">{body}</div>
        </div>
      </main>
    </div>
  );
}
