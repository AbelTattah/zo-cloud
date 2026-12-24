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
