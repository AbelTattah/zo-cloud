"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import { Spinner } from "@/components/Spinner";

function GithubButton({ configured, label }: { configured: boolean; label: string }) {
  if (!configured) {
    return (
      <div className="warn-box text-[12.5px]">
        GitHub login isn&apos;t configured yet. An admin can add GitHub OAuth credentials in the admin panel, or use email &amp; password below.
      </div>
    );
  }
  return (
    <a href="/api/auth/github" className="btn w-full">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.36-3.88-1.36-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.09 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
      </svg>
      {label}
    </a>
  );
}

function PasskeyIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" aria-hidden="true">
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8-8m-4 4 2 2m-5 2 1.5 1.5" />
    </svg>
  );
}

export function LoginForm({
  githubConfigured,
  passkeyEnabled,
  error,
  notice,
  next,
}: {
  githubConfigured: boolean;
  passkeyEnabled?: boolean;
  error?: string | null;
  notice?: string | null;
  next?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [pkPending, setPkPending] = useState(false);
  const [err, setErr] = useState<string | null>(error ?? null);
  const [email, setEmail] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!res.ok) {
        setErr(data.error || "Could not sign in");
        setPending(false);
        return;
      }
      router.replace(next || data.redirect || "/dashboard");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  async function loginWithPasskey() {
    setPkPending(true);
    setErr(null);
    try {
      const optRes = await fetch("/api/auth/passkey/login/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() || undefined }),
      });
      const optData = (await optRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        options?: Parameters<typeof startAuthentication>[0]["optionsJSON"];
      };
      if (!optRes.ok || !optData.options) {
        setErr(optData.error || "Could not start passkey sign-in. Try again.");
        setPkPending(false);
        return;
      }
      let assertion: Awaited<ReturnType<typeof startAuthentication>>;
      try {
        assertion = await startAuthentication({ optionsJSON: optData.options });
      } catch (e) {
        const name = e instanceof Error ? e.name : "";
        if (name === "NotAllowedError" || name === "AbortError") setErr("Passkey sign-in was cancelled or timed out.");
        else if (name === "NotSupportedError") setErr("This browser doesn't support passkeys. Use your email and password instead.");
        else setErr("Passkey sign-in didn't work. Try your password instead.");
        setPkPending(false);
        return;
      }
      const verRes = await fetch("/api/auth/passkey/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: assertion }),
      });
      const verData = (await verRes.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!verRes.ok) {
        setErr(verData.error || "Passkey sign-in failed. Try your password instead.");
        setPkPending(false);
        return;
      }
      router.replace(next || verData.redirect || "/dashboard");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPkPending(false);
    }
  }

  const errorText: Record<string, string> = {
    github_not_configured: "GitHub login isn't configured yet. Use email and password.",
    github_cancelled: "GitHub sign-in was cancelled.",
    github_state_mismatch: "GitHub sign-in expired. Try again.",
    github_failed: "GitHub sign-in failed. Try again.",
  };

  return (
    <div className="space-y-4">
      {notice && <div className="ok-box text-[13px]" role="status">{notice}</div>}
      {err && <div className="error-box" role="alert">{errorText[err] || err}</div>}
      <GithubButton configured={githubConfigured} label="Continue with GitHub" />
      <div className="flex items-center gap-3 py-1">
        <div className="h-px flex-1 bg-[#dfe2ea]" />
        <span className="text-[11.5px] uppercase tracking-wider text-[#5d657a]">or with email</span>
        <div className="h-px flex-1 bg-[#dfe2ea]" />
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="label" htmlFor="login-password">Password</label>
            <Link href="/forgot-password" className="link text-[12.5px]">
              Forgot password?
            </Link>
          </div>
          <input id="login-password" name="password" type="password" required maxLength={200} autoComplete="current-password" className="input" placeholder="Your password" />
        </div>
        <button type="submit" disabled={pending || pkPending} className="btn btn-primary w-full btn-lg">
          {pending ? (<><Spinner /> Signing in…</>) : "Log in"}
        </button>
      </form>
      {passkeyEnabled && (
        <>
          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-[#dfe2ea]" />
            <span className="text-[11.5px] uppercase tracking-wider text-[#5d657a]">or</span>
            <div className="h-px flex-1 bg-[#dfe2ea]" />
          </div>
          <button type="button" onClick={loginWithPasskey} disabled={pending || pkPending} className="btn w-full">
            {pkPending ? (
              <>
                <Spinner /> Waiting for your passkey…
              </>
            ) : (
              <>
                <PasskeyIcon /> Sign in with a passkey
              </>
            )}
          </button>
          <p className="text-center text-[12px] text-[#5d657a]">
            Use Face ID, Touch ID, Windows Hello or a security key. Enter your email above first if this device has passkeys for more than one account.
          </p>
        </>
      )}
      <p className="text-center text-[13px] text-[#5d657a]">
        New to Tattah Cloud?{" "}
        <Link href="/signup" className="link">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignupForm({ githubConfigured, referral, invite, email }: { githubConfigured: boolean; referral?: string; invite?: string; email?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          password: fd.get("password"),
          referral: fd.get("referral") || undefined,
          invite: invite || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!res.ok) {
        setErr(data.error || "Could not create your account");
        setPending(false);
        return;
      }
      router.replace(data.redirect || "/dashboard");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  const ghHref = "/api/auth/github";

  return (
    <div className="space-y-4">
      {err && <div className="error-box" role="alert">{err}</div>}
      {githubConfigured ? (
        <a href={ghHref} className="btn w-full">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.36-3.88-1.36-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.09 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
          </svg>
          Sign up with GitHub
        </a>
      ) : (
        <div className="warn-box text-[12.5px]">GitHub login isn&apos;t configured yet. Sign up with email for now; you can connect GitHub later in settings.</div>
      )}
      <div className="flex items-center gap-3 py-1">
        <div className="h-px flex-1 bg-[#dfe2ea]" />
        <span className="text-[11.5px] uppercase tracking-wider text-[#5d657a]">or with email</span>
        <div className="h-px flex-1 bg-[#dfe2ea]" />
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="su-name">Name</label>
          <input id="su-name" name="name" type="text" autoComplete="name" className="input" placeholder="Ama Mensah" />
        </div>
        <div>
          <label className="label" htmlFor="su-email">Email</label>
          <input id="su-email" name="email" type="email" required defaultValue={email} autoComplete="email" className="input" placeholder="you@example.com" />
        </div>
        <div>
          <label className="label" htmlFor="su-password">Password</label>
          <input id="su-password" name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="input" placeholder="At least 8 characters" />
          <p className="mt-1.5 text-[12px] text-[#5d657a]">Use at least 8 characters. You can add a passkey after signing in.</p>
        </div>
        {referral ? <input type="hidden" name="referral" value={referral} /> : null}
        {referral ? <div className="ok-box text-[12.5px]">You were referred by a friend. After your first payment they get GHS 50 credit.</div> : null}
        {invite ? <div className="ok-box text-[12.5px]">You&apos;re accepting a team invite. Sign up with the invited email to join that workspace.</div> : null}
        <button type="submit" disabled={pending} className="btn btn-primary w-full btn-lg">
          {pending ? (<><Spinner /> Creating account…</>) : "Create account"}
        </button>
      </form>
      <p className="text-center text-[13px] text-[#5d657a]">
        Already have an account?{" "}
        <Link href="/login" className="link">
          Log in
        </Link>
      </p>
    </div>
  );
}
