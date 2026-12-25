import { NextResponse } from "next/server";
import { getApiContext } from "@/lib/api-auth";
import { decryptSecret } from "@/lib/crypto";
import { detectFramework } from "@/lib/detect";
import { fetchGithubJsonFile, fetchGithubRootEntries, GithubApiError, githubRepoFullName } from "@/lib/github";
import { isSameOrigin, jsonError, rateLimit, readJson } from "@/lib/http";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return jsonError("Bad origin", 403);
  const ctx = await getApiContext();
  if (!ctx) return jsonError("Sign in to continue", 401);
  if (!rateLimit(`detect:${ctx.user.id}`, 60, 10 * 60_000)) {
    return jsonError("Too many checks. Wait a minute and try again.", 429);
  }
  const body = await readJson<{ repoUrl?: string; branch?: string }>(req);
  if (!body) return jsonError("Invalid request");
  let repoUrl = (body.repoUrl ?? "").trim();
  const short = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(repoUrl);
  if (short) repoUrl = `https://github.com/${short[1]}/${short[2]}`;
  const fullName = githubRepoFullName(repoUrl);
  if (!fullName) {
    return NextResponse.json({ ok: false, error: "Auto-detect only works with GitHub repositories. Pick a preset below instead." });
  }
  const branch = (body.branch ?? "").trim() || "main";
  const token = decryptSecret(ctx.user.github_token);

  try {
    const entries = await fetchGithubRootEntries(token, fullName, branch);
    if (!entries || entries.length === 0) {
      return NextResponse.json({ ok: false, error: `Could not read ${fullName} on branch ${branch}. Check the branch name, or pick a preset below.` });
    }
    const files = entries.filter((e) => e.type === "file" || !e.type).map((e) => e.name);
    const packageJson = files.some((f) => f.toLowerCase() === "package.json") ? await fetchGithubJsonFile(token, fullName, "package.json", branch) : null;
    const detection = detectFramework(files, packageJson);
    return NextResponse.json({ ok: true, detection });
  } catch (err) {
    if (err instanceof GithubApiError && err.status === 401 && token) {
      return NextResponse.json({ ok: false, error: "Your GitHub connection expired. Reconnect GitHub in Settings, or pick a preset below." });
    }
    if (err instanceof GithubApiError && (err.status === 403 || err.status === 429)) {
      return NextResponse.json({ ok: false, error: "GitHub rate-limited the check. Pick a preset below instead." });
    }
    return NextResponse.json({ ok: false, error: "Could not inspect the repository. Pick a preset below instead." });
  }
}
