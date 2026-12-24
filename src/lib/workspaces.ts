import "server-only";
import { cookies } from "next/headers";
import { one, query } from "./db";
import { PLANS, type Plan } from "./plans";
import type { AppRow, UserRow, WorkspaceRow } from "./types";

const WS_COOKIE = "zo_ws";

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28) || "workspace"
  );
}

export function randomSuffix(len = 4): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export async function uniqueSlug(base: string): Promise<string> {
  const clean = slugify(base);
  for (let i = 0; i < 12; i++) {
    const candidate = `${clean}-${randomSuffix(4)}`;
    const exists = await one("SELECT 1 FROM workspaces WHERE slug = $1", [candidate]);
    if (!exists) return candidate;
  }
  return `${clean}-${Date.now().toString(36)}`;
}

export async function createWorkspaceForUser(user: UserRow, name?: string): Promise<WorkspaceRow> {
  const displayName = (name?.trim() || `${user.name || user.email.split("@")[0]}'s workspace`).slice(0, 80);
  const slug = await uniqueSlug(displayName);
  const ws = await one<WorkspaceRow>(
    `INSERT INTO workspaces (owner_id, name, slug) VALUES ($1, $2, $3) RETURNING *`,
    [user.id, displayName, slug],
  );
  if (!ws) throw new Error("Could not create workspace");
  await query("INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner') ON CONFLICT DO NOTHING", [ws.id, user.id]);
  return ws;
}

export async function getUserWorkspaces(userId: string): Promise<WorkspaceRow[]> {
  return query<WorkspaceRow>(
    `SELECT w.* FROM workspaces w
      JOIN workspace_members m ON m.workspace_id = w.id
     WHERE m.user_id = $1
     ORDER BY w.created_at ASC`,
    [userId],
  );
}

export async function getWorkspaceRole(workspaceId: string, userId: string): Promise<string | null> {
  const row = await one<{ role: string }>("SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2", [workspaceId, userId]);
  return row?.role ?? null;
}

export async function getActiveWorkspace(user: UserRow): Promise<{ workspace: WorkspaceRow; role: string; workspaces: WorkspaceRow[] } | null> {
  const workspaces = await getUserWorkspaces(user.id);
  if (workspaces.length === 0) {
    const created = await createWorkspaceForUser(user);
    return { workspace: created, role: "owner", workspaces: [created] };
  }
  const jar = await cookies();
  const wanted = jar.get(WS_COOKIE)?.value;
  const selected = (wanted && workspaces.find((w) => w.id === wanted)) || workspaces[0];
  const role = (await getWorkspaceRole(selected.id, user.id)) ?? "member";
  return { workspace: selected, role, workspaces };
}

export async function setActiveWorkspace(workspaceId: string): Promise<void> {
  const jar = await cookies();
  jar.set(WS_COOKIE, workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 180 });
}

export function planFor(workspace: WorkspaceRow): Plan {
  return PLANS[workspace.plan_code] ?? PLANS.trial;
}

export async function countApps(workspaceId: string): Promise<number> {
  const row = await one<{ n: string }>("SELECT count(*)::text AS n FROM apps WHERE workspace_id = $1 AND status <> 'deleted'", [workspaceId]);
  return Number(row?.n ?? 0);
}

export async function countDatabases(workspaceId: string): Promise<number> {
  const row = await one<{ n: string }>("SELECT count(*)::text AS n FROM databases WHERE workspace_id = $1 AND status <> 'deleted'", [workspaceId]);
  return Number(row?.n ?? 0);
}

export async function countSeats(workspaceId: string): Promise<number> {
  const row = await one<{ n: string }>("SELECT count(*)::text AS n FROM workspace_members WHERE workspace_id = $1", [workspaceId]);
  return Number(row?.n ?? 0);
}

export async function countPendingInvites(workspaceId: string): Promise<number> {
  const row = await one<{ n: string }>(
    "SELECT count(*)::text AS n FROM workspace_invites WHERE workspace_id = $1 AND accepted_at IS NULL AND expires_at > now()",
    [workspaceId],
  );
  return Number(row?.n ?? 0);
}

export async function getAppForWorkspace(appId: string, workspaceId: string): Promise<AppRow | null> {
  return one<AppRow>("SELECT * FROM apps WHERE id = $1 AND workspace_id = $2 AND status <> 'deleted'", [appId, workspaceId]);
}

export function isUsableWorkspace(ws: WorkspaceRow): boolean {
  return ws.subscription_status === "trialing" || ws.subscription_status === "active" || ws.subscription_status === "past_due";
}

export function workspaceStatusLabel(ws: WorkspaceRow): string {
  switch (ws.subscription_status) {
    case "trialing":
      return "Trial";
    case "active":
      return "Active";
    case "past_due":
      return "Payment due";
    case "suspended":
      return "Suspended";
    case "canceled":
      return "Canceled";
    default:
      return "Inactive";
  }
}

export function subscriptionBlocker(ws: WorkspaceRow): string | null {
  if (ws.subscription_status === "active" || ws.subscription_status === "trialing" || ws.subscription_status === "past_due") return null;
  if (ws.subscription_status === "suspended") return "Your workspace is suspended. Pay your balance to bring it back.";
  return "Start your free trial or pick a plan to deploy.";
}
