"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/Logo";

type NavItem = { href: string; label: string; match: (p: string) => boolean };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Apps", match: (p) => p === "/dashboard" || p.startsWith("/dashboard/apps") },
  { href: "/dashboard/databases", label: "Databases", match: (p) => p.startsWith("/dashboard/databases") },
  { href: "/dashboard/team", label: "Team", match: (p) => p.startsWith("/dashboard/team") },
  { href: "/dashboard/billing", label: "Billing & plan", match: (p) => p.startsWith("/dashboard/billing") },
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
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  const links = (
    <>
      {NAV.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] transition-colors ${
              active ? "bg-[#ff6922]/15 font-semibold text-[#ffb38a]" : "text-[#a9b6d0] hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#ff6922]" : "bg-white/20"}`} />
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
      <div className="truncate rounded-[10px] border border-white/10 bg-white/[0.03] px-3 py-2 text-[13px] font-medium text-[#dbe6fb]">
        {workspaces[0]?.name}
      </div>
    );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-[#081227] px-4 py-5 lg:flex">
        <Link href="/" className="px-2">
          <Logo />
        </Link>
        <div className="mt-5">{switcher}</div>
        <nav className="mt-5 flex-1 space-y-1">{links}</nav>
        <div className="space-y-2 border-t border-white/10 pt-4">
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-2 rounded-xl px-3 py-2 text-[13.5px] text-[#ffb38a] hover:bg-white/5">
              Admin panel
            </Link>
          )}
          <Link href="/status" className="flex items-center gap-2 rounded-xl px-3 py-2 text-[13.5px] text-[#a9b6d0] hover:bg-white/5">
            System status
          </Link>
          <div className="px-3 pt-1">
            <div className="truncate text-[13px] font-medium text-[#dbe6fb]">{user.name || user.email}</div>
            <div className="truncate text-[12px] text-[#7f90ae]">{user.email}</div>
          </div>
          <button type="button" onClick={logout} className="btn btn-ghost btn-sm w-full">
            Log out
          </button>
        </div>
      </aside>

      <div className="sticky top-0 z-30 border-b border-white/10 bg-[#081227]/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/dashboard">
            <Logo size={22} />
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
            <button type="button" onClick={logout} className="btn btn-sm">
              Log out
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-[13px] ${active ? "bg-[#ff6922]/15 font-semibold text-[#ffb38a]" : "text-[#a9b6d0]"}`}
              >
                {item.label}
              </Link>
            );
          })}
          {isAdmin && (
            <Link href="/admin" className="shrink-0 rounded-lg px-3 py-1.5 text-[13px] text-[#ffb38a]">
              Admin
            </Link>
          )}
        </nav>
      </div>
    </>
  );
}
