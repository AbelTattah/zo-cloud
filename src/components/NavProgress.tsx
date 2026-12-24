"use client";

import { useEffect, useState } from "react";

type Phase = "idle" | "active" | "done";

export function NavProgress() {
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    let current: Phase = "idle";
    let poll: number | undefined;
    let safety: number | undefined;
    let doneTimer: number | undefined;

    function set(next: Phase) {
      current = next;
      setPhase(next);
    }

    function clearWait() {
      if (poll) window.clearInterval(poll);
      if (safety) window.clearTimeout(safety);
      if (doneTimer) window.clearTimeout(doneTimer);
      poll = safety = doneTimer = undefined;
    }

    function finish() {
      if (poll) {
        window.clearInterval(poll);
        poll = undefined;
      }
      if (safety) {
        window.clearTimeout(safety);
        safety = undefined;
      }
      if (current !== "active") return;
      set("done");
      doneTimer = window.setTimeout(() => set("idle"), 320);
    }

    function start(target: string) {
      clearWait();
      set("active");
      const check = () => {
        if (window.location.pathname + window.location.search === target) finish();
      };
      poll = window.setInterval(check, 60);
      safety = window.setTimeout(finish, 15000);
    }

    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download") || anchor.dataset.noProgress !== undefined) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      const dest = url.pathname + url.search;
      if (dest === window.location.pathname + window.location.search) return;
      start(dest);
    }

    function onPopState() {
      finish();
    }

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      clearWait();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-[3px]">
      <div
        className="h-full bg-[#ff6922] shadow-[0_0_10px_rgba(255,105,34,0.65)] transition-all ease-out"
        style={{
          width: phase === "active" ? "82%" : phase === "done" ? "100%" : "0%",
          opacity: phase === "idle" ? 0 : 1,
          transitionDuration: phase === "active" ? "6000ms" : "220ms",
        }}
      />
    </div>
  );
}
