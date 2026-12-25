"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DeployConfigFields } from "@/components/DeployConfigFields";
import { Spinner } from "@/components/Spinner";
import { APP_PRESETS, configFromPreset, isConfigCustomized, PRESET_GROUPS, type DeployConfig } from "@/lib/app-presets";

export function DeploySettingsForm({ appId, initial }: { appId: string; initial: DeployConfig }) {
  const router = useRouter();
  const [config, setConfig] = useState<DeployConfig>(initial);
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const isStatic = config.buildPack === "static";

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
        body: JSON.stringify({
          framework: config.framework,
          buildPack: config.buildPack,
          port: config.port.trim() ? Number(config.port) : undefined,
          rootDirectory: config.rootDirectory.trim(),
          publishDirectory: isStatic ? config.publishDirectory.trim() : "",
          isSpa: isStatic && config.isSpa,
          dockerfileLocation: config.buildPack === "dockerfile" ? config.dockerfileLocation.trim() : "",
          installCommand: config.installCommand.trim(),
          buildCommand: config.buildCommand.trim(),
          startCommand: isStatic ? "" : config.startCommand.trim(),
          healthCheckPath: isStatic ? "" : config.healthCheckPath.trim(),
        }),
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

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? (
            <>
              <Spinner /> Saving…
            </>
          ) : (
            "Save & redeploy"
          )}
        </button>
        <span className="text-[12px] text-[#5d657a]">
          {isConfigCustomized(config) ? "Custom settings — " : ""}Saving applies these settings and starts a new deployment.
        </span>
      </div>
    </form>
  );
}
