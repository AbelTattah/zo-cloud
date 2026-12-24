import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getPlatformStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const status = await getPlatformStatus().catch(() => null);
  const components = status?.components ?? [];
  const allOk = status?.ok ?? false;
  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]">
      <header className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex items-center justify-between py-4">
          <Link href="/">
            <Logo className="h-10 w-auto" />
          </Link>
          <Link href="/dashboard" className="btn btn-sm">
            Dashboard
          </Link>
        </div>
      </header>
      <section className="hero-b topo">
        <div className="container-x pt-14 pb-2">
          <div className="hero-tag">System status</div>
          <h1 className="mt-3 font-display text-[clamp(2rem,4.5vw,3rem)] font-bold leading-[1.03] tracking-[-0.035em]">Tattah Cloud status</h1>
          <p className="lead mt-4 max-w-xl">Live health of the dashboard, deploy engine, databases and payments.</p>
        </div>
      </section>
      <main className="container-x -mt-10 max-w-3xl pb-16">
        <div className={`card flex items-center gap-3 ${allOk ? "border-l-4 border-l-[#0f9d6e]" : "border-l-4 border-l-[#d97706]"}`}>
          <span className={`h-2.5 w-2.5 shrink-0 ${allOk ? "bg-[#0f9d6e]" : "bg-[#d97706]"}`} />
          <div>
            <div className="font-display text-[16px] font-bold text-[#07080c]">{allOk ? "All systems operational" : "Some systems are degraded"}</div>
            {status?.checkedAt && <div className="text-[12.5px] text-[#5d657a]">Checked {new Date(status.checkedAt).toLocaleString()}</div>}
          </div>
        </div>
        <div className="card mt-5 p-0">
          {components.map((c) => (
            <div key={c.name} className="flex items-center justify-between gap-4 border-b border-[#dfe2ea] px-5 py-4 last:border-0">
              <div className="flex items-center gap-3">
                <span className={`h-2 w-2 shrink-0 ${c.ok ? "bg-[#0f9d6e]" : "bg-[#dc2626]"}`} />
                <span className="text-[14.5px] font-semibold text-[#0c1530]">{c.name}</span>
              </div>
              <span className={`text-right text-[13px] ${c.ok ? "text-[#0b6b4f]" : "text-[#b91c1c]"}`}>{c.detail}</span>
            </div>
          ))}
        </div>
        <p className="mt-6 text-[12.5px] text-[#5d657a]">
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
