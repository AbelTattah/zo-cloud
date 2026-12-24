import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getPlatformStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const status = await getPlatformStatus().catch(() => null);
  const components = status?.components ?? [];
  const allOk = status?.ok ?? false;
  return (
    <div className="min-h-screen bg-[#061025] text-[#f4f7ff]">
      <header className="border-b border-white/10">
        <div className="container-x flex items-center justify-between py-4">
          <Link href="/">
            <Logo />
          </Link>
          <Link href="/dashboard" className="btn btn-sm">
            Dashboard
          </Link>
        </div>
      </header>
      <main className="container-x max-w-3xl py-12">
        <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#ff8754]">System status</div>
        <h1 className="mt-2 text-[32px] font-bold tracking-tight">Zo Cloud status</h1>
        <div className={`mt-6 flex items-center gap-3 rounded-2xl border px-5 py-4 ${allOk ? "border-[#34d399]/30 bg-[#34d399]/10" : "border-[#fbbf24]/30 bg-[#fbbf24]/10"}`}>
          <span className={`h-2.5 w-2.5 rounded-full ${allOk ? "bg-[#34d399]" : "bg-[#fbbf24]"}`} />
          <div>
            <div className="text-[15px] font-semibold">{allOk ? "All systems operational" : "Some systems are degraded"}</div>
            {status?.checkedAt && <div className="text-[12.5px] text-[#94a3bd]">Checked {new Date(status.checkedAt).toLocaleString()}</div>}
          </div>
        </div>
        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#0b1630]">
          {components.map((c) => (
            <div key={c.name} className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 last:border-0">
              <div className="flex items-center gap-3">
                <span className={`h-2 w-2 rounded-full ${c.ok ? "bg-[#34d399]" : "bg-[#f87171]"}`} />
                <span className="text-[14.5px] font-medium">{c.name}</span>
              </div>
              <span className={`text-[13px] ${c.ok ? "text-[#a7f3d0]" : "text-[#fca5a5]"}`}>{c.detail}</span>
            </div>
          ))}
        </div>
        <p className="mt-6 text-[12.5px] text-[#7f90ae]">
          This page refreshes on every visit. For support, email{" "}
          <a href="mailto:info@tattahtech.com" className="link">
            info@tattahtech.com
          </a>{" "}
          or call 024 825 2770.
        </p>
      </main>
    </div>
  );
}
