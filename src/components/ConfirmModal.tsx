"use client";

import { useEffect, useRef } from "react";
import { Spinner } from "@/components/Spinner";

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  pendingLabel = "Working…",
  danger = false,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  pendingLabel?: string;
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) onCancelRef.current();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    confirmRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, pending]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title" aria-describedby={description ? "confirm-modal-desc" : undefined}>
      <div className="absolute inset-0 bg-[#07080c]/55 backdrop-blur-[2px]" onClick={() => !pending && onCancel()} aria-hidden="true" />
      <div className="relative w-full max-w-[420px] border border-[#dfe2ea] border-t-[3px] border-t-[#ff6922] bg-white p-6 shadow-[0_24px_70px_rgba(7,8,12,0.32)]">
        <h2 id="confirm-modal-title" className="font-display text-[19px] font-bold tracking-[-0.015em] text-[#07080c]">
          {title}
        </h2>
        {description ? (
          <p id="confirm-modal-desc" className="mt-2 text-[13.5px] leading-relaxed text-[#5d657a]">
            {description}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onCancel} disabled={pending}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`btn btn-sm ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? (
              <>
                <Spinner /> {pendingLabel}
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
