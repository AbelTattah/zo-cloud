import type { ReactNode } from "react";
import Link from "next/link";
import { DocsNav } from "@/components/DocsNav";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DocsLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  return (
    <div className="min-h-screen bg-white text-[#0c1530]">
      <header className="sticky top-0 z-40 border-b border-[#dfe2ea] bg-white/95 backdrop-blur">
        <div className="container-x flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-4 sm:gap-5">
            <Link href="/" aria-label="Tattah Cloud home" className="shrink-0">
              <Logo className="h-10 w-auto sm:h-11" />
            </Link>
            <span className="hidden border-l border-[#dfe2ea] pl-4 text-[11px] font-bold uppercase tracking-[0.12em] text-[#5d657a] sm:inline sm:pl-5">
              Documentation
            </span>
          </div>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
            <Link href="/" className="nav-link">
              Home
            </Link>
            <Link href="/docs" className="nav-link text-[#c2410c]">
              Docs
            </Link>
            <Link href="/status" className="nav-link">
              Status
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link href="/dashboard" className="btn btn-primary btn-sm">
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="hidden font-display text-[13.5px] font-bold text-[#0c1530] hover:text-[#ff6922] sm:inline">
                  Log in
                </Link>
                <Link href="/signup" className="btn btn-primary btn-sm">
                  Start free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="container-x grid gap-10 py-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:py-10">
        <aside className="hidden lg:block">
          <div className="sticky top-[88px] max-h-[calc(100vh-110px)] overflow-y-auto pb-6 pr-3">
            <DocsNav />
          </div>
        </aside>

        <div className="min-w-0">
          <details className="mb-6 border border-[#dfe2ea] bg-[#f8f9fb] lg:hidden">
            <summary className="cursor-pointer select-none px-4 py-3 font-display text-[14px] font-bold text-[#07080c]">Documentation menu</summary>
            <div className="border-t border-[#dfe2ea] bg-white px-4 py-4">
              <DocsNav />
            </div>
          </details>

          <main className="max-w-[760px]">{children}</main>

          <footer className="mt-16 max-w-[760px] border-t border-[#dfe2ea] pt-6 text-[12.5px] leading-relaxed text-[#5d657a]">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>
                © {new Date().getFullYear()} Tattah Cloud — a Tattah Technologies product. Accra, Ghana.
              </span>
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                <Link href="/" className="hover:text-[#07080c]">
                  Home
                </Link>
                <Link href="/status" className="hover:text-[#07080c]">
                  Status
                </Link>
                <a href="mailto:info@tattahtech.com" className="hover:text-[#07080c]">
                  Email support
                </a>
                <a href="tel:+233248252770" className="hover:text-[#07080c]">
                  024 825 2770
                </a>
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
