export type BuildPack = "nixpacks" | "railpack" | "static" | "dockerfile";

export const BUILD_PACKS: Array<{ value: BuildPack; label: string; hint: string }> = [
  { value: "nixpacks", label: "Nixpacks (auto)", hint: "Detects Node, Python, PHP, Go, Ruby and more." },
  { value: "railpack", label: "Railpack (auto)", hint: "Next-generation buildpack with automatic language detection." },
  { value: "static", label: "Static site", hint: "Builds your frontend and serves the output as plain files." },
  { value: "dockerfile", label: "Dockerfile", hint: "Builds the Dockerfile in your repository." },
];

export const BUILD_PACK_VALUES: BuildPack[] = ["nixpacks", "railpack", "static", "dockerfile"];

export type PresetGroup = "sites" | "apps" | "containers";

export const PRESET_GROUPS: Array<{ id: PresetGroup; label: string }> = [
  { id: "sites", label: "Websites & frontends" },
  { id: "apps", label: "Backends & APIs" },
  { id: "containers", label: "Containers & anything else" },
];

export interface AppPreset {
  id: string;
  label: string;
  blurb: string;
  group: PresetGroup;
  buildPack: BuildPack;
  port: number;
  publishDirectory?: string;
  isSpa?: boolean;
  dockerfileLocation?: string;
}

export const APP_PRESETS: AppPreset[] = [
  {
    id: "nextjs",
    label: "Next.js",
    blurb: "SSR, SSG, API routes and the App or Pages Router.",
    group: "sites",
    buildPack: "railpack",
    port: 3000,
  },
  {
    id: "vite",
    label: "Vite / React / Vue SPA",
    blurb: "Single-page apps built with Vite, Vue CLI or Create React App.",
    group: "sites",
    buildPack: "static",
    port: 80,
    publishDirectory: "dist",
    isSpa: true,
  },
  {
    id: "astro",
    label: "Astro / Docusaurus / Eleventy",
    blurb: "Static docs, blogs and content sites.",
    group: "sites",
    buildPack: "static",
    port: 80,
    publishDirectory: "dist",
  },
  {
    id: "gatsby",
    label: "Gatsby",
    blurb: "Static sites and blogs built with Gatsby.",
    group: "sites",
    buildPack: "static",
    port: 80,
    publishDirectory: "public",
  },
  {
    id: "html",
    label: "Plain HTML website",
    blurb: "index.html and assets — no build step needed.",
    group: "sites",
    buildPack: "static",
    port: 80,
    publishDirectory: ".",
  },
  {
    id: "node",
    label: "Node.js / Express / NestJS",
    blurb: "APIs, workers and full-stack Node servers.",
    group: "apps",
    buildPack: "nixpacks",
    port: 3000,
  },
  {
    id: "python",
    label: "Python / Flask / FastAPI / Django",
    blurb: "Python web apps and APIs.",
    group: "apps",
    buildPack: "nixpacks",
    port: 8000,
  },
  {
    id: "php",
    label: "PHP / Laravel",
    blurb: "Laravel, Symfony and plain PHP apps.",
    group: "apps",
    buildPack: "nixpacks",
    port: 8000,
  },
  {
    id: "go",
    label: "Go",
    blurb: "Go web services and APIs.",
    group: "apps",
    buildPack: "nixpacks",
    port: 3000,
  },
  {
    id: "ruby",
    label: "Ruby / Rails",
    blurb: "Rails and Rack applications.",
    group: "apps",
    buildPack: "nixpacks",
    port: 3000,
  },
  {
    id: "dockerfile",
    label: "Dockerfile",
    blurb: "Bring your own Dockerfile — any language or runtime.",
    group: "containers",
    buildPack: "dockerfile",
    port: 3000,
    dockerfileLocation: "Dockerfile",
  },
  {
    id: "other",
    label: "Anything else",
    blurb: "Let Nixpacks detect the language and runtime automatically.",
    group: "containers",
    buildPack: "nixpacks",
    port: 3000,
  },
];

export const PRESET_MAP: Map<string, AppPreset> = new Map(APP_PRESETS.map((p) => [p.id, p]));
export const DEFAULT_PRESET_ID = "other";

export function presetLabel(id: string): string {
  return PRESET_MAP.get(id)?.label ?? "Custom";
}

export interface DeployConfig {
  framework: string;
  buildPack: BuildPack;
  port: string;
  rootDirectory: string;
  publishDirectory: string;
  isSpa: boolean;
  dockerfileLocation: string;
  installCommand: string;
  buildCommand: string;
  startCommand: string;
  healthCheckPath: string;
}

export function configFromPreset(presetId: string, prev?: Partial<DeployConfig>): DeployConfig {
  const p = PRESET_MAP.get(presetId) ?? PRESET_MAP.get(DEFAULT_PRESET_ID)!;
  return {
    framework: p.id,
    buildPack: p.buildPack,
    port: String(p.port),
    rootDirectory: prev?.rootDirectory ?? "",
    publishDirectory: p.publishDirectory ?? "",
    isSpa: Boolean(p.isSpa),
    dockerfileLocation: p.dockerfileLocation ?? "",
    installCommand: "",
    buildCommand: "",
    startCommand: "",
    healthCheckPath: prev?.healthCheckPath ?? "",
  };
}

