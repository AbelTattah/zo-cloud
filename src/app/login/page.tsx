import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { getGithubOAuth } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(sp.next && sp.next.startsWith("/") ? sp.next : "/dashboard");
  const gh = await getGithubOAuth().catch(() => null);
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="auth-side hidden flex-col justify-between p-10 lg:flex xl:p-14">
        <Link href="/" aria-label="Tattah Cloud home" className="self-start">
          <Logo variant="on-dark" className="h-12 w-auto" />
        </Link>
        <div>
          <span className="hero-tag">Built in Ghana</span>
          <h2 className="mt-5 font-display text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-white">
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
        <div className="flex gap-6 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-white/40">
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
          <div className="eyebrow">Client portal</div>
          <h1 className="mt-2 font-display text-[32px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">Welcome back</h1>
          <p className="mt-2 text-[14px] text-[#5d657a]">Log in to manage your apps and billing.</p>
          <div className="card mt-7 p-6 sm:p-7">
            <LoginForm githubConfigured={Boolean(gh)} error={sp.error ?? null} next={sp.next} />
          </div>
          <p className="mt-5 text-center text-[12.5px] text-[#5d657a]">
            <Link href="/" className="link">
              ← Back to tattahtech.com
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
