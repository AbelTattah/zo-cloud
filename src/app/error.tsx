"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/Logo";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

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
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-[#07080c]">Something went wrong</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#5d657a]">
            This page could not be loaded. It is usually temporary — try again, and if it keeps happening, contact support.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={reset} className="btn btn-primary">
              Try again
            </button>
            <Link href="/dashboard" className="btn">
              Go to dashboard
            </Link>
            <a href="mailto:info@tattahtech.com" className="btn btn-ghost">
              Email support
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
