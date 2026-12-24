export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-[#e7eaf0] ${className}`} />;
}

export function DashboardPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-12" />
          </div>
        ))}
      </div>
      <div className="card space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-8 w-24" />
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between gap-4 border border-[#e7eaf0] p-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
            <Skeleton className="h-7 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminPageSkeleton() {
  return (
    <div className="min-h-screen bg-[#f4f5f8] text-[#0c1530]" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="border-b border-[#dfe2ea] bg-white">
        <div className="container-x flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-6">
            <Skeleton className="h-10 w-44" />
            <Skeleton className="h-4 w-52" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <div className="container-x max-w-[1100px] space-y-6 py-8">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="card space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
        <div className="card space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function StatusPageSkeleton() {
  return (
    <div className="min-h-screen bg-white" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="border-b border-[#dfe2ea]">
        <div className="container-x flex items-center justify-between py-4">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
      <div className="hero-b">
        <div className="container-x max-w-[860px] space-y-4 py-14" aria-hidden="true">
          <div className="h-4 w-32 animate-pulse bg-white/15" />
          <div className="h-10 w-80 max-w-full animate-pulse bg-white/15" />
          <div className="h-4 w-96 max-w-full animate-pulse bg-white/10" />
        </div>
      </div>
      <div className="container-x max-w-[860px] space-y-3 py-10">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}
