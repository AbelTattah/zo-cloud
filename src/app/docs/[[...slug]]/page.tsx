import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDocPage } from "@/components/DocsContent";
import { docHref, docNeighbors } from "@/lib/docs-nav";

interface DocsParams {
  slug?: string[];
}

export async function generateMetadata({ params }: { params: Promise<DocsParams> }): Promise<Metadata> {
  const { slug } = await params;
  const page = slug && slug.length === 1 ? getDocPage(slug[0]) : slug ? null : getDocPage("");
  if (!page) return { title: "Page not found" };
  return { title: page.title, description: page.description };
}

export default async function DocsPage({ params }: { params: Promise<DocsParams> }) {
  const { slug } = await params;
  if (slug && slug.length > 1) notFound();
  const key = slug?.[0] ?? "";
  const page = getDocPage(key);
  if (!page) notFound();
  const { prev, next } = docNeighbors(key);

  return (
    <article>
      <header>
        <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c2410c]">Documentation</div>
        <h1 className="mt-2 font-display text-[31px] font-bold leading-[1.1] tracking-[-0.025em] text-[#07080c] sm:text-[38px]">{page.title}</h1>
        <p className="mt-3 text-[15.5px] leading-relaxed text-[#5d657a]">{page.description}</p>
      </header>

      <div>{page.body}</div>

      {(prev || next) && (
        <nav aria-label="Previous and next pages" className="mt-12 grid gap-3 border-t border-[#e9ebf1] pt-7 sm:grid-cols-2">
          {prev ? (
            <Link href={docHref(prev.slug)} className="card hover-card block">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">← Previous</div>
              <div className="mt-1 font-display text-[15px] font-bold text-[#07080c]">{prev.title}</div>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next ? (
            <Link href={docHref(next.slug)} className="card hover-card block sm:text-right">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5d657a]">Next →</div>
              <div className="mt-1 font-display text-[15px] font-bold text-[#07080c]">{next.title}</div>
            </Link>
          ) : null}
        </nav>
      )}
    </article>
  );
}
