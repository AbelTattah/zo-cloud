"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DeployConfigFields } from "@/components/DeployConfigFields";
import { EnvVarsEditor } from "@/components/EnvVarsEditor";
import { Spinner } from "@/components/Spinner";
import { envRowsPayload, type EnvRow } from "@/lib/env-vars";
import {
  APP_PRESETS,
  BUILD_PACKS,
  configFromPreset,
  defaultDeployConfig,
  isConfigCustomized,
  PRESET_GROUPS,
  PRESET_MAP,
  presetLabel,
  type DeployConfig,
} from "@/lib/app-presets";

export type RepoOption = { fullName: string; defaultBranch: string; private: boolean };

type DetectionPayload = {
  framework: string;
  reason: string;
  overrides?: { publishDirectory?: string; isSpa?: boolean };
  notes?: string[];
};

function repoToName(repo: string): string {
  const base = repo.replace(/\.git$/i, "").split("/").filter(Boolean).pop() ?? "";
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}

function githubShortFromUrl(url: string): string | null {
  const m = /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

export function NewAppForm({ repos, baseDomain }: { repos: RepoOption[]; baseDomain: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"repo" | "manual">(repos.length ? "repo" : "manual");
  const [selected, setSelected] = useState<string>(repos[0]?.fullName || "");
  const [branch, setBranch] = useState<string>(repos[0]?.defaultBranch || "main");
  const [manualUrl, setManualUrl] = useState("");
  const [manualBranch, setManualBranch] = useState("main");
  const [name, setName] = useState("");
  const [config, setConfig] = useState<DeployConfig>(() => defaultDeployConfig());
  const [autoDeploy, setAutoDeploy] = useState(false);
  const [envRows, setEnvRows] = useState<EnvRow[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<{ label: string; reason: string; notes: string[] } | null>(null);
  const [detectNote, setDetectNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const nameTouched = useRef(false);
  const manualPreset = useRef(false);
  const detectSeq = useRef(0);
  const lastAutoKey = useRef("");

  const repo = repos.find((r) => r.fullName === selected);

  function patchConfig(patch: Partial<DeployConfig>) {
    setConfig((c) => ({ ...c, ...patch }));
  }

  function choosePreset(id: string) {
    manualPreset.current = true;
    setConfig((prev) => configFromPreset(id, prev));
  }

  async function runDetect(repoUrl: string, br: string, force = false) {
    if (!repoUrl) return;
    const key = `${repoUrl}#${br}`;
    if (!force && lastAutoKey.current === key) return;
    lastAutoKey.current = key;
    const seq = ++detectSeq.current;
    setDetecting(true);
    setDetectNote(null);
    try {
      const res = await fetch("/api/github/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl, branch: br }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; detection?: DetectionPayload | null };
      if (seq !== detectSeq.current) return;
      if (data.ok && data.detection) {
        const det = data.detection;
        setDetection({ label: presetLabel(det.framework), reason: det.reason, notes: det.notes ?? [] });
        if (!manualPreset.current) {
          setConfig((prev) => {
            const next = configFromPreset(det.framework, prev);
            const ov = det.overrides ?? {};
            return {
              ...next,
              ...(ov.publishDirectory !== undefined ? { publishDirectory: ov.publishDirectory } : {}),
              ...(ov.isSpa !== undefined ? { isSpa: ov.isSpa } : {}),
            };
          });
        }
      } else {
        setDetection(null);
        if (force) setDetectNote(data.error || "Couldn't recognise this repository — pick the app type below.");
      }
    } catch {
      if (seq === detectSeq.current && force) setDetectNote("Could not reach the auto-detect service. Pick the app type below.");
    } finally {
      if (seq === detectSeq.current) setDetecting(false);
    }
  }

  useEffect(() => {
    if (mode === "repo" && selected) {
      const r = repos.find((x) => x.fullName === selected);
      if (r) {
        if (!nameTouched.current) setName(repoToName(r.fullName));
        void runDetect(`https://github.com/${r.fullName}.git`, r.defaultBranch);
      }
    }
    // Run once for the initially selected repository.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selectRepo(fullName: string) {
    setSelected(fullName);
    const r = repos.find((x) => x.fullName === fullName);
    if (r) setBranch(r.defaultBranch);
    if (!nameTouched.current) setName(repoToName(fullName));
    manualPreset.current = false;
    setDetection(null);
    setDetectNote(null);
    lastAutoKey.current = "";
    if (r) void runDetect(`https://github.com/${fullName}.git`, r.defaultBranch);
  }

  function switchMode(next: "repo" | "manual") {
    setMode(next);
    setDetection(null);
    setDetectNote(null);
  }

  function handleManualUrlBlur() {
    const short = githubShortFromUrl(manualUrl);
    if (short && !nameTouched.current) setName(repoToName(short));
    if (short) {
      manualPreset.current = false;
      void runDetect(manualUrl.trim(), manualBranch || "main");
    }
  }

  const detectTarget =
    mode === "repo"
      ? selected
        ? { url: `https://github.com/${selected}.git`, branch: branch || repo?.defaultBranch || "main" }
        : null
      : githubShortFromUrl(manualUrl)
        ? { url: manualUrl.trim(), branch: manualBranch || "main" }
        : null;

  function runManualDetect() {
    if (!detectTarget) return;
    const short = githubShortFromUrl(detectTarget.url);
    if (short && !nameTouched.current) setName(repoToName(short));
    manualPreset.current = false;
    void runDetect(detectTarget.url, detectTarget.branch, true);
  }

  const isStatic = config.buildPack === "static";
  const branchPreview = mode === "repo" ? branch.trim() || repo?.defaultBranch || "main" : manualBranch.trim() || "main";
  const preset = PRESET_MAP.get(config.framework);
  const packLabel = BUILD_PACKS.find((b) => b.value === config.buildPack)?.label ?? config.buildPack;
  const previewSlug = (name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "your-app") + "-xxxx";
  const staticDir = config.publishDirectory || ".";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    const { envs, error: envError } = envRowsPayload(envRows);
    if (envError) {
      setErr(envError);
      setPending(false);
      return;
    }

    const appName = name.trim();
    if (!appName) {
      setErr("Give your app a name");
      setPending(false);
      return;
    }
    let repoUrl: string;
    let useBranch: string;
    if (mode === "repo") {
      if (!selected) {
        setErr("Pick a repository");
        setPending(false);
        return;
      }
      repoUrl = `https://github.com/${selected}.git`;
      useBranch = branch.trim() || repo?.defaultBranch || "main";
    } else {
      repoUrl = manualUrl.trim();
      if (!repoUrl) {
        setErr("Paste your repository URL, or connect GitHub in Settings to pick a repository.");
        setPending(false);
        return;
      }
      useBranch = manualBranch.trim() || "main";
    }

    const payload = {
      name: appName,
      repoUrl,
      branch: useBranch,
      framework: config.framework,
      buildPack: config.buildPack,
      port: config.port.trim() ? Number(config.port) : undefined,
      rootDirectory: config.rootDirectory.trim() || undefined,
      publishDirectory: isStatic ? config.publishDirectory.trim() || undefined : undefined,
      isSpa: isStatic && config.isSpa,
      dockerfileLocation: config.buildPack === "dockerfile" ? config.dockerfileLocation.trim() || undefined : undefined,
      installCommand: config.installCommand.trim() || undefined,
      buildCommand: config.buildCommand.trim() || undefined,
      startCommand: isStatic ? undefined : config.startCommand.trim() || undefined,
      healthCheckPath: isStatic ? undefined : config.healthCheckPath.trim() || undefined,
      autoDeploy,
      envs: envs.length ? envs : undefined,
    };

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

  const customized = isConfigCustomized(config);

  return (
    <form onSubmit={submit} className="space-y-6">
      {err && (
        <div className="error-box" role="alert">
          {err}
        </div>
      )}

      <div>
        <label className="label" htmlFor="app-name">App name</label>
        <input
          id="app-name"
          name="name"
          required
          className="input"
          placeholder="my-shop"
          value={name}
          onChange={(e) => {
            nameTouched.current = true;
            setName(e.target.value);
          }}
        />
        <p className="mt-1.5 text-[12px] text-[#5d657a]">
          Used for your URL: <span className="mono">https://{previewSlug}.{baseDomain}</span>
        </p>
      </div>

      <div>
        <span className="label">Source code</span>
        {repos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => switchMode("repo")} className={`btn btn-sm ${mode === "repo" ? "btn-primary" : ""}`}>
              My GitHub repositories
            </button>
            <button type="button" onClick={() => switchMode("manual")} className={`btn btn-sm ${mode === "manual" ? "btn-primary" : ""}`}>
              Paste a URL
            </button>
          </div>
        )}
        {mode === "repo" ? (
          <div className="mt-3 space-y-3">
            <select className="select" value={selected} onChange={(e) => selectRepo(e.target.value)} aria-label="Repository">
              {repos.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName}
                  {r.private ? " (private)" : ""}
                </option>
              ))}
            </select>
            <div>
              <label className="label" htmlFor="app-branch-repo">Branch</label>
              <input
                id="app-branch-repo"
                className="input"
                value={branch}
                onChange={(e) => {
                  setBranch(e.target.value);
                  lastAutoKey.current = "";
                }}
                onBlur={() => {
                  if (selected) void runDetect(`https://github.com/${selected}.git`, branch || repo?.defaultBranch || "main");
                }}
                placeholder="main"
              />
            </div>
            <p className="text-[12px] text-[#5d657a]">
              {repo?.private
                ? "Private repository: Tattah Cloud adds a read-only deploy key automatically. Your GitHub account needs admin access to this repo."
                : "Public repositories build straight from GitHub. Private ones work too — Tattah Cloud adds a read-only deploy key automatically."}
            </p>
          </div>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="app-repo-url">Repository URL</label>
              <input
                id="app-repo-url"
                name="repoUrl"
                className="input mono text-[13px]"
                placeholder="https://github.com/you/your-app.git"
                value={manualUrl}
                onChange={(e) => {
                  setManualUrl(e.target.value);
                  lastAutoKey.current = "";
                }}
                onBlur={handleManualUrlBlur}
              />
            </div>
            <div>
              <label className="label" htmlFor="app-branch">Branch</label>
              <input
                id="app-branch"
                name="branch"
                className="input"
                placeholder="main"
                value={manualBranch}
                onChange={(e) => {
                  setManualBranch(e.target.value);
                  lastAutoKey.current = "";
                }}
              />
            </div>
            <p className="text-[12px] text-[#5d657a] sm:col-span-3">
              GitHub, GitLab, Bitbucket and any HTTPS Git host work. For a private GitHub repo, connect GitHub in Settings first so we can add a read-only deploy key.
            </p>
          </div>
        )}
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <span className="label mb-0">What are you deploying?</span>
          {detectTarget && (
            <button
              type="button"
              onClick={runManualDetect}
              disabled={detecting}
              className="text-[12px] font-semibold text-[#c2410c] hover:underline disabled:opacity-50"
            >
              {detecting ? "Detecting…" : "Auto-detect from repo"}
            </button>
          )}
        </div>

        {detection && (
          <div className="ok-box mt-2 text-[12.5px]">
            <span className="font-semibold">Detected {detection.label}</span> — {detection.reason}.{" "}
            {manualPreset.current ? "Preset kept as you chose." : "Sensible defaults applied; change anything below."}
            {detection.notes.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px]">
                {detection.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {!detection && detectNote && <p className="mt-2 text-[12px] text-[#5d657a]">{detectNote}</p>}

        <div className="mt-3 space-y-3">
          {PRESET_GROUPS.map((group) => (
            <div key={group.id}>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5d657a]">{group.label}</div>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                {APP_PRESETS.filter((p) => p.group === group.id).map((p) => {
                  const active = config.framework === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => choosePreset(p.id)}
                      aria-pressed={active}
                      className={`border px-3 py-2.5 text-left transition-colors ${
                        active ? "border-[#ff6922] bg-[#fff7f2] shadow-[inset_3px_0_0_#ff6922]" : "border-[#dfe2ea] bg-white hover:border-[#07080c]"
                      }`}
                    >
                      <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-[#07080c]">
                        {p.label}
                        {active && <span className="badge badge-orange">Selected</span>}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] leading-snug text-[#5d657a]">{p.blurb}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Environment variables (optional)</span>
        <p className="mb-3 text-[12px] text-[#5d657a]">
          Add keys and values now, or paste a .env file. Runtime variables are available while the app runs; Build + runtime variables are also available during the build. You can change these any time after creation.
        </p>
        <EnvVarsEditor rows={envRows} onChange={setEnvRows} idPrefix="new-app-env" />
      </div>

      <label className="flex cursor-pointer items-start gap-3 border border-[#dfe2ea] bg-[#f8f9fb] p-3.5">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-[#ff6922]"
          checked={autoDeploy}
          onChange={(e) => setAutoDeploy(e.target.checked)}
        />
        <span>
          <span className="block text-[13px] font-semibold text-[#07080c]">Auto-deploy on push</span>
          <span className="mt-0.5 block text-[12px] leading-relaxed text-[#5d657a]">
            Every push to <span className="mono">{branchPreview}</span> triggers a new deployment. We&apos;ll try to add the GitHub webhook automatically; you can also set it up on the app page after creation.
          </span>
        </span>
      </label>

      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="flex w-full items-center justify-between gap-3 border border-[#dfe2ea] bg-[#f8f9fb] px-3 py-2.5 text-left"
        >
          <span>
            <span className="flex items-center gap-2 text-[13px] font-semibold text-[#07080c]">
              Advanced settings
              {customized && <span className="badge">Customised</span>}
            </span>
            <span className="mt-0.5 block text-[12px] text-[#5d657a]">Build method, port, directories, commands and health check.</span>
          </span>
          <span className="shrink-0 text-[12px] font-semibold text-[#c2410c]">{showAdvanced ? "Hide" : "Show"}</span>
        </button>
        {showAdvanced && (
          <div className="space-y-4 border border-t-0 border-[#dfe2ea] p-4">
            <DeployConfigFields config={config} onChange={patchConfig} idPrefix="new-app" />
          </div>
        )}
      </div>

      <div className="border border-[#dfe2ea] border-l-4 border-l-[#ff6922] bg-[#f8f9fb] px-3 py-2.5 text-[12.5px] text-[#3f4760]">
        <span className="font-semibold text-[#07080c]">{preset?.label ?? "Custom"}.</span>{" "}
        {isStatic
          ? `Builds with ${packLabel} and serves ${staticDir}${config.isSpa ? " as a single-page app" : ""}.`
          : `Builds with ${packLabel}, listens on port ${config.port || "—"}${config.healthCheckPath ? ` and checks ${config.healthCheckPath}` : ""}.`}{" "}
        Environment variables, build settings, domains and logs stay editable after creation.
      </div>

      <button type="submit" disabled={pending || detecting} className="btn btn-primary btn-lg">
        {pending ? (
          <>
            <Spinner /> Creating app…
          </>
        ) : (
          "Create app & deploy"
        )}
      </button>
    </form>
  );
}