export function defaultDeployConfig(): DeployConfig {
  return configFromPreset(DEFAULT_PRESET_ID);
}

export function isConfigCustomized(config: DeployConfig): boolean {
  const base = configFromPreset(config.framework);
  return (
    config.buildPack !== base.buildPack ||
    config.port !== base.port ||
    config.publishDirectory !== base.publishDirectory ||
    config.isSpa !== base.isSpa ||
    config.dockerfileLocation !== base.dockerfileLocation ||
    config.installCommand !== base.installCommand ||
    config.buildCommand !== base.buildCommand ||
    config.startCommand !== base.startCommand
  );
}

export interface ParsedAppConfig {
  framework: string;
  buildPack: BuildPack;
  port: number;
  rootDirectory: string | null;
  publishDirectory: string | null;
  isSpa: boolean;
  dockerfileLocation: string | null;
  installCommand: string | null;
  buildCommand: string | null;
  startCommand: string | null;
  healthCheckPath: string | null;
}

export type ParseConfigResult = { ok: true; value: ParsedAppConfig } | { ok: false; error: string };

function cleanCommand(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().slice(0, 500);
  return s || null;
}

function cleanRelPath(raw: unknown, allowDot: boolean): { ok: true; value: string | null } | { ok: false } {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false };
  let s = raw.trim();
  if (!s) return { ok: true, value: null };
  if (s.includes("\\") || /[\u0000-\u001f\u007f]/.test(s)) return { ok: false };
  if (s === "/" || s === "." || s === "./") return { ok: true, value: allowDot ? "." : null };
  s = s.replace(/^\.\//, "").replace(/\/+$/, "");
  if (!s || s.length > 200 || s.startsWith("/")) return { ok: false };
  const segments = s.split("/");
  if (segments.some((seg) => !seg || seg === "." || seg === ".." || !/^[A-Za-z0-9._~@+-]+$/.test(seg))) return { ok: false };
  return { ok: true, value: s };
}

export function parseAppConfig(input: {
  framework?: unknown;
  buildPack?: unknown;
  port?: unknown;
  rootDirectory?: unknown;
  publishDirectory?: unknown;
  isSpa?: unknown;
  dockerfileLocation?: unknown;
  installCommand?: unknown;
  buildCommand?: unknown;
  startCommand?: unknown;
  healthCheckPath?: unknown;
}): ParseConfigResult {
  const framework = typeof input.framework === "string" && PRESET_MAP.has(input.framework) ? input.framework : DEFAULT_PRESET_ID;
  const preset = PRESET_MAP.get(framework)!;

  let buildPack: BuildPack = preset.buildPack;
  if (input.buildPack !== undefined && input.buildPack !== null && input.buildPack !== "") {
    if (typeof input.buildPack !== "string" || !BUILD_PACK_VALUES.includes(input.buildPack as BuildPack)) {
      return { ok: false, error: "Unsupported build method" };
    }
    buildPack = input.buildPack as BuildPack;
  }

  const defaultPort = buildPack === "static" ? 80 : preset.port;
  const rawPort = input.port;
  const port = buildPack === "static" ? 80 : rawPort === undefined || rawPort === null || rawPort === "" ? defaultPort : Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: "Port must be a number between 1 and 65535" };
  }

  const root = cleanRelPath(input.rootDirectory, false);
  if (!root.ok) return { ok: false, error: "Root directory must be a relative folder path, e.g. apps/web" };

  const publish = cleanRelPath(input.publishDirectory, true);
  if (!publish.ok) return { ok: false, error: "Publish directory must be a relative folder path, e.g. dist" };

  const dockerfile = cleanRelPath(input.dockerfileLocation, false);
  if (!dockerfile.ok) return { ok: false, error: "Dockerfile path must be a relative file path, e.g. Dockerfile" };

  let healthCheckPath: string | null = null;
  if (typeof input.healthCheckPath === "string" && input.healthCheckPath.trim()) {
    healthCheckPath = input.healthCheckPath.trim();
    if (healthCheckPath.length > 200 || !/^\/[A-Za-z0-9/\-_.~%,;]+$/.test(healthCheckPath)) {
      return { ok: false, error: "Health check path must start with / and only use letters, numbers, / - _ . ~ % , ; (e.g. /api/health)" };
    }
  }

  return {
    ok: true,
    value: {
      framework,
      buildPack,
      port,
      rootDirectory: root.value,
      publishDirectory: buildPack === "static" ? publish.value : null,
      isSpa: buildPack === "static" && Boolean(input.isSpa),
      dockerfileLocation: buildPack === "dockerfile" ? dockerfile.value : null,
      installCommand: cleanCommand(input.installCommand),
      buildCommand: cleanCommand(input.buildCommand),
      startCommand: buildPack === "static" ? null : cleanCommand(input.startCommand),
      healthCheckPath: buildPack === "static" ? null : healthCheckPath,
    },
  };
}
