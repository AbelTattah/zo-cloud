import { NextResponse } from "next/server";
import { getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { withTransaction } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { appUrl } from "@/lib/settings";
import { SUPPORT_INBOX, categoryLabel, isTicketCategory, isTicketPriority, priorityLabel } from "@/lib/support";
import type { SupportTicketRow } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!rateLimit(`ticket:${ctx.user.id}`, 10, 10 * 60_000)) return jsonError("Too many tickets created. Try again in a few minutes.", 429);
  const body = await readJson<{ subject?: string; message?: string; category?: string; priority?: string }>(req);
  if (!body) return jsonError("Invalid request");
  const subject = (body.subject ?? "").trim().slice(0, 160);
  if (subject.length < 3) return jsonError("Add a short subject so we know what this is about");
  const message = (body.message ?? "").trim().slice(0, 8000);
  if (message.length < 1) return jsonError("Tell us what's going on");
  const category = isTicketCategory(body.category ?? "") ? (body.category as string) : "general";
  const priority = isTicketPriority(body.priority ?? "") ? (body.priority as string) : "normal";

  const ticket = await withTransaction(async (client) => {
    const res = await client.query<SupportTicketRow>(
      "INSERT INTO support_tickets (workspace_id, user_id, subject, category, priority, status) VALUES ($1, $2, $3, $4, $5, 'open') RETURNING *",
      [ctx.workspace.id, ctx.user.id, subject, category, priority],
    );
    const created = res.rows[0];
    await client.query(
      "INSERT INTO support_messages (ticket_id, user_id, author_role, author_name, body) VALUES ($1, $2, 'user', $3, $4)",
      [created.id, ctx.user.id, ctx.user.name || ctx.user.email, message],
    );
    return created;
  });

  await logAudit({
    workspaceId: ctx.workspace.id,
    userId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "support.ticket_create",
    targetType: "ticket",
    targetId: ticket.id,
    detail: { subject, category, priority },
    ip: clientIp(req),
  });

  const base = await appUrl();
  await enqueue("send_email", {
    to: SUPPORT_INBOX,
    subject: `[Tattah Cloud support] ${subject}`,
    text: `New support ticket from ${ctx.user.name || ctx.user.email} (${ctx.user.email})\nWorkspace: ${ctx.workspace.name}\nCategory: ${categoryLabel(category)} · Priority: ${priorityLabel(priority)}\n\n${message}\n\nReply in the admin panel: ${base}/admin/support/${ticket.id}`,
  }).catch(() => undefined);

  return NextResponse.json({ ok: true, ticketId: ticket.id, redirect: `/dashboard/support/${ticket.id}` });
}
