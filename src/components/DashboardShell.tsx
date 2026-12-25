"use client";

import { useState } from "react";
import { SideNav } from "@/components/SideNav";

const SIDEBAR_COOKIE = "zo_sidebar_collapsed";

export function DashboardShell({
  initialCollapsed,
  user,
  workspaces,
  activeId,
  isAdmin,
  children,
}: {
  initialCollapsed: boolean;
  user: { name: string | null; email: string };
  workspaces: { id: string; name: string }[];
  activeId: string;
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]">
      <SideNav
        user={user}
        workspaces={workspaces}
        activeId={activeId}
        isAdmin={isAdmin}
        collapsed={collapsed}
        onToggle={toggle}
      />
      <div className={`transition-[padding] duration-200 ease-out ${collapsed ? "lg:pl-[72px]" : "lg:pl-64"}`}>
        <main className="container-x py-8">{children}</main>
      </div>
    </div>
  );
}
