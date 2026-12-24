import "server-only";
import { getCurrentUser } from "./auth";
import type { UserRow, WorkspaceRow } from "./types";
import { getActiveWorkspace } from "./workspaces";

export interface ApiContext {
  user: UserRow;
  workspace: WorkspaceRow;
  role: string;
}

export async function getApiContext(): Promise<ApiContext | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const active = await getActiveWorkspace(user);
  if (!active) return null;
  return { user, workspace: active.workspace, role: active.role };
}

export function canManage(role: string): boolean {
  return role === "owner" || role === "admin";
}

export function isOwner(role: string): boolean {
  return role === "owner";
}
