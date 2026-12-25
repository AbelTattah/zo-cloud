import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { Logo } from "@/components/Logo";
import { getCurrentUser, safeNextPath } from "@/lib/auth";
import { anyPasskeysExist } from "@/lib/passkeys";
import { getGithubOAuth } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; reset?: string }> }) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(next ?? "/dashboard");
  const gh = await getGithubOAuth().catch(() => null);
  const passkeyEnabled = await anyPasskeysExist().catch(() => false);
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="auth-side hidden flex-col justify-between p-10 lg:flex xl:p-14">
        <Link href="/" aria-label="Tattah Cloud home" className="self-start">
          <Logo variant="on-dark" className="h-12 w-auto" />
        </Link>
        <div>
          <h2 className="font-display text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-white">
            Deploy from Ghana.
            <br />
            <span className="text-[#ff7a3d]">Pay in cedis.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/70">
            Push to GitHub and get a live HTTPS URL, managed Postgres and custom domains — billed by card or MoMo through Paystack.
          </p>
          <ul className="mt-7 space-y-2 text-[13.5px] text-white/75">
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> 7-day free trial, no card needed
            </li>
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> Card auto-renew or MoMo monthly link
            </li>
            <li className="flex items-center gap-3">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> A Tattah Technologies product
            </li>
          </ul>
        </div>
        <div className="flex gap-6 text-[12.5px] text-white/45">
          <span>Accra, Ghana</span>
          <span>info@tattahtech.com</span>
        </div>
      </aside>

      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex lg:hidden">
            <Link href="/" aria-label="Tattah Cloud home">
              <Logo className="h-10 w-auto" />
            </Link>
          </div>
          <h1 className="font-display text-[32px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">Welcome back</h1>
          <p className="mt-2 text-[14px] text-[#5d657a]">Log in to manage your apps and billing.</p>
          <div className="card mt-7 p-6 sm:p-7">
            <LoginForm
              githubConfigured={Boolean(gh)}
              passkeyEnabled={passkeyEnabled}
              error={sp.error ?? null}
              notice={sp.reset === "1" ? "Your password has been updated. Sign in with your new password." : null}
              next={next ?? undefined}
            />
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
