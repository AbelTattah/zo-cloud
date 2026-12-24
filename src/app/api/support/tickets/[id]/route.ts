import { NextResponse } from "next/server";
import { getApiContext } from "@/lib/api-auth";
import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { one, query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { appUrl } from "@/lib/settings";
import { SUPPORT_INBOX, isTicketStatus, statusLabel } from "@/lib/support";
import type { SupportMessageRow, SupportTicketRow, UserRow } from "@/lib/types";

async function authorizeTicket(id: string) {
  const user = await getCurrentUser();
  if (!user) return { error: jsonError("Sign in to continue", 401) };
  const ticket = await one<SupportTicketRow>("SELECT * FROM support_tickets WHERE id = $1", [id]);
  if (!ticket) return { error: jsonError("Ticket not found", 404) };
  if (user.is_admin) return { user, ticket, isStaff: true };
  const ctx = await getApiContext();
  if (!ctx || ctx.workspace.id !== ticket.workspace_id) return { error: jsonError("Ticket not found", 404) };
  return { user, ticket, isStaff: false };
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const { id } = await ctx.params;
  const auth = await authorizeTicket(id);
  if ("error" in auth) return auth.error;
  const { user, ticket, isStaff } = auth;

  const body = await readJson<{ body?: string }>(req);
  const text = (body?.body ?? "").trim().slice(0, 8000);
  if (text.length < 1) return jsonError("Write a message first");
  if (!isStaff && ticket.status === "closed") return jsonError("This ticket is closed. Open a new ticket if you need more help.", 409);

  const role = isStaff ? "admin" : "user";
  const nextStatus = isStaff ? "pending" : ticket.status === "pending" || ticket.status === "resolved" ? "open" : ticket.status;

  await query(
    "INSERT INTO support_messages (ticket_id, user_id, author_role, author_name, body) VALUES ($1, $2, $3, $4, $5)",
    [ticket.id, user.id, role, user.name || user.email, text],
  );
  await query("UPDATE support_tickets SET status = $2, updated_at = now() WHERE id = $1", [ticket.id, nextStatus]);

  await logAudit({
    workspaceId: ticket.workspace_id,
    userId: user.id,
    actorEmail: user.email,
    action: isStaff ? "support.admin_reply" : "support.reply",
    targetType: "ticket",
    targetId: ticket.id,
    detail: { subject: ticket.subject, status: nextStatus },
    ip: clientIp(req),
  });

  const base = await appUrl();
  if (isStaff) {
    const requester = ticket.user_id ? await one<UserRow>("SELECT * FROM users WHERE id = $1", [ticket.user_id]) : null;
    if (requester) {
      await enqueue("send_email", {
        to: requester.email,
        subject: `Re: [Tattah Cloud support] ${ticket.subject}`,
        text: `Hi ${requester.name || "there"},\n\nTattah Cloud support replied to your ticket "${ticket.subject}":\n\n${text}\n\nView and reply: ${base}/dashboard/support/${ticket.id}`,
      }).catch(() => undefined);
    }
  } else if (ticket.status === "pending" || ticket.status === "resolved") {
    await enqueue("send_email", {
      to: SUPPORT_INBOX,
      subject: `[Tattah Cloud support] New reply on: ${ticket.subject}`,
      text: `${user.name || user.email} (${user.email}) replied to ticket "${ticket.subject}":\n\n${text}\n\nOpen: ${base}/admin/support/${ticket.id}`,
    }).catch(() => undefined);
  }

  const messages = await query<SupportMessageRow>("SELECT * FROM support_messages WHERE ticket_id = $1 ORDER BY created_at ASC", [ticket.id]);
  return NextResponse.json({ ok: true, status: nextStatus, messages: messages.length });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const { id } = await ctx.params;
  const auth = await authorizeTicket(id);
  if ("error" in auth) return auth.error;
  const { user, ticket, isStaff } = auth;
  if (!isStaff) return jsonError("Only Tattah Cloud support can change ticket status", 403);
  const body = await readJson<{ status?: string }>(req);
  const status = body?.status ?? "";
  if (!isTicketStatus(status)) return jsonError("Unknown ticket status");
  await query("UPDATE support_tickets SET status = $2, updated_at = now() WHERE id = $1", [ticket.id, status]);
  await logAudit({
    workspaceId: ticket.workspace_id,
    userId: user.id,
    actorEmail: user.email,
    action: "support.status_change",
    targetType: "ticket",
    targetId: ticket.id,
    detail: { subject: ticket.subject, from: ticket.status, to: status, label: statusLabel(status) },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true, status });
}
