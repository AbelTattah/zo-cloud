"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/Spinner";

export type RepoOption = { fullName: string; defaultBranch: string; private: boolean };

export function NewAppForm({ repos }: { repos: RepoOption[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"manual" | "repo">(repos.length ? "repo" : "manual");
  const [selected, setSelected] = useState<string>(repos[0]?.fullName || "");
  const [branch, setBranch] = useState<string>(repos[0]?.defaultBranch || "main");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const repo = repos.find((r) => r.fullName === selected);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    const fd = new FormData(e.currentTarget);
    const envRaw = String(fd.get("envText") || "");
    const envs: Array<{ key: string; value: string; isBuild: boolean }> = [];
    for (const line of envRaw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 1) continue;
      let key = trimmed.slice(0, eq).trim();
      let isBuild = false;
      if (key.startsWith("BUILD:")) {
        isBuild = true;
        key = key.slice(6).trim();
      }
      envs.push({ key, value: trimmed.slice(eq + 1), isBuild });
    }
    const payload: Record<string, unknown> = {
      name: fd.get("name"),
      buildPack: fd.get("buildPack"),
      port: fd.get("port") || undefined,
      rootDirectory: fd.get("rootDirectory") || undefined,
      buildCommand: fd.get("buildCommand") || undefined,
      startCommand: fd.get("startCommand") || undefined,
      envs: envs.length ? envs : undefined,
    };
    if (mode === "repo") {
      if (!selected) {
        setErr("Pick a repository");
        setPending(false);
        return;
      }
      payload.repoUrl = `https://github.com/${selected}.git`;
      payload.branch = branch || repo?.defaultBranch || "main";
    } else {
      payload.repoUrl = fd.get("repoUrl");
      payload.branch = fd.get("branch") || "main";
    }
    try {
      const res = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirect?: string };
      if (!res.ok) {
        setErr(data.error || "Could not create app");
        setPending(false);
        return;
      }
      router.replace(data.redirect || "/dashboard");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {err && <div className="error-box" role="alert">{err}</div>}

      <div>
        <label className="label" htmlFor="app-name">App name</label>
        <input id="app-name" name="name" required className="input" placeholder="my-shop" />
        <p className="mt-1.5 text-[12px] text-[#5d657a]">Used for the subdomain. Lowercase letters, numbers and dashes.</p>
      </div>

      <div>
        <span className="label">Repository</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => setMode("repo")} disabled={!repos.length} className={`btn btn-sm ${mode === "repo" ? "btn-primary" : ""}`}>
            Pick from GitHub
          </button>
          <button type="button" onClick={() => setMode("manual")} className={`btn btn-sm ${mode === "manual" ? "btn-primary" : ""}`}>
            Paste URL
          </button>
        </div>
        {mode === "repo" ? (
          <div className="mt-3 space-y-3">
            <select
              className="select"
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                const r = repos.find((x) => x.fullName === e.target.value);
                if (r) setBranch(r.defaultBranch);
              }}
            >
              {repos.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName} {r.private ? "(private)" : ""}
                </option>
              ))}
            </select>
            <div>
              <label className="label" htmlFor="app-branch-repo">Branch</label>
              <input id="app-branch-repo" className="input" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="main" />
            </div>
          </div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <input name="repoUrl" className="input mono text-[13px]" placeholder="https://github.com/you/your-app.git" />
            </div>
            <div>
              <label className="label" htmlFor="app-branch">Branch</label>
              <input id="app-branch" name="branch" className="input" placeholder="main" />
            </div>
          </div>
        )}
        {mode === "repo" ? (
          <p className="mt-2 text-[12px] text-[#5d657a]">
            {repo?.private
              ? "Private repository: Tattah Cloud adds a read-only deploy key automatically. Your GitHub account needs admin access to this repo."
              : "Private GitHub repositories work too — Tattah Cloud adds a read-only deploy key automatically."}
          </p>
        ) : (
          <p className="mt-2 text-[12px] text-[#5d657a]">
            Deploying a private GitHub repo? Connect GitHub in Settings first — we add a read-only deploy key automatically.
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="app-pack">Build pack</label>
          <select id="app-pack" name="buildPack" defaultValue="nixpacks" className="select">
            <option value="nixpacks">Nixpacks (auto)</option>
            <option value="railpack">Railpack (auto)</option>
            <option value="static">Static site</option>
            <option value="dockerfile">Dockerfile</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="app-port">Port</label>
          <input id="app-port" name="port" type="number" min={1} max={65535} className="input" placeholder="3000" />
        </div>
        <div>
          <label className="label" htmlFor="app-root">Root directory</label>
          <input id="app-root" name="rootDirectory" className="input" placeholder="/" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="app-build-cmd">Build command (optional)</label>
          <input id="app-build-cmd" name="buildCommand" className="input mono text-[13px]" placeholder="npm run build" />
        </div>
        <div>
          <label className="label" htmlFor="app-start-cmd">Start command (optional)</label>
          <input id="app-start-cmd" name="startCommand" className="input mono text-[13px]" placeholder="npm run start" />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="app-env">Environment variables (optional)</label>
        <textarea
          id="app-env"
          name="envText"
          rows={4}
          className="textarea mono text-[13px]"
          placeholder={"DATABASE_URL=postgres://...\nBUILD: NEXT_PUBLIC_API_URL=https://api.example.com"}
        />
        <p className="mt-1.5 text-[12px] text-[#5d657a]">One KEY=VALUE per line. Prefix with <span className="mono">BUILD:</span> for build-time variables.</p>
      </div>

      <button type="submit" disabled={pending} className="btn btn-primary btn-lg">
        {pending ? (<><Spinner /> Creating app…</>) : "Create app & deploy"}
      </button>
    </form>
  );
}
