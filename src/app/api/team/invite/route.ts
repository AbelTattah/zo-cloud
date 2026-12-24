import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { isValidEmail, normalizeEmail } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { randomToken } from "@/lib/crypto";
import { one, query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { appUrl } from "@/lib/settings";
import { countPendingInvites, countSeats, planFor } from "@/lib/workspaces";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!canManage(ctx.role)) return jsonError("Only owners and admins can invite teammates", 403);
  const body = await readJson<{ email?: string }>(req);
  const email = normalizeEmail(body?.email ?? "");
  if (!isValidEmail(email)) return jsonError("Enter a valid email address");
  const plan = planFor(ctx.workspace);
  if (email === ctx.user.email) return jsonError("You're already in this workspace");
  const member = await one("SELECT 1 FROM workspace_members m JOIN users u ON u.id = m.user_id WHERE m.workspace_id = $1 AND u.email = $2", [ctx.workspace.id, email]);
  if (member) return jsonError("That person is already on the team", 409);
  const pending = await one("SELECT 1 FROM workspace_invites WHERE workspace_id = $1 AND email = $2 AND accepted_at IS NULL AND expires_at > now()", [ctx.workspace.id, email]);
  if (pending) return jsonError("An invite is already pending for that email", 409);
  const seats = await countSeats(ctx.workspace.id);
  const invites = await countPendingInvites(ctx.workspace.id);
  if (seats + invites >= plan.seats) {
    return jsonError(`Your ${plan.name} plan includes ${plan.seats} seat${plan.seats === 1 ? "" : "s"}. Upgrade to invite more people.`, 402);
  }
  const token = randomToken(24);
  const inserted = await query<{ id: string }>(
    "INSERT INTO workspace_invites (workspace_id, email, role, token, invited_by, expires_at) VALUES ($1, $2, 'member', $3, $4, now() + interval '7 days') RETURNING id",
    [ctx.workspace.id, email, token, ctx.user.id],
  );
  await logAudit({
    workspaceId: ctx.workspace.id,
    userId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "team.invite",
    targetType: "invite",
    targetId: inserted[0]?.id ?? null,
    detail: { email },
    ip: clientIp(req),
  });
  const base = await appUrl();
  const inviteUrl = `${base}/invite/${token}`;
  await enqueue("send_email", {
    to: email,
    subject: `You're invited to ${ctx.workspace.name} on Tattah Cloud`,
    text: `Hi,\n\n${ctx.user.name || ctx.user.email} invited you to join the "${ctx.workspace.name}" workspace on Tattah Cloud.\n\nAccept the invite (valid for 7 days): ${inviteUrl}\n\nIf you weren't expecting this, you can ignore this email.`,
  });
  return NextResponse.json({ ok: true, inviteUrl });
}
