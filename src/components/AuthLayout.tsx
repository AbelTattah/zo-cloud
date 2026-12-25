import Link from "next/link";
import { Logo } from "@/components/Logo";

export function AuthLayout({
  heading,
  sub,
  asideTitle,
  asideHighlight,
  asideText,
  children,
}: {
  heading: string;
  sub: string;
  asideTitle: string;
  asideHighlight: string;
  asideText: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="auth-side hidden flex-col justify-between p-10 lg:flex xl:p-14">
        <Link href="/" aria-label="Tattah Cloud home" className="self-start">
          <Logo variant="on-dark" className="h-12 w-auto" />
        </Link>
        <div>
          <h2 className="font-display text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-white">
            {asideTitle}
            <br />
            <span className="text-[#ff7a3d]">{asideHighlight}</span>
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/70">{asideText}</p>
        </div>
        <div className="flex gap-6 text-[12.5px] text-white/45">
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
          <h1 className="font-display text-[32px] font-bold leading-tight tracking-[-0.025em] text-[#07080c]">{heading}</h1>
          <p className="mt-2 text-[14px] text-[#5d657a]">{sub}</p>
          <div className="card mt-7 p-6 sm:p-7">{children}</div>
          <p className="mt-5 text-center text-[12.5px] text-[#5d657a]">
            <Link href="/login" className="link">
              ← Back to login
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
