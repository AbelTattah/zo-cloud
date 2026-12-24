import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { appUrl, getGithubOAuth } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") === "link" ? "link" : "login";
  const oauth = await getGithubOAuth();
  const base = await appUrl();
  if (!oauth) {
    return NextResponse.redirect(`${base}/login?error=github_not_configured`);
  }
  let userId = "";
  if (mode === "link") {
    const user = await getCurrentUser();
    if (!user) return NextResponse.redirect(`${base}/login`);
    userId = user.id;
  }
  const state = crypto.randomBytes(16).toString("hex");
  const jar = await cookies();
  jar.set("zo_gh_state", `${state}:${mode}:${userId}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", oauth.clientId);
  authorize.searchParams.set("redirect_uri", `${base}/api/auth/github/callback`);
  authorize.searchParams.set("scope", "read:user user:email repo");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("allow_signup", "true");
  return NextResponse.redirect(authorize.toString());
}
