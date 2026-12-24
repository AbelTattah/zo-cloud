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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061025] px-4 py-12 text-[#f4f7ff]">
      <div className="pointer-events-none absolute inset-0 dots opacity-30" />
      <div className="pointer-events-none absolute -top-32 right-[-10%] h-[420px] w-[420px] rounded-full bg-[#ff6922]/20 blur-[130px]" />
      <div className="relative z-10 w-full max-w-[420px]">
        <div className="mb-6 flex justify-center">
          <Link href="/">
            <Logo size={30} />
          </Link>
        </div>
        <div className="card p-6 sm:p-7">
          <h1 className="text-[22px] font-bold tracking-tight">Welcome back</h1>
          <p className="mb-5 mt-1 text-[13.5px] text-[#94a3bd]">Log in to manage your apps and billing.</p>
          <LoginForm githubConfigured={Boolean(gh)} error={sp.error ?? null} next={sp.next} />
        </div>
      </div>
    </div>
  );
}
