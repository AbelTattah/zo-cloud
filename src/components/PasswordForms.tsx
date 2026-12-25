"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(data.error || "Could not send the reset email. Try again.");
        setPending(false);
        return;
      }
      setSent(true);
      setPending(false);
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <div className="ok-box text-[13px]" role="status">
          If an account exists for that email, we&apos;ve sent a password reset link. Check your inbox and spam folder — the link expires in 1 hour.
        </div>
        <p className="text-[13px] text-[#5d657a]">Didn&apos;t get it? Wait a minute, then check the address spelling and try again.</p>
        <Link href="/login" className="btn w-full">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && <div className="error-box" role="alert">{err}</div>}
      <div>
        <label className="label" htmlFor="forgot-email">Email</label>
        <input id="forgot-email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@example.com" />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full btn-lg">
        {pending ? (<><Spinner /> Sending link…</>) : "Send reset link"}
      </button>
      <p className="text-center text-[12.5px] text-[#5d657a]">
        Remembered it?{" "}
        <Link href="/login" className="link">
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!token) {
    return (
      <div className="space-y-4">
        <div className="warn-box text-[13px]">This reset link is missing its token. Open the link from your email again, or request a new one.</div>
        <Link href="/forgot-password" className="btn btn-primary w-full">
          Request a new reset link
        </Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    setErr(null);
    if (password.length < 8) {
      setErr("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      setErr("Passwords don't match");
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!res.ok) {
        setErr(data.error || "Could not reset your password. Request a new link.");
        setPending(false);
        return;
      }
      router.replace(data.redirect || "/login?reset=1");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && <div className="error-box" role="alert">{err}</div>}
      <div>
        <label className="label" htmlFor="reset-password">New password</label>
        <input id="reset-password" name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="input" placeholder="At least 8 characters" />
      </div>
      <div>
        <label className="label" htmlFor="reset-confirm">Confirm new password</label>
        <input id="reset-confirm" name="confirm" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="input" placeholder="Type it again" />
      </div>
      <p className="text-[12.5px] text-[#5d657a]">Setting a new password signs you out of all devices.</p>
      <button type="submit" disabled={pending} className="btn btn-primary w-full btn-lg">
        {pending ? (<><Spinner /> Saving password…</>) : "Set new password"}
      </button>
      <p className="text-center text-[12.5px] text-[#5d657a]">
        Link expired?{" "}
        <Link href="/forgot-password" className="link">
          Request a new one
        </Link>
      </p>
    </form>
  );
}
