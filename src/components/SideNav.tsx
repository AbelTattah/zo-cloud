"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Logo } from "@/components/Logo";

type NavItem = { href: string; label: string; match: (p: string) => boolean };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Apps", match: (p) => p === "/dashboard" || p.startsWith("/dashboard/apps") },
  { href: "/dashboard/databases", label: "Databases", match: (p) => p.startsWith("/dashboard/databases") },
  { href: "/dashboard/team", label: "Team", match: (p) => p.startsWith("/dashboard/team") },
  { href: "/dashboard/billing", label: "Billing & plan", match: (p) => p.startsWith("/dashboard/billing") },
  { href: "/dashboard/support", label: "Support", match: (p) => p.startsWith("/dashboard/support") },
  { href: "/dashboard/activity", label: "Activity", match: (p) => p.startsWith("/dashboard/activity") },
  { href: "/dashboard/settings", label: "Settings", match: (p) => p.startsWith("/dashboard/settings") },
];

export function SideNav({
  user,
  workspaces,
  activeId,
  isAdmin,
}: {
  user: { name: string | null; email: string };
  workspaces: { id: string; name: string }[];
  activeId: string;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function switchWorkspace(id: string) {
    if (id === activeId) return;
    setSwitching(true);
    await fetch("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId: id }),
    });
    router.push("/dashboard");
    router.refresh();
    setSwitching(false);
  }

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Redirect anyway — the session cookie is cleared server-side on success, and retrying from /login is safe.
    }
    window.location.replace("/");
  }

  const links = (
    <>
      {NAV.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-2.5 px-3 py-2 text-[14px] transition-colors ${
              active
                ? "bg-[#fff1e8] font-semibold text-[#c2410c] shadow-[inset_3px_0_0_#ff6922]"
                : "font-medium text-[#3f4760] hover:bg-[#f4f5f8] hover:text-[#07080c]"
            }`}
          >
            <span className={`h-1.5 w-1.5 ${active ? "bg-[#ff6922]" : "bg-[#c9cedb]"}`} />
            {item.label}
          </Link>
        );
      })}
    </>
  );

  const switcher =
    workspaces.length > 1 ? (
      <select
        aria-label="Switch workspace"
        className="select py-2 text-[13px]"
        value={activeId}
        disabled={switching}
        onChange={(e) => switchWorkspace(e.target.value)}
      >
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
    ) : (
      <div className="truncate border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2 text-[13px] font-medium text-[#0c1530]">{workspaces[0]?.name}</div>
    );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-t-[3px] border-r-[#dfe2ea] border-t-[#ff6922] bg-white px-4 py-5 lg:flex">
        <Link href="/" aria-label="Tattah Cloud home" className="px-2">
          <Logo className="h-9 w-auto" />
        </Link>
        <div className="mt-6">
          <div className="mb-1.5 px-0.5 text-[11px] font-semibold text-[#5d657a]">Workspace</div>
          {switcher}
        </div>
        <nav className="mt-5 flex-1 space-y-1" aria-label="Dashboard">
          {links}
        </nav>
        <div className="space-y-2 border-t border-[#dfe2ea] pt-4">
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-2 px-3 py-2 text-[13.5px] font-semibold text-[#c2410c] hover:bg-[#fff1e8]">
              Admin panel
            </Link>
          )}
          <Link href="/docs" className="flex items-center gap-2 px-3 py-2 text-[13.5px] text-[#3f4760] hover:bg-[#f4f5f8] hover:text-[#07080c]">
            Documentation
          </Link>
          <Link href="/status" className="flex items-center gap-2 px-3 py-2 text-[13.5px] text-[#3f4760] hover:bg-[#f4f5f8] hover:text-[#07080c]">
            System status
          </Link>
          <div className="px-3 pt-1">
            <div className="truncate text-[13px] font-semibold text-[#0c1530]">{user.name || user.email}</div>
            <div className="truncate text-[12px] text-[#5d657a]">{user.email}</div>
          </div>
          <button type="button" onClick={() => setConfirmLogout(true)} className="btn btn-sm w-full">
            Log out
          </button>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-t-[3px] border-b-[#dfe2ea] border-t-[#ff6922] bg-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/dashboard" aria-label="Tattah Cloud dashboard">
            <Logo className="h-8 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            {workspaces.length > 1 && (
              <select
                aria-label="Switch workspace"
                className="select max-w-[150px] py-1.5 text-[12.5px]"
                value={activeId}
                disabled={switching}
                onChange={(e) => switchWorkspace(e.target.value)}
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" onClick={() => setConfirmLogout(true)} className="btn btn-sm">
              Log out
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 px-3 py-1.5 text-[13px] ${active ? "bg-[#fff1e8] font-semibold text-[#c2410c]" : "text-[#3f4760]"}`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link href="/docs" className="shrink-0 px-3 py-1.5 text-[13px] text-[#3f4760]">
            Docs
          </Link>
          <Link href="/status" className="shrink-0 px-3 py-1.5 text-[13px] text-[#3f4760]">
            Status
          </Link>
          {isAdmin && (
            <Link href="/admin" className="shrink-0 px-3 py-1.5 text-[13px] font-semibold text-[#c2410c]">
              Admin
            </Link>
          )}
        </nav>
      </div>

      <ConfirmModal
        open={confirmLogout}
        title="Log out of Tattah Cloud?"
        description="You will need to sign in again to manage your apps, databases and billing."
        confirmLabel="Log out"
        pendingLabel="Logging out…"
        pending={loggingOut}
        onCancel={() => setConfirmLogout(false)}
        onConfirm={logout}
      />
    </>
  );
}
