"use client";

import { BUILD_PACKS, type BuildPack, type DeployConfig } from "@/lib/app-presets";

export function DeployConfigFields({
  config,
  onChange,
  idPrefix,
}: {
  config: DeployConfig;
  onChange: (patch: Partial<DeployConfig>) => void;
  idPrefix: string;
}) {
  const isStatic = config.buildPack === "static";
  const isDocker = config.buildPack === "dockerfile";
  const isAuto = !isStatic && !isDocker;

  function changeBuildPack(next: BuildPack) {
    const patch: Partial<DeployConfig> = { buildPack: next };
    if (next === "static") {
      patch.port = "80";
      if (!config.publishDirectory) patch.publishDirectory = "dist";
    } else if (next === "dockerfile") {
      if (!config.port || config.port === "80") patch.port = "3000";
      if (!config.dockerfileLocation) patch.dockerfileLocation = "Dockerfile";
      patch.isSpa = false;
    } else {
      if (!config.port || config.port === "80") patch.port = "3000";
      patch.isSpa = false;
    }
    onChange(patch);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`${idPrefix}-build-pack`}>Build method</label>
          <select
            id={`${idPrefix}-build-pack`}
            className="select"
            value={config.buildPack}
            onChange={(e) => changeBuildPack(e.target.value as BuildPack)}
          >
            {BUILD_PACKS.map((bp) => (
              <option key={bp.value} value={bp.value}>
                {bp.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[12px] text-[#5d657a]">{BUILD_PACKS.find((b) => b.value === config.buildPack)?.hint}</p>
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-port`}>Port</label>
          <input
            id={`${idPrefix}-port`}
            className="input"
            inputMode="numeric"
            value={isStatic ? "80" : config.port}
            disabled={isStatic}
            onChange={(e) => onChange({ port: e.target.value.replace(/[^0-9]/g, "").slice(0, 5) })}
            placeholder={isStatic ? "80" : "3000"}
          />
          <p className="mt-1.5 text-[12px] text-[#5d657a]">
            {isStatic ? "Static sites are served on port 80." : "The port your app listens on inside the container."}
          </p>
        </div>
        <div className={isStatic || isDocker ? "" : "sm:col-span-2"}>
          <label className="label" htmlFor={`${idPrefix}-root`}>Root directory (optional)</label>
          <input
            id={`${idPrefix}-root`}
            className="input mono text-[13px]"
            value={config.rootDirectory}
            onChange={(e) => onChange({ rootDirectory: e.target.value })}
            placeholder="/"
          />
          <p className="mt-1.5 text-[12px] text-[#5d657a]">For monorepos, point to the app folder, e.g. <span className="mono">apps/web</span>.</p>
        </div>
        {isStatic && (
          <div>
            <label className="label" htmlFor={`${idPrefix}-publish`}>Publish directory</label>
            <input
              id={`${idPrefix}-publish`}
              className="input mono text-[13px]"
              value={config.publishDirectory}
              onChange={(e) => onChange({ publishDirectory: e.target.value })}
              placeholder="dist"
            />
            <p className="mt-1.5 text-[12px] text-[#5d657a]">Folder containing <span className="mono">index.html</span> after the build, e.g. <span className="mono">dist</span>, <span className="mono">build</span> or <span className="mono">out</span>.</p>
          </div>
        )}
        {isDocker && (
          <div>
            <label className="label" htmlFor={`${idPrefix}-dockerfile`}>Dockerfile path</label>
            <input
              id={`${idPrefix}-dockerfile`}
              className="input mono text-[13px]"
              value={config.dockerfileLocation}
              onChange={(e) => onChange({ dockerfileLocation: e.target.value })}
              placeholder="Dockerfile"
            />
            <p className="mt-1.5 text-[12px] text-[#5d657a]">Relative to the root directory.</p>
          </div>
        )}
      </div>

      {isStatic && (
        <label className="flex cursor-pointer items-start gap-2.5 border border-[#dfe2ea] bg-white px-3 py-2.5">
          <input
            type="checkbox"
            checked={config.isSpa}
            onChange={(e) => onChange({ isSpa: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-[#ff6922]"
          />
          <span className="text-[13px]">
            <span className="block font-semibold text-[#07080c]">Single-page app (SPA)</span>
            <span className="text-[12px] text-[#5d657a]">Send every route to index.html so client-side routes survive a page refresh.</span>
          </span>
        </label>
      )}

      {isAuto && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor={`${idPrefix}-install`}>Install command</label>
            <input
              id={`${idPrefix}-install`}
              className="input mono text-[13px]"
              value={config.installCommand}
              onChange={(e) => onChange({ installCommand: e.target.value })}
              placeholder="npm ci"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${idPrefix}-build`}>Build command</label>
            <input
              id={`${idPrefix}-build`}
              className="input mono text-[13px]"
              value={config.buildCommand}
              onChange={(e) => onChange({ buildCommand: e.target.value })}
              placeholder="npm run build"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${idPrefix}-start`}>Start command</label>
            <input
              id={`${idPrefix}-start`}
              className="input mono text-[13px]"
              value={config.startCommand}
              onChange={(e) => onChange({ startCommand: e.target.value })}
              placeholder="npm start"
            />
          </div>
          <p className="text-[12px] text-[#5d657a] sm:col-span-3">Leave blank to let the build method detect them automatically.</p>
        </div>
      )}

      {isStatic && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`${idPrefix}-install`}>Install command (optional)</label>
            <input
              id={`${idPrefix}-install`}
              className="input mono text-[13px]"
              value={config.installCommand}
              onChange={(e) => onChange({ installCommand: e.target.value })}
              placeholder="npm ci"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${idPrefix}-build`}>Build command (optional)</label>
            <input
              id={`${idPrefix}-build`}
              className="input mono text-[13px]"
              value={config.buildCommand}
              onChange={(e) => onChange({ buildCommand: e.target.value })}
              placeholder="npm run build"
            />
          </div>
          <p className="text-[12px] text-[#5d657a] sm:col-span-2">Plain HTML sites don&apos;t need either. For npm-based sites, leave blank if the build method detects them.</p>
        </div>
      )}

      {!isStatic && (
        <div className="sm:max-w-xs">
          <label className="label" htmlFor={`${idPrefix}-health`}>Health check path (optional)</label>
          <input
            id={`${idPrefix}-health`}
            className="input mono text-[13px]"
            value={config.healthCheckPath}
            onChange={(e) => onChange({ healthCheckPath: e.target.value })}
            placeholder="/api/health"
          />
          <p className="mt-1.5 text-[12px] text-[#5d657a]">If set, we check this path after deploy and restart unhealthy containers.</p>
        </div>
      )}
    </div>
  );
}
