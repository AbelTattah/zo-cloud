import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { PAID_PLANS, PLANS } from "@/lib/plans";

export const dynamic = "force-dynamic";

const features = [
  { title: "Deploy from GitHub", body: "Point at a repo and branch. Nixpacks, Railpack, static sites or a Dockerfile — we build and deploy it.", tag: "git push" },
  { title: "Env vars & build logs", body: "Add secrets in the dashboard, watch every build line, redeploy in one click when something changes.", tag: "visibility" },
  { title: "Custom domains + TLS", body: "Attach your own domain. We wire Traefik and Let's Encrypt so HTTPS just works.", tag: "https" },
  { title: "One-click Postgres", body: "Spin up a managed database in the same network as your apps and copy the connection string.", tag: "data" },
  { title: "Backups & restore", body: "Daily backups for Pro and Team workspaces, with one-click backup-now and restore support.", tag: "safety" },
  { title: "Teams & seats", body: "Invite teammates, share workspaces and keep billing in one place.", tag: "together" },
];

export default async function LandingPage() {
  const user = await getCurrentUser().catch(() => null);
  return (
    <div className="min-h-screen bg-[#061025] text-[#f4f7ff]">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 dots opacity-40" />
        <div className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-[#ff6922]/20 blur-[130px]" />
        <div className="pointer-events-none absolute top-[30%] left-[-15%] h-[420px] w-[420px] rounded-full bg-[#3b82f6]/10 blur-[120px]" />

        <header className="relative z-10">
          <div className="container-x flex items-center justify-between py-5">
            <Link href="/">
              <Logo />
            </Link>
            <nav className="flex items-center gap-1 sm:gap-3">
              <a href="#pricing" className="btn btn-ghost btn-sm sm:text-[13.5px]">
                Pricing
              </a>
              <Link href="/status" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                Status
              </Link>
              {user ? (
                <Link href="/dashboard" className="btn btn-primary btn-sm">
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link href="/login" className="btn btn-ghost btn-sm">
                    Log in
                  </Link>
                  <Link href="/signup" className="btn btn-primary btn-sm">
                    Start free
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>

        <section className="relative z-10">
          <div className="container-x grid gap-12 pb-20 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-20">
            <div>
              <span className="badge badge-orange">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff6922]" /> Built in Ghana. Priced in cedis.
              </span>
              <h1 className="mt-5 text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-[56px]">
                Ship your app from Ghana.
                <br />
                <span className="text-[#ff8754]">We handle the servers.</span>
              </h1>
              <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-[#a9b6d0]">
                Push your code to GitHub. Zo Cloud builds it, deploys it and keeps it online with HTTPS — while you pay in cedis with card or MoMo. No DevOps degree required.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href={user ? "/dashboard" : "/signup"} className="btn btn-primary btn-lg">
                  {user ? "Open your dashboard" : "Start 7-day free trial"}
                </Link>
                <a href="#pricing" className="btn btn-lg">
                  See pricing
                </a>
              </div>
              <p className="mt-4 text-[13px] text-[#8394b3]">7-day trial needs a GitHub account · No card for the trial · Cancel any time</p>
            </div>

            <div className="relative">
              <div className="card overflow-hidden border-white/10 bg-[#0a142c]/90 p-0 shadow-2xl shadow-black/40">
                <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" />
                  <span className="ml-2 text-[12px] text-[#8394b3]">zo-cloud — deploy</span>
                </div>
                <div className="space-y-3 p-5 font-mono text-[12.5px] leading-relaxed text-[#cfe0ff]">
                  <div>
                    <span className="text-[#ff8754]">$</span> git push origin main
                  </div>
                  <div className="text-[#8394b3]">→ GitHub webhook received · main@4e9c2a1</div>
                  <div className="text-[#8394b3]">→ provisioning container (512 MB · 0.5 vCPU)</div>
                  <div className="text-[#8394b3]">→ npm run build ✓ 42s</div>
                  <div className="text-[#8394b3]">→ requesting Let&apos;s Encrypt certificate ✓</div>
                  <div className="rounded-lg border border-[#34d399]/30 bg-[#34d399]/10 px-3 py-2.5 text-[#a7f3d0]">
                    ● Live at https://your-app.apps.tattahtech.com
                  </div>
                  <div className="pt-2 text-[#8394b3]">
                    Next invoice: GHS 49 · Paystack · MoMo or card
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-5 -left-5 hidden rounded-2xl border border-white/10 bg-[#0f1a33] px-4 py-3 shadow-xl sm:block">
                <div className="text-[11px] uppercase tracking-wider text-[#8394b3]">Uptime check</div>
                <div className="mt-1 flex items-center gap-2 text-[14px] font-semibold">
                  <span className="h-2 w-2 rounded-full bg-[#34d399]" /> All systems operational
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="border-y border-white/10 bg-[#071127]">
        <div className="container-x grid gap-8 py-10 sm:grid-cols-3">
          {[
            ["GitHub → live in minutes", "Connect a repo, pick a branch, hit deploy. We do the rest."],
            ["Paystack in cedis", "Card subscriptions or a MoMo monthly link — whichever you prefer."],
            ["Real apps, real infra", "Containers on Coolify with Traefik, Let's Encrypt TLS and Postgres."],
          ].map(([title, body]) => (
            <div key={title}>
              <div className="text-[15px] font-semibold">{title}</div>
              <div className="mt-1.5 text-[13.5px] leading-relaxed text-[#94a3bd]">{body}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-x py-20">
        <div className="max-w-2xl">
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#ff8754]">Everything you need to launch</div>
          <h2 className="mt-3 text-[30px] font-bold tracking-tight sm:text-[36px]">Less server admin. More shipping.</h2>
          <p className="mt-3 text-[15.5px] leading-relaxed text-[#a9b6d0]">
            Zo Cloud bundles the essentials a Ghanaian developer needs to put a product online and keep it there.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card">
              <span className="badge badge-orange">{f.tag}</span>
              <h3 className="mt-4 text-[16.5px] font-semibold">{f.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#94a3bd]">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="border-t border-white/10 bg-[#071127] py-20">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#ff8754]">Simple pricing</div>
            <h2 className="mt-3 text-[30px] font-bold tracking-tight sm:text-[36px]">Pay in cedis. Cancel anytime.</h2>
            <p className="mt-3 text-[15px] text-[#a9b6d0]">
              Every paid plan has a 7-day free trial (GitHub account required). Annual billing gives you 2 months free.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {PAID_PLANS.map((code) => {
              const p = PLANS[code];
              const highlight = code === "pro";
              return (
                <div key={code} className={`card relative ${highlight ? "border-[#ff6922]/60 bg-[#ff6922]/[0.06]" : ""}`}>
                  {highlight && (
                    <span className="absolute -top-3 right-5 rounded-full bg-[#ff6922] px-3 py-1 text-[11px] font-bold text-[#180a03]">
                      MOST POPULAR
                    </span>
                  )}
                  <div className="text-[15px] font-semibold text-[#ffb38a]">{p.name}</div>
                  <div className="mt-3 flex items-end gap-1.5">
                    <span className="text-[40px] font-extrabold leading-none tracking-tight">₵{p.priceGhs}</span>
                    <span className="pb-1 text-[13px] text-[#8394b3]">/ month</span>
                  </div>
                  <div className="mt-1 text-[12.5px] text-[#8394b3]">or ₵{p.annualGhs}/year — 2 months free</div>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-[#a9b6d0]">{p.tagline}</p>
                  <ul className="mt-5 space-y-2.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[13.5px] text-[#d6e0f5]">
                        <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff6922]" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href={user ? "/dashboard/billing" : "/signup"} className={`btn mt-6 w-full ${highlight ? "btn-primary" : ""}`}>
                    {user ? `Choose ${p.name}` : `Start with ${p.name}`}
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0a142c] px-6 py-5 sm:flex-row">
            <div>
              <div className="text-[15px] font-semibold">Not ready to pay? Try the 7-day trial.</div>
              <div className="mt-1 text-[13px] text-[#94a3bd]">1 app · 512 MB RAM · GitHub account required · no card needed.</div>
            </div>
            <Link href={user ? "/dashboard/billing" : "/signup"} className="btn">
              Start free trial
            </Link>
          </div>

          <p className="mt-6 text-center text-[12.5px] text-[#7f90ae]">
            Prices in Ghana cedis (GHS). Pay with card for automatic monthly renewal, or use a MoMo monthly link. Student pricing, referrals and annual plans are available in the dashboard.
          </p>
        </div>
      </section>

      <footer className="border-t border-white/10 py-10">
        <div className="container-x flex flex-col items-center justify-between gap-5 sm:flex-row">
          <div>
            <Logo size={24} />
            <p className="mt-2 text-[12.5px] text-[#8394b3]">A Tattah Tech product · Accra, Ghana</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-[#a9b6d0]">
            <Link href="/status" className="link">
              System status
            </Link>
            <a href="mailto:info@tattahtech.com" className="link">
              info@tattahtech.com
            </a>
            <a href="tel:+233248252770" className="link">
              024 825 2770
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
