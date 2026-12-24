import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/AuthForms";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { getGithubOAuth } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ ref?: string; referral?: string; invite?: string; email?: string }> }) {
  const sp = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user && !sp.invite) redirect("/dashboard");
  const gh = await getGithubOAuth().catch(() => null);
  let inviteEmail = sp.email;
  let inviteValid = false;
  if (sp.invite) {
    const inv = await one<{ email: string; accepted_at: string | null; expires_at: string }>(
      "SELECT email, accepted_at, expires_at FROM workspace_invites WHERE token = $1",
      [sp.invite],
    ).catch(() => null);
    if (inv && !inv.accepted_at && new Date(inv.expires_at) > new Date()) {
      inviteEmail = inv.email;
      inviteValid = true;
    }
  }
  const referral = sp.referral || sp.ref || undefined;
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="auth-side hidden flex-col justify-between p-10 lg:flex xl:p-14">
        <Link href="/" aria-label="Tattah Cloud home" className="self-start">
          <Logo variant="on-dark" className="h-12 w-auto" />
        </Link>
        <div>
          <h2 className="font-display text-[38px] font-bold leading-[1.08] tracking-[-0.03em] text-white">
            Deploy your first app.
            <br />
            <span className="text-[#ff7a3d]">Seven days free.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/70">
            Connect a GitHub repo, pick a branch and Tattah Cloud builds, deploys and serves it over HTTPS. Upgrade when you are ready — no card for the trial.
          </p>
          <ul className="mt-7 space-y-2 text-[13.5px] text-white/75">
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> 1 app · 512 MB RAM during the trial
            </li>
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> Starter from GHS 49 a month
            </li>
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> Refer a friend, get GHS 50 credit
            </li>
          </ul>
        </div>
        <div className="flex gap-6 text-[12.5px] text-white/45">
          <span>Accra, Ghana</span>
          <span>024 825 2770</span>
        </div>
      </aside>

      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex lg:hidden">
            <Link href="/" aria-label="Tattah Cloud home">
              <Logo className="h-10 w-auto" />
            </Link>
          </div>
          <h1 className="font-display text-[32px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">Create your account</h1>
          <p className="mt-2 text-[14px] text-[#5d657a]">Start with a 7-day free trial. No card needed.</p>
          <div className="card mt-7 p-6 sm:p-7">
            <SignupForm githubConfigured={Boolean(gh)} referral={referral} invite={inviteValid ? sp.invite : undefined} email={inviteEmail} />
          </div>
          <p className="mt-5 text-center text-[12.5px] text-[#5d657a]">
            <Link href="/" className="link">
              ← Back to home
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
