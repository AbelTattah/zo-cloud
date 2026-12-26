import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { githubRepoFullName } from "@/lib/github";
import { clientIp } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import type { AppRow, WorkspaceRow } from "@/lib/types";
import { isUsableWorkspace } from "@/lib/workspaces";

interface PushPayload {
  ref?: string;
  after?: string;
  deleted?: boolean;
  repository?: { full_name?: string };
}

function verifySignature(secret: string, raw: string, signature: string | null): boolean {
  if (!signature || !signature.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const got = signature.slice("sha256=".length);
  if (got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got, "utf8"), Buffer.from(expected, "utf8"));
}

export async function POST(req: Request) {
  const raw = await req.text();
  const event = req.headers.get("x-github-event") ?? "";
  if (event === "ping") return NextResponse.json({ ok: true });
  if (event !== "push") return NextResponse.json({ ok: true, ignored: event });

  let payload: PushPayload;
  try {
    payload = JSON.parse(raw) as PushPayload;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const fullName = payload.repository?.full_name?.toLowerCase();
  if (!fullName) return NextResponse.json({ ok: true, ignored: "no-repository" });

  const candidates = await query<AppRow>("SELECT * FROM apps WHERE auto_deploy = true AND status <> 'deleted'");
  const matching = candidates.filter((app) => githubRepoFullName(app.repo_url)?.toLowerCase() === fullName);
  if (matching.length === 0) return NextResponse.json({ ok: true, ignored: "no-app" });

  const signature = req.headers.get("x-hub-signature-256");
  const verified = matching.filter((app) => app.webhook_secret && verifySignature(app.webhook_secret, raw, signature));
  if (verified.length === 0) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  const ref = payload.ref ?? "";
  if (payload.deleted || !payload.after || /^0+$/.test(payload.after)) return NextResponse.json({ ok: true, ignored: "deleted-branch" });

  let queued = 0;
  for (const app of verified) {
    if (ref !== `refs/heads/${app.branch}` || !app.coolify_app_uuid) continue;
    const workspace = (await query<WorkspaceRow>("SELECT * FROM workspaces WHERE id = $1", [app.workspace_id]))[0];
    if (!workspace || !isUsableWorkspace(workspace)) continue;
    await query(
      "UPDATE apps SET status = 'deploying', last_deployment_status = 'queued', last_error = NULL, updated_at = now() WHERE id = $1",
      [app.id],
    );
    await enqueue("deploy_app", { appId: app.id });
    await logAudit({
      workspaceId: app.workspace_id,
      userId: null,
      actorEmail: "github-webhook",
      action: "app.auto_deploy",
      targetType: "app",
      targetId: app.id,
      detail: { name: app.name, ref, commit: payload.after.slice(0, 7) },
      ip: clientIp(req),
    });
    queued += 1;
  }
  return NextResponse.json({ ok: true, queued });
}
