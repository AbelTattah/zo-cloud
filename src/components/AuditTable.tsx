import { fmtDateTime } from "@/lib/ui";
import type { AuditLogRow } from "@/lib/types";

export type AuditEntryRow = AuditLogRow & { workspace_name?: string | null };

function detailText(detail: Record<string, unknown> | null): string {
  if (!detail) return "—";
  const keys = Object.keys(detail);
  if (keys.length === 0) return "—";
  return JSON.stringify(detail);
}

export function AuditTable({ entries, showWorkspace = false }: { entries: AuditEntryRow[]; showWorkspace?: boolean }) {
  const cols = showWorkspace ? 7 : 6;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12.5px]">
        <thead className="table-head">
          <tr>
            <th className="px-3 py-2.5 font-semibold">Time</th>
            <th className="px-3 py-2.5 font-semibold">Actor</th>
            <th className="px-3 py-2.5 font-semibold">Action</th>
            {showWorkspace && <th className="px-3 py-2.5 font-semibold">Workspace</th>}
            <th className="px-3 py-2.5 font-semibold">Target</th>
            <th className="px-3 py-2.5 font-semibold">Details</th>
            <th className="px-3 py-2.5 font-semibold">IP</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const detail = detailText(e.detail);
            return (
              <tr key={e.id} className="table-row align-top">
                <td className="whitespace-nowrap px-3 py-2.5 text-[#5d657a]">{fmtDateTime(e.created_at)}</td>
                <td className="max-w-[180px] truncate px-3 py-2.5 text-[#0c1530]" title={e.actor_email ?? ""}>{e.actor_email || "—"}</td>
                <td className="whitespace-nowrap px-3 py-2.5">
                  <span className={`mono text-[12px] ${e.action === "auth.login_failed" ? "text-[#b91c1c]" : "text-[#0c1530]"}`}>{e.action}</span>
                </td>
                {showWorkspace && (
                  <td className="max-w-[180px] truncate px-3 py-2.5 text-[#5d657a]" title={e.workspace_name ?? ""}>
                    {e.workspace_name || (e.workspace_id ? e.workspace_id.slice(0, 8) : "—")}
                  </td>
                )}
                <td className="max-w-[200px] truncate px-3 py-2.5">
                  {e.target_type ? (
                    <span className="mono text-[11.5px] text-[#5d657a]">
                      {e.target_type}
                      {e.target_id ? `:${e.target_id.length > 12 ? e.target_id.slice(0, 8) + "…" : e.target_id}` : ""}
                    </span>
                  ) : (
                    <span className="text-[#5d657a]">—</span>
                  )}
                </td>
                <td className="max-w-[320px] px-3 py-2.5">
                  <div className="mono truncate text-[11.5px] text-[#3f4760]" title={detail}>{detail}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-[11.5px] text-[#5d657a]">{e.ip || "—"}</td>
              </tr>
            );
          })}
          {entries.length === 0 && (
            <tr>
              <td colSpan={cols} className="px-3 py-6 text-[13px] text-[#5d657a]">No activity recorded yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
