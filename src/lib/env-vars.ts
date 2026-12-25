export type EnvRow = { id: string; key: string; value: string; scope: string };

export interface EnvScopeOption {
  value: string;
  label: string;
  hint: string;
  isBuild: boolean;
}

export const ENV_SCOPES: EnvScopeOption[] = [
  { value: "runtime", label: "Runtime", hint: "Available while the app runs.", isBuild: false },
  { value: "build", label: "Build + runtime", hint: "Also available during the build.", isBuild: true },
];

export const DEFAULT_ENV_SCOPE = "runtime";

let rowSeq = 0;

export function newEnvRow(init: Partial<Omit<EnvRow, "id">> = {}): EnvRow {
  rowSeq += 1;
  return {
    id: `env-${Date.now().toString(36)}-${rowSeq}`,
    key: init.key ?? "",
    value: init.value ?? "",
    scope: init.scope ?? DEFAULT_ENV_SCOPE,
  };
}

export function scopeFromBuildTime(isBuild: boolean): string {
  return isBuild ? "build" : "runtime";
}

export function scopeIsBuild(scope: string): boolean {
  const found = ENV_SCOPES.find((s) => s.value === scope);
  return found ? found.isBuild : scope === "build";
}

export function scopeLabel(scope: string): string {
  const found = ENV_SCOPES.find((s) => s.value === scope);
  if (found) return found.label;
  // Unknown or future scopes stay readable instead of breaking the editor.
  return scope ? scope.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "Runtime";
}

export function envKeyError(key: string): string | null {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return "must start with a letter or underscore and use only letters, numbers and underscores";
  if (key.length > 100) return "is too long";
  return null;
}

export interface ParsedEnvText {
  rows: Array<{ key: string; value: string; scope: string }>;
  skipped: number;
}

export function parseEnvText(raw: string): ParsedEnvText {
  const rows: ParsedEnvText["rows"] = [];
  let skipped = 0;
  for (const line of raw.split(/\r?\n/)) {
    let trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    trimmed = trimmed.replace(/^export\s+/, "");
    const eq = trimmed.indexOf("=");
    if (eq < 1) {
      skipped += 1;
      continue;
    }
    let key = trimmed.slice(0, eq).trim();
    let scope = DEFAULT_ENV_SCOPE;
    const buildPrefix = /^(?:BUILD|BUILD_TIME|BUILD-TIME)\s*:\s*/i.exec(key);
    if (buildPrefix) {
      scope = "build";
      key = key.slice(buildPrefix[0].length).trim();
    }
    if (envKeyError(key)) {
      skipped += 1;
      continue;
    }
    let value = trimmed.slice(eq + 1).trim();
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') value = value.replace(/\\n/g, "\n").replace(/\\"/g, '"');
    }
    rows.push({ key, value, scope });
  }
  return { rows, skipped };
}

export function envRowsPayload(rows: EnvRow[]): { envs: Array<{ key: string; value: string; isBuild: boolean }>; error: string | null } {
  const envs: Array<{ key: string; value: string; isBuild: boolean }> = [];
  for (const row of rows) {
    const key = row.key.trim();
    if (!key) {
      if (row.value !== "") return { envs: [], error: "A variable has a value but no name. Add a name or clear the value." };
      continue;
    }
    const keyErr = envKeyError(key);
    if (keyErr) return { envs: [], error: `Variable name "${key}" ${keyErr}` };
    const item = { key, value: row.value, isBuild: scopeIsBuild(row.scope) };
    const existing = envs.findIndex((e) => e.key === key);
    if (existing >= 0) envs[existing] = item;
    else envs.push(item);
  }
  return { envs, error: null };
}
