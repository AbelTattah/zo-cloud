export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#ff6922" />
        <path d="M9 20.5c0-6 3.6-10.5 9.5-11.5-.4 5.9-3.4 10-9.5 11.5Z" fill="#061025" />
        <path d="M9.5 23c2.2-4.2 5.4-7.4 9.6-9.4" stroke="#061025" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M22.8 10.2c.9.5 1.6 1.2 2.2 2.2" stroke="#fff6f3" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="text-[17px] font-bold tracking-tight text-white">
        Zo <span className="text-[#ff8a52]">Cloud</span>
      </span>
    </span>
  );
}
