import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f4f5f8] text-[#0c1530]">
      <header className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex items-center justify-between py-4">
          <Link href="/" aria-label="Tattah Cloud home">
            <Logo className="h-10 w-auto" />
          </Link>
          <Link href="/" className="btn btn-sm">
            Home
          </Link>
        </div>
      </header>
      <main className="container-x flex flex-1 items-center justify-center py-16">
        <div className="w-full max-w-[500px] border border-[#dfe2ea] border-t-[3px] border-t-[#ff6922] bg-white p-8 text-center">
          <div className="mono text-[12px] font-semibold uppercase tracking-[0.14em] text-[#c2410c]">Error 404</div>
          <h1 className="mt-2 font-display text-[26px] font-bold tracking-[-0.02em] text-[#07080c]">Page not found</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#5d657a]">
            The page you are looking for does not exist or may have been moved.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/" className="btn btn-primary">
              Back to home
            </Link>
            <Link href="/dashboard" className="btn">
              Go to dashboard
            </Link>
            <Link href="/status" className="btn btn-ghost">
              System status
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
