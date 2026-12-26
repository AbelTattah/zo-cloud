"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Overview", match: (p: string) => p === "/admin" },
  { href: "/admin/users", label: "Users", match: (p: string) => p.startsWith("/admin/users") },
  { href: "/admin/support", label: "Support tickets", match: (p: string) => p.startsWith("/admin/support") },
  { href: "/admin/monitoring", label: "Monitoring", match: (p: string) => p.startsWith("/admin/monitoring") },
  { href: "/admin/audit", label: "Audit log", match: (p: string) => p.startsWith("/admin/audit") },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13.5px]" aria-label="Admin sections">
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`border-b-2 py-1 transition-colors ${
              active ? "border-[#ff6922] font-semibold text-[#07080c]" : "border-transparent text-[#5d657a] hover:text-[#07080c]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
