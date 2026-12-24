import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { PAID_PLANS, PLANS } from "@/lib/plans";

export const dynamic = "force-dynamic";

const features = [
  {
    title: "Deploy from GitHub",
    body: "Point at a repo and branch. Nixpacks, Railpack, static sites or a Dockerfile — we build and deploy it.",
    icon: <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />,
  },
  {
    title: "Environment variables & logs",
    body: "Add secrets in the dashboard, watch every build line, and redeploy in one click when something changes.",
    icon: <path d="M4 6h16M4 12h10M4 18h13" />,
  },
  {
    title: "Custom domains & HTTPS",
    body: "Attach your own domain. We configure Traefik and Let's Encrypt so HTTPS is issued automatically.",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
      </>
    ),
  },
  {
    title: "Managed PostgreSQL",
    body: "Spin up a database in the same network as your apps and copy the connection string straight into your env vars.",
    icon: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" />
      </>
    ),
  },
  {
    title: "Backups",
    body: "Daily automated backups for databases on paid plans, with backup-now and restore support.",
    icon: <path d="M12 3l8 4v5c0 5-3.4 8-8 9-4.6-1-8-4-8-9V7l8-4zM9 12l2 2 4-4" />,
  },
  {
    title: "Teams & seats",
    body: "Invite teammates, share workspaces, and keep apps, databases and billing in one place.",
    icon: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M16 15c2.8 0 5 1.5 5 4.5" />
      </>
    ),
  },
];

const strip = [
  { title: "Deploy from GitHub", body: "Connect a repo, pick a branch and deploy. Builds and deploys run automatically." },
  { title: "Pay in cedis", body: "Card subscriptions or a MoMo monthly link, billed through Paystack." },
  { title: "Managed infrastructure", body: "Containers, Traefik routing, Let's Encrypt HTTPS and PostgreSQL." },
  { title: "Support from Accra", body: "Call 024 825 2770 or email us. We reply within one business day." },
];

const previewApps = [
  { name: "storefront", repo: "tattah/storefront · main", status: "Running", badge: "badge-green", url: "storefront.apps.tattahtech.com" },
  { name: "api-server", repo: "tattah/api · main", status: "Deploying", badge: "badge-amber", url: "api.apps.tattahtech.com" },
  { name: "docs", repo: "tattah/docs · main", status: "Running", badge: "badge-green", url: "docs.apps.tattahtech.com" },
];

