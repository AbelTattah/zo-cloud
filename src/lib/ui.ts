export function statusBadge(status: string): { cls: string; label: string } {
  if (status === "running") return { cls: "badge badge-green", label: "Running" };
  if (status === "failed") return { cls: "badge badge-red", label: "Failed" };
  if (status === "suspended") return { cls: "badge badge-amber", label: "Suspended" };
  if (status === "stopped") return { cls: "badge", label: "Stopped" };
  if (status === "deleting") return { cls: "badge badge-red", label: "Deleting" };
  return { cls: "badge badge-amber", label: status.charAt(0).toUpperCase() + status.slice(1) };
}

export const BUSY_STATUSES = new Set(["provisioning", "deploying", "queued", "starting", "stopping", "deleting"]);

export function fmtGhs(pesewas: number): string {
  return `₵${(pesewas / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return d.toLocaleDateString("en-GH", { year: "numeric", month: "short", day: "numeric" });
}

export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return d.toLocaleString("en-GH", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
