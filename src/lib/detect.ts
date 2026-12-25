export interface DetectionResult {
  framework: string;
  reason: string;
  overrides?: { publishDirectory?: string; isSpa?: boolean };
  notes: string[];
}

export function detectFramework(files: string[], packageJson: unknown | null): DetectionResult | null {
  const lower = new Set(files.map((f) => f.toLowerCase()));
  const notes: string[] = [];
  const hasDockerfile = lower.has("dockerfile") || lower.has("docker/dockerfile");
  if (hasDockerfile) notes.push("A Dockerfile was found — pick “Dockerfile” as the app type if you prefer building with it.");
  if (lower.has("turbo.json") || lower.has("pnpm-workspace.yaml") || lower.has("lerna.json") || lower.has("nx.json")) {
    notes.push("Monorepo files detected — set the Root directory in Advanced settings to the folder your app lives in.");
  }

  const hasPackageJson = lower.has("package.json");
  if (hasPackageJson && packageJson && typeof packageJson === "object") {
    const pkg = packageJson as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    const has = (...names: string[]) => names.some((n) => Boolean(deps[n]));

    if (has("next")) return { framework: "nextjs", reason: "package.json depends on Next.js", notes };
    if (has("gatsby")) return { framework: "gatsby", reason: "package.json depends on Gatsby", notes };
    if (has("astro")) return { framework: "astro", reason: "package.json depends on Astro", notes };
    if (has("@sveltejs/kit")) return { framework: "node", reason: "package.json depends on SvelteKit", notes };
    if (has("vite")) return { framework: "vite", reason: "package.json depends on Vite", notes };
    if (has("react-scripts")) {
      return {
        framework: "vite",
        reason: "package.json uses Create React App",
        overrides: { publishDirectory: "build", isSpa: true },
        notes,
      };
    }
    if (has("@angular/cli")) {
      return {
        framework: "vite",
        reason: "package.json uses Angular",
        overrides: { publishDirectory: "dist", isSpa: true },
        notes: [...notes, "Angular writes to dist/<project>/browser — check Advanced settings and update Publish directory if needed."],
      };
    }
    if (has("@vue/cli-service")) return { framework: "vite", reason: "package.json uses Vue CLI", notes };
    if (has("express", "fastify", "koa", "hono", "@nestjs/core")) {
      return { framework: "node", reason: "package.json uses a Node.js server framework", notes };
    }
    return { framework: "node", reason: "package.json found — Node.js app", notes };
  }
  if (hasPackageJson) return { framework: "node", reason: "package.json found — Node.js app", notes };

  if (lower.has("manage.py") || lower.has("requirements.txt") || lower.has("pyproject.toml") || lower.has("pipfile")) {
    return { framework: "python", reason: "Python project files found", notes };
  }
  if (lower.has("artisan") || lower.has("composer.json") || lower.has("index.php")) {
    return { framework: "php", reason: "PHP project files found", notes };
  }
  if (lower.has("go.mod")) return { framework: "go", reason: "go.mod found", notes };
  if (lower.has("gemfile")) return { framework: "ruby", reason: "Gemfile found", notes };
  if (lower.has("index.html")) return { framework: "html", reason: "index.html found at the repository root", notes };
  if (hasDockerfile) return { framework: "dockerfile", reason: "Dockerfile found", notes: [] };
  return null;
}
