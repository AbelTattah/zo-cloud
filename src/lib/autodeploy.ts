import "server-only";
import { randomBytes } from "node:crypto";
import { ensureGithubWebhook, GithubApiError, githubRepoFullName } from "./github";
import { appUrl } from "./settings";

export function newWebhookSecret(): string {
  return randomBytes(32).toString("hex");
}

export async function githubWebhookUrl(): Promise<string> {
  return `${(await appUrl()).replace(/\/$/, "")}/api/webhooks/github`;
}

export async function installAutoDeployWebhook(input: {
  repoUrl: string;
  token: string | null;
  secret: string;
}): Promise<{ installed: boolean; id: number | null; error?: string }> {
  const fullName = githubRepoFullName(input.repoUrl);
  if (!fullName) return { installed: false, id: null, error: "Auto-deploy is available for GitHub repositories." };
  if (!input.token) return { installed: false, id: null, error: "Connect GitHub in Settings, then save again to install the webhook automatically." };
  try {
    const { id } = await ensureGithubWebhook(input.token, fullName, await githubWebhookUrl(), input.secret);
    return { installed: true, id };
  } catch (err) {
    if (err instanceof GithubApiError) {
      const hint = err.status === 403 || err.status === 404 ? " Your GitHub account needs admin access to this repository." : "";
      return { installed: false, id: null, error: `GitHub refused the webhook: ${err.message}.${hint}` };
    }
    return { installed: false, id: null, error: "Could not reach GitHub to install the webhook." };
  }
}
