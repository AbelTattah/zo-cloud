"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOC_NAV, docHref } from "@/lib/docs-nav";

function isActive(pathname: string, slug: string): boolean {
  const href = docHref(slug);
  if (slug === "") return pathname === "/docs" || pathname === "/docs/";
  return pathname === href || pathname === `${href}/`;
}

export function DocsNav() {
  const pathname = usePathname() || "/docs";
  return (
    <nav aria-label="Documentation" className="space-y-5">
      {DOC_NAV.map((group) => (
        <div key={group.label}>
          <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">{group.label}</div>
          <ul className="mt-1.5 space-y-0.5">
            {group.pages.map((p) => {
              const active = isActive(pathname, p.slug);
              return (
                <li key={p.slug || "index"}>
                  <Link
                    href={docHref(p.slug)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 px-3 py-2 text-[13.5px] transition-colors ${
                      active
                        ? "bg-[#fff1e8] font-semibold text-[#c2410c] shadow-[inset_3px_0_0_#ff6922]"
                        : "font-medium text-[#3f4760] hover:bg-[#f4f5f8] hover:text-[#07080c]"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 ${active ? "bg-[#ff6922]" : "bg-[#c9cedb]"}`} />
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
