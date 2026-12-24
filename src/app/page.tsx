import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { PAID_PLANS, PLANS } from "@/lib/plans";

export const dynamic = "force-dynamic";

const features = [
  {
    title: "Deploy from GitHub",
    body: "Point at a repo and branch. Nixpacks, Railpack, static sites or a Dockerfile — we build and deploy it.",
    tag: "git push",
    icon: <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />,
  },
  {
    title: "Env vars & build logs",
    body: "Add secrets in the dashboard, watch every build line, redeploy in one click when something changes.",
    tag: "visibility",
    icon: <path d="M4 6h16M4 12h10M4 18h13" />,
  },
  {
    title: "Custom domains + TLS",
    body: "Attach your own domain. We wire Traefik and Let's Encrypt so HTTPS just works.",
    tag: "https",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
      </>
    ),
  },
  {
    title: "One-click Postgres",
    body: "Spin up a managed database in the same network as your apps and copy the connection string.",
    tag: "data",
    icon: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" />
      </>
    ),
  },
  {
    title: "Backups & restore",
    body: "Daily backups for Pro and Team workspaces, with one-click backup-now and restore support.",
    tag: "safety",
    icon: <path d="M12 3l8 4v5c0 5-3.4 8-8 9-4.6-1-8-4-8-9V7l8-4zM9 12l2 2 4-4" />,
  },
  {
    title: "Teams & seats",
    body: "Invite teammates, share workspaces and keep billing in one place.",
    tag: "together",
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
  { small: "Git push", title: "GitHub → live in minutes", body: "Connect a repo, pick a branch, hit deploy. We do the rest." },
  { small: "Payments", title: "Paystack in cedis", body: "Card subscriptions or a MoMo monthly link — whichever you prefer." },
  { small: "Infrastructure", title: "Real apps, real infra", body: "Containers on Coolify with Traefik, Let's Encrypt TLS and Postgres." },
  { small: "Support", title: "Built in Ghana", body: "Talk to the team on 024 825 2770 — we reply within one business day." },
];