export default async function LandingPage() {
  const user = await getCurrentUser().catch(() => null);
  return (
    <div className="min-h-screen bg-white text-[#0c1530]">
      <header className="sticky top-0 z-40">
        <div className="topbar hidden md:block">
          <div className="container-x flex items-center justify-between py-2">
            <div className="flex items-center gap-6">
              <a href="tel:+233248252770" className="whitespace-nowrap hover:text-white">
                024 825 2770
              </a>
              <a href="mailto:info@tattahtech.com" className="hover:text-white">
                info@tattahtech.com
              </a>
            </div>
            <span>Accra, Ghana</span>
          </div>
        </div>
        <div className="site-header">
          <div className="container-x flex items-center justify-between gap-3 py-2.5">
            <Link href="/" aria-label="Tattah Cloud home" className="shrink-0">
              <Logo className="h-11 w-auto sm:h-12" />
            </Link>
            <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
              <a href="#features" className="nav-link">
                Features
              </a>
              <a href="#pricing" className="nav-link">
                Pricing
              </a>
              <Link href="/status" className="nav-link">
                Status
              </Link>
            </nav>
            <div className="flex items-center gap-3">
              {user ? (
                <Link href="/dashboard" className="btn-slant">
                  <span>Dashboard</span>
                  <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <>
                  <Link href="/login" className="hidden font-display text-[14px] font-bold text-[#0c1530] hover:text-[#ff6922] sm:inline">
                    Log in
                  </Link>
                  <Link href="/signup" className="btn-slant">
                    <span>Start free</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <section className="hero-b">
        <div className="container-x relative z-10 grid gap-12 pt-12 pb-4 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-16 lg:pb-8">
          <div>
            <h1 className="text-[40px] leading-[1.06] sm:text-[54px]">
              Deploy your apps from Ghana.
              <br />
              <span className="text-[#ff7a3d]">Pay in cedis.</span>
            </h1>
            <p className="lead">
              Tattah Cloud builds and hosts your web apps, databases and domains. Connect a GitHub repository, choose a plan, and manage everything from one
              dashboard.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={user ? "/dashboard" : "/signup"} className="btn btn-primary btn-lg">
                {user ? "Open your dashboard" : "Start 7-day free trial"}
              </Link>
              <a href="#pricing" className="btn-outline">
                See pricing
              </a>
            </div>
            <p className="mt-4 text-[13px] text-white/55">No card required for the trial · Cancel any time · Card or MoMo</p>
          </div>

          <div className="border border-[#dfe2ea] bg-white text-[#0c1530] shadow-2xl shadow-black/40">
            <div className="flex items-center justify-between border-b border-[#dfe2ea] bg-[#f8f9fb] px-4 py-3">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#07080c]">
                <span className="h-2 w-2 bg-[#ff6922]" />
                Workspace · tattah-demo
              </div>
              <span className="badge badge-orange">Pro plan</span>
            </div>
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <div className="font-display text-[15px] font-bold text-[#07080c]">Apps</div>
                <span className="text-[12px] text-[#5d657a]">3 apps · 1 database</span>
              </div>
              {previewApps.map((a) => (
                <div key={a.name} className="flex items-start justify-between gap-3 border border-[#dfe2ea] px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-semibold text-[#07080c]">{a.name}</div>
                    <div className="truncate text-[11.5px] text-[#5d657a]">{a.repo}</div>
                    <div className="mono mt-1 truncate text-[11px] text-[#3f4760]">{a.url}</div>
                  </div>
                  <span className={`badge ${a.badge}`}>{a.status}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 divide-x divide-[#dfe2ea] border-t border-[#dfe2ea] bg-[#f8f9fb] text-center">
              <div className="px-3 py-3">
                <div className="font-display text-[19px] font-bold text-[#07080c]">3</div>
                <div className="text-[11.5px] text-[#5d657a]">Apps</div>
              </div>
              <div className="px-3 py-3">
                <div className="font-display text-[19px] font-bold text-[#07080c]">1</div>
                <div className="text-[11.5px] text-[#5d657a]">Database</div>
              </div>
              <div className="px-3 py-3">
                <div className="font-display text-[19px] font-bold text-[#07080c]">₵149</div>
                <div className="text-[11.5px] text-[#5d657a]">per month</div>
              </div>
            </div>
          </div>
        </div>
        <span className="hero-bar" aria-hidden="true" />
      </section>

      <div className="strip-wrap">
        <div className="container-x">
          <div className="strip">
            {strip.map((s) => (
              <div key={s.title} className="strip-box">
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section id="features" className="container-x scroll-mt-24 py-24">
        <div className="max-w-2xl">
          <h2 className="font-display text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-[#07080c] sm:text-[40px]">Everything you need to run an app</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-[#5d657a]">
            Hosting, databases, domains and billing in one dashboard, built for developers in Ghana.
          </p>
        </div>
        <div className="svc-grid mt-10">
          {features.map((f) => (
            <div key={f.title} className="svc-cell">
              <div className="svc-ico" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" strokeLinejoin="miter">
                  {f.icon}
                </svg>
              </div>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="scroll-mt-24 border-y border-[#dfe2ea] bg-[#f4f5f8] py-24">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-[#07080c] sm:text-[40px]">Plans and pricing</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#5d657a]">
              Every paid plan starts with a 7-day free trial. Annual billing gives you 2 months free.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {PAID_PLANS.map((code) => {
              const p = PLANS[code];
              const featured = code === "pro";
              return (
                <div key={code} className={`plan-card ${featured ? "featured shadow-xl shadow-black/20" : ""}`}>
                  {featured && (
                    <span className="absolute right-0 top-0 bg-[#ff6922] px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-white">Most popular</span>
                  )}
                  <div className={`font-display text-[15px] font-bold uppercase tracking-[0.08em] ${featured ? "text-[#ff8a52]" : "text-[#ff6922]"}`}>{p.name}</div>
                  <div className="mt-3 flex items-end gap-1.5">
                    <span className="font-display text-[42px] font-bold leading-none tracking-tight">₵{p.priceGhs}</span>
                    <span className={`pb-1 text-[13px] ${featured ? "text-white/60" : "text-[#5d657a]"}`}>/ month</span>
                  </div>
                  <div className={`mt-1.5 text-[12.5px] ${featured ? "text-white/60" : "text-[#5d657a]"}`}>or ₵{p.annualGhs}/year — 2 months free</div>
                  <p className={`mt-4 text-[13.5px] leading-relaxed ${featured ? "text-white/75" : "text-[#5d657a]"}`}>{p.tagline}</p>
                  <ul className="mt-5 flex-1 space-y-2.5">
                    {p.features.map((f) => (
                      <li key={f} className={`flex items-start gap-2.5 text-[13.5px] ${featured ? "text-white/85" : "text-[#0c1530]"}`}>
                        <span className="mt-[6px] h-1.5 w-1.5 shrink-0 bg-[#ff6922]" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link href={user ? "/dashboard/billing" : "/signup"} className="btn btn-primary mt-7 w-full">
                    {user ? `Choose ${p.name}` : `Start with ${p.name}`}
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border border-[#dfe2ea] border-l-4 border-l-[#ff6922] bg-white px-6 py-5 sm:flex-row">
            <div>
              <div className="font-display text-[16px] font-bold">Try it free for 7 days</div>
              <div className="mt-1 text-[13px] text-[#5d657a]">1 app · 512 MB RAM · GitHub account required · no card needed.</div>
            </div>
            <Link href={user ? "/dashboard/billing" : "/signup"} className="btn">
              Start free trial
            </Link>
          </div>

          <p className="mt-6 text-center text-[12.5px] text-[#5d657a]">
            Prices in Ghana cedis (GHS). Pay with card for automatic renewal, or use a MoMo monthly link. Student pricing, referrals and annual plans are available in
            the dashboard.
          </p>
        </div>
      </section>

      <section className="cta-band">
        <div className="container-x grid items-center gap-6 py-16 lg:grid-cols-[1.4fr_auto]">
          <div>
            <h2 className="font-display text-[30px] font-bold leading-[1.12] tracking-tight sm:text-[36px]">Start deploying on Tattah Cloud</h2>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/70">
              Create an account, connect GitHub and Tattah Cloud handles the build, the server and the HTTPS certificate. Questions? Call 024 825 2770 or email{" "}
              <a href="mailto:info@tattahtech.com" className="font-bold text-white underline decoration-[#ff6922] decoration-2 underline-offset-4">
                info@tattahtech.com
              </a>
              .
            </p>
          </div>
          <Link href={user ? "/dashboard" : "/signup"} className="btn-slant justify-self-start">
            <span>{user ? "Open dashboard" : "Start free trial"}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <footer>
        <div className="f-strip">
          <div className="container-x flex flex-col items-start justify-between gap-5 py-6 md:flex-row md:items-center">
            <Link href="/" aria-label="Tattah Cloud home">
              <Logo variant="on-dark" className="h-12 w-auto" />
            </Link>
            <p className="text-sm text-white/80">
              Have a project in mind?{" "}
              <a href="mailto:info@tattahtech.com" className="font-bold text-white underline decoration-[#ff6922] decoration-2 underline-offset-4">
                info@tattahtech.com
              </a>
            </p>
            <Link href={user ? "/dashboard" : "/signup"} className="btn-slant">
              <span>{user ? "Dashboard" : "Start free"}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <div className="f-main">
          <div className="container-x grid gap-12 py-14 md:grid-cols-3">
            <div>
              <h3>About Tattah Cloud</h3>
              <p className="max-w-sm text-sm leading-7">
                Tattah Cloud is a Ghanaian app platform by Tattah Technologies — deploy from GitHub, run managed Postgres, attach custom domains and pay in cedis.
              </p>
              <p className="mt-5 text-sm">Accra, Ghana</p>
              <a href="mailto:info@tattahtech.com" className="mt-2 block text-sm hover:text-white">
                info@tattahtech.com
              </a>
              <a href="tel:+233248252770" className="mt-1 block text-sm hover:text-white">
                024 825 2770
              </a>
            </div>
            <div>
              <h3>Platform</h3>
              <nav aria-label="Platform" className="grid grid-cols-2 text-sm">
                <a href="#features" className="f-link">
                  Features
                </a>
                <a href="#pricing" className="f-link">
                  Pricing
                </a>
                <Link href="/status" className="f-link">
                  System status
                </Link>
                <Link href="/login" className="f-link">
                  Log in
                </Link>
                <Link href="/signup" className="f-link">
                  Start free
                </Link>
                <Link href="/dashboard" className="f-link">
                  Dashboard
                </Link>
              </nav>
            </div>
            <div>
              <h3>Get in touch</h3>
              <p className="text-sm leading-7">
                Need help choosing a plan, moving an app or a student discount? Reach the team directly — we reply within one business day.
              </p>
              <a href="mailto:info@tattahtech.com" className="f-link mt-3 text-sm">
                Email support
              </a>
              <a href="tel:+233248252770" className="f-link text-sm">
                Call 024 825 2770
              </a>
            </div>
          </div>
          <div className="f-bottom">
            <div className="container-x flex flex-col gap-2 py-5 text-xs text-white/45 md:flex-row md:justify-between">
              <span>© {new Date().getFullYear()} Tattah Cloud — a Tattah Technologies product. All rights reserved.</span>
              <span>Accra, Ghana</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
