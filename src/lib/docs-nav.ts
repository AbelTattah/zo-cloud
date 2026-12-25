export interface DocNavPage {
  slug: string;
  title: string;
}

export interface DocNavGroup {
  label: string;
  pages: DocNavPage[];
}

export const DOC_NAV: DocNavGroup[] = [
  {
    label: "Getting started",
    pages: [
      { slug: "", title: "Introduction" },
      { slug: "quickstart", title: "Quickstart" },
      { slug: "app-types", title: "Supported app types" },
    ],
  },
  {
    label: "Deploying",
    pages: [
      { slug: "deployment-settings", title: "Deployment settings" },
      { slug: "environment-variables", title: "Environment variables" },
      { slug: "private-repos", title: "Private repositories" },
      { slug: "troubleshooting", title: "Troubleshooting" },
    ],
  },
  {
    label: "Platform",
    pages: [
      { slug: "domains-and-https", title: "Domains & HTTPS" },
      { slug: "databases", title: "Managed PostgreSQL" },
      { slug: "team-and-billing", title: "Team & billing" },
      { slug: "security", title: "Account security" },
      { slug: "support", title: "Support & status" },
    ],
  },
];

export const DOC_PAGES_FLAT: DocNavPage[] = DOC_NAV.flatMap((g) => g.pages);

export function docHref(slug: string): string {
  return slug ? `/docs/${slug}` : "/docs";
}

export function docNeighbors(slug: string): { prev: DocNavPage | null; next: DocNavPage | null } {
  const idx = DOC_PAGES_FLAT.findIndex((p) => p.slug === slug);
  if (idx < 0) return { prev: null, next: null };
  return { prev: DOC_PAGES_FLAT[idx - 1] ?? null, next: DOC_PAGES_FLAT[idx + 1] ?? null };
}