export default async function LandingPage() {
  const user = await getCurrentUser().catch(() => null);
  return (
    <div className="min-h-screen bg-white text-[#0c1530]">
      <header className="sticky top-0 z-40">
        <div className="topbar hidden md:block">
          <div className="container-x flex items-center justify-between py-2">
            <div className="flex items-center gap-7">
              <a href="tel:+233248252770" className="flex items-center gap-2 whitespace-nowrap hover:text-white">
                <span className="text-[#ff6922]">☎</span> 024 825 2770
              </a>
              <a href="mailto:info@tattahtech.com" className="flex items-center gap-2 hover:text-white">
                <span className="text-[#ff6922]">✉</span> info@tattahtech.com
              </a>
              <span>We reply within one business day</span>
            </div>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 bg-[#ff6922]" /> Built in Ghana
            </span>
          </div>
        </div>
        <div className="site-header">
          <div className="container-x flex items-center justify-between gap-3 py-2.5">
            <Link href="/" aria-label="Tattah Cloud home" className="shrink-0">
              <Logo className="h-11 w-auto sm:h-12" />
            </Link>
            <nav className="hidden items-center gap-7 lg:flex">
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
            <span className="hero-tag">Built in Ghana · Priced in cedis</span>
            <h1 className="mt-5 text-[40px] leading-[1.04] sm:text-[56px]">
              Ship your app from Ghana.
              <br />
              <span className="text-[#ff7a3d]">We handle the servers.</span>
            </h1>
            <p className="lead">
              Push your code to GitHub. Tattah Cloud builds it, deploys it and keeps it online with HTTPS — while you pay in cedis with card or MoMo. No DevOps
              degree required.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={user ? "/dashboard" : "/signup"} className="btn btn-primary btn-lg">
                {user ? "Open your dashboard" : "Start 7-day free trial"}
              </Link>
              <a href="#pricing" className="btn-outline">
                See pricing
              </a>
            </div>
            <p className="mt-4 text-[13px] text-white/55">7-day trial needs a GitHub account · No card for the trial · Cancel any time</p>
          </div>

          <div className="relative">
            <div className="border border-white/15 border-t-[4px] border-t-[#ff6922] bg-[#0b0c12] shadow-2xl shadow-black/50">
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
                <span className="h-2.5 w-2.5 bg-[#f87171]" />
                <span className="h-2.5 w-2.5 bg-[#fbbf24]" />
                <span className="h-2.5 w-2.5 bg-[#34d399]" />
                <span className="ml-2 font-mono text-[12px] text-white/50">tattah-cloud — deploy</span>
              </div>
              <div className="space-y-3 p-5 font-mono text-[12.5px] leading-relaxed text-[#cfe0ff]">
                <div>
                  <span className="text-[#ff8754]">$</span> git push origin main
                </div>
                <div className="text-white/50">→ GitHub webhook received · main@4e9c2a1</div>
                <div className="text-white/50">→ provisioning container (512 MB · 0.5 vCPU)</div>
                <div className="text-white/50">→ npm run build ✓ 42s</div>
                <div className="text-white/50">→ requesting Let&apos;s Encrypt certificate ✓</div>
                <div className="border border-[#34d399]/30 bg-[#34d399]/10 px-3 py-2.5 text-[#a7f3d0]">● Live at https://your-app.apps.tattahtech.com</div>
                <div className="pt-2 text-white/50">Next invoice: GHS 49 · Paystack · MoMo or card</div>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden border-l-4 border-[#ff6922] bg-white px-4 py-3 text-[#0c1530] shadow-xl sm:block">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#5d657a]">Uptime check</div>
              <div className="mt-1 flex items-center gap-2 font-display text-[14px] font-bold">
                <span className="h-2 w-2 bg-[#0f9d6e]" /> All systems operational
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
                <small>{s.small}</small>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section id="features" className="container-x py-24">
        <div className="max-w-2xl">
          <div className="eyebrow">Everything you need to launch</div>
          <h2 className="mt-3 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.025em] text-[#07080c] sm:text-[42px]">Less server admin. More shipping.</h2>
          <p className="mt-4 text-[15.5px] leading-relaxed text-[#5d657a]">
            Tattah Cloud bundles the essentials a Ghanaian developer needs to put a product online and keep it there.
          </p>
        </div>
        <div className="svc-grid mt-10">
          {features.map((f, i) => (
            <div key={f.title} className="svc-cell">
              <span className="num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
              <div className="svc-ico mt-6 mb-0 self-end" aria-hidden="true">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" strokeLinejoin="miter">
                  {f.icon}
                </svg>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="pricing" className="border-y border-[#dfe2ea] bg-[#f4f5f8] py-24">
        <div className="container-x">
          <div className="mx-auto max-w-2xl text-center">
            <div className="eyebrow">Simple pricing</div>
            <h2 className="mt-3 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.025em] text-[#07080c] sm:text-[42px]">Pay in cedis. Cancel anytime.</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#5d657a]">
              Every paid plan has a 7-day free trial (GitHub account required). Annual billing gives you 2 months free.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {PAID_PLANS.map((code) => {
              const p = PLANS[code];
              const featured = code === "pro";
              return (
                <div key={code} className={`plan-card ${featured ? "featured shadow-2xl shadow-black/30 lg:-mt-3 lg:mb-3" : ""}`}>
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
                  <ul className="mt-5 space-y-2.5">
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
              <div className="font-display text-[16px] font-bold">Not ready to pay? Try the 7-day trial.</div>
              <div className="mt-1 text-[13px] text-[#5d657a]">1 app · 512 MB RAM · GitHub account required · no card needed.</div>
            </div>
            <Link href={user ? "/dashboard/billing" : "/signup"} className="btn">
              Start free trial
            </Link>
          </div>

          <p className="mt-6 text-center text-[12.5px] text-[#5d657a]">
            Prices in Ghana cedis (GHS). Pay with card for automatic monthly renewal, or use a MoMo monthly link. Student pricing, referrals and annual plans are
            available in the dashboard.
          </p>
        </div>
      </section>

      <section className="cta-band">
        <div className="container-x grid items-center gap-6 py-16 lg:grid-cols-[1.4fr_auto]">
          <div>
            <span className="hero-tag">Ready when you are</span>
            <h2 className="mt-4 font-display text-[30px] font-bold leading-[1.1] tracking-tight sm:text-[38px]">Put your app online this afternoon.</h2>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/70">
              Create an account, connect GitHub and let Tattah Cloud handle the build, the server and the certificate. Questions? Call 024 825 2770 or email{" "}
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
              <span>Built in Ghana</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
