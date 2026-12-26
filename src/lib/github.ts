import "server-only";

export interface GithubUser {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
}

function ghHeaders(token: string) {
  return { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "tattah-cloud" };
}

export class GithubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function githubRepoFullName(repoUrl: string): string | null {
  try {
    const u = new URL(repoUrl);
    if (u.protocol !== "https:" || u.hostname.toLowerCase() !== "github.com") return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, "");
    if (!owner || !repo) return null;
    return `${owner}/${repo}`;
  } catch {
    return null;
  }
}

export function githubSshUrl(fullName: string): string {
  return `git@github.com:${fullName}.git`;
}

export async function exchangeGithubCode(input: { clientId: string; clientSecret: string; code: string; redirectUri: string }): Promise<string> {
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: input.clientId,
      client_secret: input.clientSecret,
      code: input.code,
      redirect_uri: input.redirectUri,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string };
  if (!res.ok || !data.access_token) throw new Error(data.error_description || data.error || "GitHub did not return a token");
  return data.access_token;
}

export async function fetchGithubUser(token: string): Promise<GithubUser> {
  const res = await fetch("https://api.github.com/user", { headers: ghHeaders(token), signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`GitHub user request failed (${res.status})`);
  const u = (await res.json()) as { id: number; login: string; name?: string | null; email?: string | null };
  return { id: u.id, login: u.login, name: u.name ?? null, email: u.email ?? null };
}

export async function fetchGithubPrimaryEmail(token: string): Promise<string | null> {
  try {
    const res = await fetch("https://api.github.com/user/emails", { headers: ghHeaders(token), signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{ email: string; primary: boolean; verified: boolean }>;
    const primary = list.find((e) => e.primary && e.verified) ?? list.find((e) => e.verified);
    return primary?.email ?? null;
  } catch {
    return null;
  }
}

export interface GithubRepoDetails {
  full_name: string;
  private: boolean;
  default_branch: string;
  permissions?: { admin?: boolean; maintain?: boolean; push?: boolean; triage?: boolean; pull?: boolean };
}

export async function fetchGithubRepo(token: string | null, fullName: string): Promise<GithubRepoDetails | null> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "tattah-cloud" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com/repos/${fullName}`, { headers, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new GithubApiError(`GitHub repository request failed (${res.status})`, res.status);
  const r = (await res.json()) as {
    full_name: string;
    private: boolean;
    default_branch?: string;
    permissions?: GithubRepoDetails["permissions"];
  };
  return { full_name: r.full_name, private: Boolean(r.private), default_branch: r.default_branch || "main", permissions: r.permissions };
}

export async function addGithubDeployKey(token: string, fullName: string, title: string, key: string): Promise<{ id: number }> {
  const res = await fetch(`https://api.github.com/repos/${fullName}/keys`, {
    method: "POST",
    headers: { ...ghHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ title, key, read_only: true }),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = "";
    try {
      const d = (await res.json()) as { message?: string; errors?: Array<{ message?: string; code?: string }> };
      detail = d.errors?.map((e) => e.message || e.code).filter(Boolean).join(", ") || d.message || "";
    } catch {
      detail = "";
    }
    throw new GithubApiError(detail || `GitHub deploy key request failed (${res.status})`, res.status);
  }
  const data = (await res.json()) as { id: number };
  return { id: data.id };
}

export async function removeGithubDeployKey(token: string, fullName: string, keyId: number | string): Promise<void> {
  const res = await fetch(`https://api.github.com/repos/${fullName}/keys/${keyId}`, {
    method: "DELETE",
    headers: ghHeaders(token),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) throw new GithubApiError(`GitHub deploy key removal failed (${res.status})`, res.status);
}

async function githubHookError(res: Response, fallback: string): Promise<GithubApiError> {
  let detail = "";
  try {
    const d = (await res.json()) as { message?: string; errors?: Array<{ message?: string; code?: string }> };
    detail = d.errors?.map((e) => e.message || e.code).filter(Boolean).join(", ") || d.message || "";
  } catch {
    detail = "";
  }
  return new GithubApiError(detail || `${fallback} (${res.status})`, res.status);
}

export async function ensureGithubWebhook(token: string, fullName: string, url: string, secret: string): Promise<{ id: number }> {
  const headers = { ...ghHeaders(token), "Content-Type": "application/json" };
  const listRes = await fetch(`https://api.github.com/repos/${fullName}/hooks?per_page=100`, {
    headers,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!listRes.ok) throw await githubHookError(listRes, "GitHub webhook list failed");
  const hooks = (await listRes.json()) as Array<{ id: number; config?: { url?: string } }>;
  const existing = hooks.find((h) => h.config?.url === url);
  const config = { url, content_type: "json", secret, insecure_ssl: "0" };
  if (existing) {
    const res = await fetch(`https://api.github.com/repos/${fullName}/hooks/${existing.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ active: true, events: ["push"], config }),
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!res.ok) throw await githubHookError(res, "GitHub webhook update failed");
    return { id: existing.id };
  }
  const res = await fetch(`https://api.github.com/repos/${fullName}/hooks`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name: "web", active: true, events: ["push"], config }),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok) throw await githubHookError(res, "GitHub webhook creation failed");
  const data = (await res.json()) as { id: number };
  return { id: data.id };
}

export interface GithubEntry {
  name: string;
  path: string;
  type: string;
}

export async function fetchGithubRootEntries(token: string | null, fullName: string, branch: string): Promise<GithubEntry[] | null> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "tattah-cloud" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com/repos/${fullName}/contents?ref=${encodeURIComponent(branch)}`, {
    headers,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 409) return null;
  if (!res.ok) throw new GithubApiError(`GitHub contents request failed (${res.status})`, res.status);
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) return null;
  return data
    .map((e) => {
      const x = e as { name?: unknown; path?: unknown; type?: unknown };
      return { name: typeof x.name === "string" ? x.name : "", path: typeof x.path === "string" ? x.path : "", type: typeof x.type === "string" ? x.type : "" };
    })
    .filter((e) => e.name);
}

export async function fetchGithubJsonFile(token: string | null, fullName: string, filePath: string, branch: string): Promise<unknown | null> {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "tattah-cloud" };
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`https://api.github.com/repos/${fullName}/contents/${filePath}?ref=${encodeURIComponent(branch)}`, {
      headers,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: string; encoding?: string };
    if (!data.content || data.encoding !== "base64") return null;
    return JSON.parse(Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8")) as unknown;
  } catch {
    return null;
  }
}

export interface GithubRepo {
  full_name: string;
  private: boolean;
  default_branch: string;
  language: string | null;
  pushed_at: string | null;
  html_url: string;
}

export async function listGithubRepos(token: string): Promise<GithubRepo[]> {
  const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member", {
    headers: ghHeaders(token),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GitHub repos request failed (${res.status})`);
  const list = (await res.json()) as Array<{ full_name: string; private: boolean; default_branch: string; language?: string | null; pushed_at?: string | null; html_url: string }>;
  return list.map((r) => ({
    full_name: r.full_name,
    private: r.private,
    default_branch: r.default_branch || "main",
    language: r.language ?? null,
    pushed_at: r.pushed_at ?? null,
    html_url: r.html_url,
  }));
}
