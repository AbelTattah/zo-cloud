"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { ActionButton } from "@/components/ActionButton";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Spinner } from "@/components/Spinner";
import { methodLabel } from "@/lib/device";
import { fmtDateTime } from "@/lib/ui";

export interface PasskeyItem {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  backedUp: boolean;
  synced: boolean;
}

export function PasskeyManager({ passkeys, hasPassword }: { passkeys: PasskeyItem[]; hasPassword: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [confirmPk, setConfirmPk] = useState<PasskeyItem | null>(null);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && !("PublicKeyCredential" in window)) setSupported(false);
  }, []);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    setNotice(null);
    try {
      const optRes = await fetch("/api/auth/passkey/register/options", { method: "POST" });
      const optData = (await optRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        options?: Parameters<typeof startRegistration>[0]["optionsJSON"];
      };
      if (!optRes.ok || !optData.options) {
        setErr(optData.error || "Could not start passkey setup. Try again.");
        setPending(false);
        return;
      }
      let response: Awaited<ReturnType<typeof startRegistration>>;
      try {
        response = await startRegistration({ optionsJSON: optData.options });
      } catch (e) {
        const nm = e instanceof Error ? e.name : "";
        if (nm === "NotAllowedError" || nm === "AbortError") setErr("Passkey setup was cancelled or timed out.");
        else if (nm === "InvalidStateError") setErr("This device already has a passkey for Tattah Cloud.");
        else if (nm === "NotSupportedError") setErr("This browser or device doesn't support passkeys. Try a phone, laptop or security key with a modern browser.");
        else setErr("Passkey setup failed. Try again.");
        setPending(false);
        return;
      }
      const verRes = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "Passkey", response }),
      });
      const verData = (await verRes.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!verRes.ok) {
        setErr(verData.error || "Could not save this passkey. Try again.");
        setPending(false);
        return;
      }
      setName("");
      setNotice("Passkey added. Next time you can sign in with it instead of your password.");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  async function remove() {
    if (!confirmPk) return;
    const target = confirmPk;
    setRemoving(true);
    setErr(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/account/passkeys/${encodeURIComponent(target.id)}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(data.error || "Could not remove this passkey.");
        setRemoving(false);
        setConfirmPk(null);
        return;
      }
      setNotice(`${target.name} removed.`);
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setRemoving(false);
    setConfirmPk(null);
  }

  const isLastWithoutPassword = !hasPassword && passkeys.length <= 1;

  return (
    <div className="space-y-4">
      {err && (
        <div className="error-box" role="alert">
          {err}
        </div>
      )}
      {notice && (
        <div className="ok-box" role="status">
          {notice}
        </div>
      )}
      {passkeys.length ? (
        <ul className="space-y-2">
          {passkeys.map((pk) => (
            <li key={pk.id} className="flex flex-wrap items-center justify-between gap-3 border border-[#dfe2ea] bg-white px-3 py-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-[#07080c]">
                  {pk.name}
                  {pk.backedUp && <span className="badge badge-green">Synced</span>}
                  {!pk.backedUp && pk.synced && <span className="badge">This device</span>}
                </div>
                <div className="mt-0.5 text-[12px] text-[#5d657a]">
                  Added {fmtDateTime(pk.createdAt)}
                  {pk.lastUsedAt ? ` · last used ${fmtDateTime(pk.lastUsedAt)}` : " · not used yet"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmPk(pk)}
                disabled={isLastWithoutPassword}
                title={isLastWithoutPassword ? "Set a password first so you don't lose access to your account." : undefined}
                className="btn btn-ghost btn-sm shrink-0 text-[#b91c1c] disabled:opacity-40"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13.5px] text-[#5d657a]">
          No passkeys yet. Add one to sign in with Face ID, Touch ID, Windows Hello or a security key — no password to type or remember.
        </p>
      )}
      {isLastWithoutPassword && passkeys.length > 0 && (
        <p className="text-[12.5px] text-[#5d657a]">You have no password yet, so your last passkey can&apos;t be removed. Set a password below first.</p>
      )}
      {supported ? (
        <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="Passkey name (e.g. iPhone, Work laptop)"
            aria-label="Passkey name"
          />
          <button type="submit" disabled={pending} className="btn btn-primary shrink-0">
            {pending ? (
              <>
                <Spinner /> Waiting for device…
              </>
            ) : (
              "Add a passkey"
            )}
          </button>
        </form>
      ) : (
        <div className="warn-box text-[13px]">This browser doesn&apos;t support passkeys. Try a recent version of Chrome, Safari, Edge or Firefox on a phone or laptop.</div>
      )}

      <ConfirmModal
        open={Boolean(confirmPk)}
        title="Remove this passkey?"
        description={confirmPk ? `"${confirmPk.name}" will no longer be able to sign in to your account. You can add it again later.` : undefined}
        confirmLabel="Remove passkey"
        pendingLabel="Removing…"
        danger
        pending={removing}
        onCancel={() => !removing && setConfirmPk(null)}
        onConfirm={remove}
      />
    </div>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const currentPassword = String(fd.get("currentPassword") ?? "");
    const newPassword = String(fd.get("newPassword") ?? "");
    const confirm = String(fd.get("confirmPassword") ?? "");
    setErr(null);
    setMsg(null);
    if (newPassword.length < 8) {
      setErr("New password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirm) {
      setErr("New passwords don't match");
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPassword || undefined, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(data.error || "Could not update your password");
        setPending(false);
        return;
      }
      form.reset();
      setMsg(hasPassword ? "Password updated. All other devices have been signed out." : "Password set. You can now sign in with your email and password too.");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {err && (
        <div className="error-box" role="alert">
          {err}
        </div>
      )}
      {msg && (
        <div className="ok-box" role="status">
          {msg}
        </div>
      )}
      {!hasPassword && (
        <p className="text-[13px] text-[#5d657a]">You don&apos;t have a password yet (you signed in with GitHub). Set one to also sign in with your email.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {hasPassword && (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="pw-current">Current password</label>
            <input id="pw-current" name="currentPassword" type="password" required autoComplete="current-password" className="input" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="pw-new">{hasPassword ? "New password" : "Password"}</label>
          <input id="pw-new" name="newPassword" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="input" placeholder="At least 8 characters" />
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">Confirm password</label>
          <input id="pw-confirm" name="confirmPassword" type="password" required minLength={8} maxLength={200} autoComplete="new-password" className="input" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? (
          <>
            <Spinner /> Saving…
          </>
        ) : hasPassword ? (
          "Change password"
        ) : (
          "Set password"
        )}
      </button>
    </form>
  );
}

export interface SessionItem {
  id: string;
  device: string;
  ip: string;
  method: string;
  createdAt: string;
  lastSeenAt: string | null;
  current: boolean;
}

export function SessionManager({ sessions }: { sessions: SessionItem[] }) {
  const others = sessions.filter((s) => !s.current).length;
  if (!sessions.length) return <p className="text-[13.5px] text-[#5d657a]">No active sessions found.</p>;
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {sessions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 border border-[#dfe2ea] bg-white px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-[#07080c]">
                {s.device}
                {s.current && <span className="badge badge-green">This device</span>}
              </div>
              <div className="mt-0.5 text-[12px] text-[#5d657a]">
                {methodLabel(s.method)} · {s.ip} · signed in {fmtDateTime(s.createdAt)}
                {s.lastSeenAt ? ` · last active ${fmtDateTime(s.lastSeenAt)}` : ""}
              </div>
            </div>
            {!s.current && (
              <ActionButton
                href={`/api/account/sessions/${s.id}`}
                method="DELETE"
                label="Revoke"
                pendingLabel="Revoking…"
                className="btn btn-sm shrink-0"
                confirm={`Sign out this device (${s.device})? It will need to sign in again.`}
                confirmTitle="Revoke session"
                confirmLabel="Sign out device"
              />
            )}
          </li>
        ))}
      </ul>
      {others > 0 && (
        <ActionButton
          href="/api/account/sessions/revoke-others"
          label="Sign out all other devices"
          pendingLabel="Signing out…"
          className="btn btn-sm"
          confirm={`Sign out ${others} other ${others === 1 ? "device" : "devices"}? They will need to sign in again.`}
          confirmTitle="Sign out other devices"
          confirmLabel="Sign out others"
        />
      )}
    </div>
  );
}

export function LoginAlertsToggle({ enabled }: { enabled: boolean }) {
  const [value, setValue] = useState(enabled);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function toggle() {
    const next = !value;
    setPending(true);
    setErr(null);
    setSaved(false);
    try {
      const res = await fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginNotifications: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setErr(data.error || "Could not save this preference");
        setPending(false);
        return;
      }
      setValue(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-[#dfe2ea] bg-white px-3 py-2.5">
      <div className="min-w-0">
        <div className="text-[13.5px] font-semibold text-[#07080c]">Login notification emails</div>
        <div className="mt-0.5 text-[12px] text-[#5d657a]">
          Email me whenever there&apos;s a new sign-in to my account. Security alerts about password or passkey changes are always sent.
        </div>
        {err && (
          <div className="mt-1 text-[12px] text-[#b91c1c]" role="alert">
            {err}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        {saved && <span className="text-[12px] font-medium text-[#0b6b4f]">Saved</span>}
        <button
          type="button"
          role="switch"
          aria-checked={value}
          aria-label="Login notification emails"
          disabled={pending}
          onClick={toggle}
          className={`relative h-6 w-11 shrink-0 border transition-colors ${value ? "border-[#ff6922] bg-[#ff6922]" : "border-[#c9cedb] bg-[#e9ebf1]"} ${pending ? "opacity-60" : ""}`}
        >
          <span className={`absolute top-[3px] h-[18px] w-[18px] bg-white shadow-sm transition-all ${value ? "left-[22px]" : "left-[3px]"}`} />
        </button>
      </div>
    </div>
  );
}
