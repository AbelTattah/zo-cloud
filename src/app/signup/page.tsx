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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061025] px-4 py-12 text-[#f4f7ff]">
      <div className="pointer-events-none absolute inset-0 dots opacity-30" />
      <div className="pointer-events-none absolute -top-32 left-[-10%] h-[420px] w-[420px] rounded-full bg-[#ff6922]/20 blur-[130px]" />
      <div className="relative z-10 w-full max-w-[440px]">
        <div className="mb-6 flex justify-center">
          <Link href="/">
            <Logo size={30} />
          </Link>
        </div>
        <div className="card p-6 sm:p-7">
          <h1 className="text-[22px] font-bold tracking-tight">Create your account</h1>
          <p className="mb-5 mt-1 text-[13.5px] text-[#94a3bd]">Start with a 7-day free trial. No card needed.</p>
          <SignupForm githubConfigured={Boolean(gh)} referral={referral} invite={inviteValid ? sp.invite : undefined} email={inviteEmail} />
        </div>
      </div>
    </div>
  );
}
