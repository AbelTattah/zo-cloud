import { NextResponse } from "next/server";
import { canManage, getApiContext } from "@/lib/api-auth";
import { logAudit } from "@/lib/audit";
import { updateApplication } from "@/lib/coolify";
import { one, query } from "@/lib/db";
import { clientIp, isSameOrigin, jsonError, readJson } from "@/lib/http";
import { enqueue } from "@/lib/queue";
import { appBaseDomain } from "@/lib/settings";
import { getAppForWorkspace, planFor } from "@/lib/workspaces";

function normalizeDomain(raw: string): string | null {
  let d = raw.trim().toLowerCase().replace(/\.$/, "");
  d = d.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d)) return null;
  return d;
}

function allDomains(url: string | null, customDomains: string[]): string[] {
  const base = url ? [url] : [];
  return [...base, ...customDomains.map((d) => `https://${d}`)];
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can add domains", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  const body = await readJson<{ domain?: string }>(req);
  const domain = normalizeDomain(body?.domain ?? "");
  if (!domain) return jsonError("Enter a domain like app.yourdomain.com");
  const baseDomain = await appBaseDomain();
  if (domain === baseDomain || domain.endsWith(`.${baseDomain}`)) return jsonError("Use your own domain, not the shared Tattah Cloud domain");
  if (app.custom_domains.includes(domain)) return jsonError("That domain is already attached to this app");
  const plan = planFor(api.workspace);
  if (app.custom_domains.length >= plan.customDomains) {
    return jsonError(plan.customDomains === 0 ? "Custom domains start on the Starter plan." : `Your ${plan.name} plan includes ${plan.customDomains} custom domain${plan.customDomains === 1 ? "" : "s"}. Upgrade for more.`, 402);
  }
  const used = await one("SELECT 1 FROM apps WHERE id <> $1 AND $2 = ANY(custom_domains)", [app.id, domain]);
  if (used) return jsonError("That domain is already attached to another app", 409);

  const next = [...app.custom_domains, domain];
  if (app.coolify_app_uuid) {
    try {
      await updateApplication(app.coolify_app_uuid, { domains: allDomains(app.url, next).join(",") });
    } catch (err) {
      return jsonError(`Could not update the proxy: ${err instanceof Error ? err.message : "unknown error"}`, 502);
    }
  }
  await query("UPDATE apps SET custom_domains = $2, updated_at = now() WHERE id = $1", [app.id, next]);
  if (app.coolify_app_uuid) {
    await query("UPDATE apps SET status = 'deploying', updated_at = now() WHERE id = $1", [app.id]);
    await enqueue("deploy_app", { appId: app.id });
  }
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "domain.add",
    targetType: "app",
    targetId: app.id,
    detail: { app: app.name, domain },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const api = await getApiContext();
  if (!api) return jsonError("Sign in to continue", 401);
  if (!canManage(api.role)) return jsonError("Only owners and admins can remove domains", 403);
  const { id } = await ctx.params;
  const app = await getAppForWorkspace(id, api.workspace.id);
  if (!app) return jsonError("App not found", 404);
  const domain = (new URL(req.url).searchParams.get("domain") ?? "").trim().toLowerCase();
  if (!domain || !app.custom_domains.includes(domain)) return jsonError("Domain not found on this app", 404);
  const next = app.custom_domains.filter((d) => d !== domain);
  if (app.coolify_app_uuid) {
    try {
      await updateApplication(app.coolify_app_uuid, { domains: allDomains(app.url, next).join(",") });
    } catch (err) {
      return jsonError(`Could not update the proxy: ${err instanceof Error ? err.message : "unknown error"}`, 502);
    }
  }
  await query("UPDATE apps SET custom_domains = $2, updated_at = now() WHERE id = $1", [app.id, next]);
  if (app.coolify_app_uuid) {
    await query("UPDATE apps SET status = 'deploying', updated_at = now() WHERE id = $1", [app.id]);
    await enqueue("deploy_app", { appId: app.id });
  }
  await logAudit({
    workspaceId: api.workspace.id,
    userId: api.user.id,
    actorEmail: api.user.email,
    action: "domain.remove",
    targetType: "app",
    targetId: app.id,
    detail: { app: app.name, domain },
    ip: clientIp(req),
  });
  return NextResponse.json({ ok: true });
}
