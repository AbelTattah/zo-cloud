"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Logo } from "@/components/Logo";

type NavItem = {
  href: string;
  label: string;
  icon?: string;
  match: (p: string) => boolean;
  badge?: string;
  disabled?: boolean;
  external?: boolean;
};

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Apps", icon: "apps", match: (p) => p === "/dashboard" || p.startsWith("/dashboard/apps") },
  { href: "/dashboard/databases", label: "Databases", icon: "databases", match: (p) => p.startsWith("/dashboard/databases") },
  { href: "/dashboard/team", label: "Team", icon: "team", match: (p) => p.startsWith("/dashboard/team") },
  { href: "/dashboard/billing", label: "Billing & plan", icon: "billing", match: (p) => p.startsWith("/dashboard/billing") },
  { href: "/dashboard/support", label: "Support", icon: "support", match: (p) => p.startsWith("/dashboard/support") },
  { href: "/dashboard/activity", label: "Activity", icon: "activity", match: (p) => p.startsWith("/dashboard/activity") },
  { href: "/dashboard/settings", label: "Settings", icon: "settings", match: (p) => p.startsWith("/dashboard/settings") },
];

function Glyph({ children }: { children: React.ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function NavGlyph({ name }: { name?: string }) {
  switch (name) {
    case "apps":
      return (
        <Glyph>
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
        </Glyph>
      );
    case "databases":
      return (
        <Glyph>
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v7c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 12v7c0 1.66 3.58 3 8 3s8-1.34 8-3v-7" />
        </Glyph>
      );
    case "team":
      return (
        <Glyph>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </Glyph>
      );
    case "billing":
      return (
        <Glyph>
          <rect x="2" y="5" width="20" height="14" />
          <path d="M2 10h20" />
        </Glyph>
      );
    case "support":
      return (
        <Glyph>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <path d="M8 9h8" />
          <path d="M8 13h5" />
        </Glyph>
      );
    case "activity":
      return (
        <Glyph>
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </Glyph>
      );
    case "settings":
      return (
        <Glyph>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </Glyph>
      );
    case "admin":
      return (
        <Glyph>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </Glyph>
      );
    case "docs":
      return (
        <Glyph>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </Glyph>
      );
    case "status":
      return (
        <Glyph>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.5l2.5 2.5 4.5-5" />
        </Glyph>
      );
    case "logout":
      return (
        <Glyph>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </Glyph>
      );
    default:
      return (
        <Glyph>
          <circle cx="12" cy="12" r="3" />
          <circle cx="12" cy="12" r="8.5" />
        </Glyph>
      );
  }
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === "left" ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
    </svg>
  );
}

function DesktopNavLink({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const cls = `group relative flex items-center whitespace-nowrap text-[14px] transition-colors ${
    collapsed ? "h-11 w-11 justify-center" : "gap-2.5 px-3 py-2"
  } ${
    active
      ? "bg-[#fff1e8] font-semibold text-[#c2410c] shadow-[inset_3px_0_0_#ff6922]"
      : "font-medium text-[#3f4760] hover:bg-[#f4f5f8] hover:text-[#07080c]"
  }${item.disabled ? " cursor-not-allowed opacity-50 hover:bg-transparent hover:text-[#3f4760]" : ""}`;
  const inner = (
    <>
      <span className={`shrink-0 ${active ? "text-[#ff6922]" : "text-[#7b8499] group-hover:text-[#07080c]"}`}>
        <NavGlyph name={item.icon} />
      </span>
      {!collapsed && <span className="truncate">{item.label}</span>}
      {!collapsed && item.badge && <span className="badge badge-orange ml-auto">{item.badge}</span>}
      {collapsed && item.badge && <span className="absolute right-1 top-1 h-2 w-2 bg-[#ff6922]" aria-hidden="true" />}
    </>
  );
  if (item.disabled) {
    return (
      <span aria-disabled="true" title={collapsed ? `${item.label} — coming soon` : undefined} className={cls}>
        {inner}
      </span>
    );
  }
  const title = collapsed ? item.label : undefined;
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noreferrer" title={title} aria-label={collapsed ? item.label : undefined} className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={item.href} title={title} aria-label={collapsed ? item.label : undefined} aria-current={active ? "page" : undefined} className={cls}>
      {inner}
    </Link>
  );
}

function SideLink({
  href,
  label,
  icon,
  collapsed,
  accent = false,
}: {
  href: string;
  label: string;
  icon: string;
  collapsed: boolean;
  accent?: boolean;
}) {
  const cls = `flex items-center whitespace-nowrap transition-colors ${
    collapsed ? "h-10 w-10 justify-center" : "gap-2.5 px-3 py-2 text-[13.5px]"
  } ${accent ? "font-semibold text-[#c2410c] hover:bg-[#fff1e8]" : "text-[#3f4760] hover:bg-[#f4f5f8] hover:text-[#07080c]"}`;
  return (
    <Link href={href} title={collapsed ? label : undefined} aria-label={collapsed ? label : undefined} className={cls}>
      <span className={accent ? "text-[#ff6922]" : "text-[#7b8499]"}>
        <NavGlyph name={icon} />
      </span>
      {!collapsed && <span>{label}</span>}
    </Link>
  );
}

function MobileNavLink({ item, active }: { item: NavItem; active: boolean }) {
  const cls = `flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[13px] ${
    active ? "bg-[#fff1e8] font-semibold text-[#c2410c]" : "text-[#3f4760]"
  }${item.disabled ? " opacity-50" : ""}`;
  const inner = (
    <>
      <NavGlyph name={item.icon} />
      {item.label}
      {item.badge && <span className="badge badge-orange">{item.badge}</span>}
    </>
  );
  if (item.disabled) {
    return (
      <span aria-disabled="true" className={cls}>
        {inner}
      </span>
    );
  }
  if (item.external) {
    return (
      <a href={item.href} target="_blank" rel="noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={cls}>
      {inner}
    </Link>
  );
}

export function SideNav({
  user,
  workspaces,
  activeId,
  isAdmin,
  collapsed,
  onToggle,
}: {
  user: { name: string | null; email: string };
  workspaces: { id: string; name: string }[];
  activeId: string;
  isAdmin: boolean;
  collapsed: boolean;
  onToggle: () => void;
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

  const activeWorkspace = workspaces.find((w) => w.id === activeId);
  const wsInitial = (activeWorkspace?.name || workspaces[0]?.name || "W").slice(0, 1).toUpperCase();
  const userInitial = (user.name || user.email).slice(0, 1).toUpperCase();
  const iconBtn =
    "flex h-9 w-9 shrink-0 items-center justify-center border border-[#dfe2ea] bg-white text-[#3f4760] transition-colors hover:border-[#07080c] hover:bg-[#f4f5f8] hover:text-[#07080c]";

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
      <aside
        id="dashboard-sidebar"
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden border-r border-t-[3px] border-r-[#dfe2ea] border-t-[#ff6922] bg-white transition-[width,padding] duration-200 ease-out lg:flex ${
          collapsed ? "w-[72px] px-2 py-4" : "w-64 px-4 py-5"
        }`}
      >
        {collapsed ? (
          <div className="flex flex-col items-center gap-3">
            <Link
              href="/"
              aria-label="Tattah Cloud home"
              title="Tattah Cloud home"
              className="flex h-9 w-9 items-center justify-center bg-[#07080c] font-display text-[15px] font-bold text-white"
            >
              T
            </Link>
            <button
              type="button"
              onClick={onToggle}
              aria-label="Expand sidebar"
              aria-expanded={false}
              aria-controls="dashboard-sidebar"
              title="Expand sidebar"
              className={iconBtn}
            >
              <Chevron dir="right" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Link href="/" aria-label="Tattah Cloud home" className="min-w-0 px-1">
              <Logo className="h-9 w-auto" />
            </Link>
            <button
              type="button"
              onClick={onToggle}
              aria-label="Collapse sidebar"
              aria-expanded
              aria-controls="dashboard-sidebar"
              title="Collapse sidebar"
              className={iconBtn}
            >
              <Chevron dir="left" />
            </button>
          </div>
        )}

        <div className={collapsed ? "mt-4 flex justify-center" : "mt-6"}>
          {collapsed ? (
            workspaces.length > 1 ? (
              <div
                className="relative flex h-10 w-10 items-center justify-center border border-[#dfe2ea] bg-[#f8f9fb] text-[13px] font-bold text-[#0c1530]"
                title={`Workspace: ${activeWorkspace?.name ?? ""} — click to switch`}
              >
                {wsInitial}
                <select
                  aria-label="Switch workspace"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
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
              </div>
            ) : (
              <div
                className="flex h-10 w-10 items-center justify-center border border-[#dfe2ea] bg-[#f8f9fb] text-[13px] font-bold text-[#0c1530]"
                title={activeWorkspace?.name ?? "Workspace"}
              >
                {wsInitial}
              </div>
            )
          ) : (
            <>
              <div className="mb-1.5 px-0.5 text-[11px] font-semibold text-[#5d657a]">Workspace</div>
              {switcher}
            </>
          )}
        </div>

        <nav className={`mt-5 flex-1 overflow-y-auto ${collapsed ? "flex flex-col items-center gap-1" : "space-y-1"}`} aria-label="Dashboard">
          {NAV.map((item) => (
            <DesktopNavLink key={item.href} item={item} active={item.match(pathname)} collapsed={collapsed} />
          ))}
        </nav>

        <div className={`space-y-1.5 border-t border-[#dfe2ea] pt-4 ${collapsed ? "flex flex-col items-center" : ""}`}>
          {isAdmin && <SideLink href="/admin" label="Admin panel" icon="admin" collapsed={collapsed} accent />}
          <SideLink href="/docs" label="Documentation" icon="docs" collapsed={collapsed} />
          <SideLink href="/status" label="System status" icon="status" collapsed={collapsed} />
          {collapsed ? (
            <>
              <div
                className="flex h-9 w-9 items-center justify-center bg-[#07080c] font-display text-[12px] font-bold text-white"
                title={`${user.name || user.email} · ${user.email}`}
              >
                {userInitial}
              </div>
              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                aria-label="Log out"
                title="Log out"
                className={`${iconBtn} hover:border-[#b91c1c] hover:text-[#b91c1c]`}
              >
                <NavGlyph name="logout" />
              </button>
            </>
          ) : (
            <>
              <div className="px-3 pt-1">
                <div className="truncate text-[13px] font-semibold text-[#0c1530]">{user.name || user.email}</div>
                <div className="truncate text-[12px] text-[#5d657a]">{user.email}</div>
              </div>
              <button type="button" onClick={() => setConfirmLogout(true)} className="btn btn-sm w-full">
                Log out
              </button>
            </>
          )}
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
          {NAV.map((item) => (
            <MobileNavLink key={item.href} item={item} active={item.match(pathname)} />
          ))}
          <Link href="/docs" className="flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[13px] text-[#3f4760]">
            <NavGlyph name="docs" />
            Docs
          </Link>
          <Link href="/status" className="flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[13px] text-[#3f4760]">
            <NavGlyph name="status" />
            Status
          </Link>
          {isAdmin && (
            <Link href="/admin" className="flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold text-[#c2410c]">
              <NavGlyph name="admin" />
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
