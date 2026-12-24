"use client";

import { useState } from "react";

export function CopyField({ value, label, mono = true }: { value: string; label?: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div>
      {label && <span className="label">{label}</span>}
      <div className="flex items-stretch gap-2">
        <div className={`min-w-0 flex-1 overflow-x-auto rounded-[10px] border border-white/15 bg-[#081227] px-3 py-2.5 text-[13px] text-[#dbe6fb] ${mono ? "mono whitespace-nowrap" : ""}`}>{value}</div>
        <button type="button" onClick={copy} className="btn btn-sm shrink-0">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
