"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CopyField } from "@/components/CopyField";
import { DeployConfigFields } from "@/components/DeployConfigFields";
import { Spinner } from "@/components/Spinner";
import { APP_PRESETS, configFromPreset, isConfigCustomized, PRESET_GROUPS, type DeployConfig } from "@/lib/app-presets";

function payloadFor(c: DeployConfig) {
  const isStatic = c.buildPack === "static";
  return {
    framework: c.framework,
    buildPack: c.buildPack,
    port: c.port.trim() ? Number(c.port) : undefined,
    rootDirectory: c.rootDirectory.trim(),
    publishDirectory: isStatic ? c.publishDirectory.trim() : "",
    isSpa: isStatic && c.isSpa,
    dockerfileLocation: c.buildPack === "dockerfile" ? c.dockerfileLocation.trim() : "",
    installCommand: c.installCommand.trim(),
    buildCommand: c.buildCommand.trim(),
    startCommand: isStatic ? "" : c.startCommand.trim(),
    healthCheckPath: isStatic ? "" : c.healthCheckPath.trim(),
  };
}

export function DeploySettingsForm({
  appId,
  initial,
  branch,
  initialAutoDeploy,
  webhookUrl,
  webhookSecret,
  webhookInstalled,
  repoSettingsUrl,
}: {
  appId: string;
  initial: DeployConfig;
  branch: string;
  initialAutoDeploy: boolean;
  webhookUrl: string;
  webhookSecret: string | null;
  webhookInstalled: boolean;
  repoSettingsUrl: string | null;
}) {
  const router = useRouter();
  const [config, setConfig] = useState<DeployConfig>(initial);
  const [autoDeploy, setAutoDeploy] = useState(initialAutoDeploy);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const deployChanged = JSON.stringify(payloadFor(config)) !== JSON.stringify(payloadFor(initial));
  const autoDeployChanged = autoDeploy !== initialAutoDeploy;
  const dirty = deployChanged || autoDeployChanged;

  function patchConfig(patch: Partial<DeployConfig>) {
    setMsg(null);
    setConfig((c) => ({ ...c, ...patch }));
  }

  function choosePreset(id: string) {
    setMsg(null);
    setConfig((prev) => configFromPreset(id, prev));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/apps/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payloadFor(config), autoDeploy }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; note?: string };
      if (!res.ok) {
        setErr(data.error || "Could not save deployment settings");
        setPending(false);
        return;
      }
      setMsg(data.note || "Deployment settings saved.");
      router.refresh();
    } catch {
      setErr("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {err && (
        <div className="error-box" role="alert">
          {err}
        </div>
      )}
      {msg && (
        <div className="ok-box" role="status">
          {msg}
        </div>
      )}

      <div className="sm:max-w-sm">
        <label className="label" htmlFor="deploy-app-type">App type</label>
        <select id="deploy-app-type" className="select" value={config.framework} onChange={(e) => choosePreset(e.target.value)}>
          {PRESET_GROUPS.map((g) => (
            <optgroup key={g.id} label={g.label}>
              {APP_PRESETS.filter((p) => p.group === g.id).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="mt-1.5 text-[12px] text-[#5d657a]">
          Choosing a type fills in recommended build settings. Tweak anything below if your project needs it.
        </p>
      </div>

      <DeployConfigFields config={config} onChange={patchConfig} idPrefix="deploy" />

      <div className="border border-[#dfe2ea] bg-[#f8f9fb] p-3.5">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-[#ff6922]"
            checked={autoDeploy}
            onChange={(e) => {
              setMsg(null);
              setAutoDeploy(e.target.checked);
            }}
          />
          <span>
            <span className="block text-[13px] font-semibold text-[#07080c]">Auto-deploy on push</span>
            <span className="mt-0.5 block text-[12px] leading-relaxed text-[#5d657a]">
              Deploy automatically whenever commits are pushed to <span className="mono">{branch}</span>. Works with GitHub repositories.
            </span>
          </span>
        </label>
        {autoDeploy &&
          (webhookInstalled ? (
            <div className="ok-box mt-3 text-[12.5px]">
              Auto-deploy webhook is active on your GitHub repository — pushes to <span className="mono">{branch}</span> deploy automatically.
            </div>
          ) : (
            <div className="mt-3 space-y-2.5 border-t border-[#dfe2ea] pt-3">
              <p className="text-[12px] leading-relaxed text-[#3f4760]">
                Add this webhook in your GitHub repository (<strong>Settings → Webhooks → Add webhook</strong>) so pushes can trigger a deploy. Content type{" "}
                <span className="mono">application/json</span>, event: <strong>Just the push event</strong>.
              </p>
              <CopyField label="Payload URL" value={webhookUrl} />
              {webhookSecret ? (
                <CopyField label="Secret" value={webhookSecret} />
              ) : (
                <p className="text-[12px] text-[#5d657a]">Save to generate the webhook URL and secret.</p>
              )}
              {repoSettingsUrl && (
                <a href={repoSettingsUrl} target="_blank" rel="noreferrer" className="link text-[12.5px] font-semibold">
                  Open GitHub webhook settings ↗
                </a>
              )}
            </div>
          ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || !dirty} className="btn btn-primary">
          {pending ? (
            <>
              <Spinner /> Saving…
            </>
          ) : deployChanged ? (
            "Save & redeploy"
          ) : autoDeployChanged ? (
            "Save auto-deploy"
          ) : (
            "Save changes"
          )}
        </button>
        <span className="text-[12px] text-[#5d657a]">
          {!dirty
            ? "No changes to save."
            : deployChanged
              ? `${isConfigCustomized(config) ? "Custom settings — " : ""}Saving applies these settings and starts a new deployment.`
              : "Auto-deploy changes apply immediately without redeploying."}
        </span>
      </div>
    </form>
  );
}
