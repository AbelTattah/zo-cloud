import type { ReactNode } from "react";
import Link from "next/link";
import { APP_PRESETS, BUILD_PACKS } from "@/lib/app-presets";
import { PAID_PLANS, PLANS } from "@/lib/plans";

export interface DocPageContent {
  title: string;
  description: string;
  body: ReactNode;
}

function P({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[14.5px] leading-relaxed text-[#3f4760]">{children}</p>;
}

function H2({ children }: { children: ReactNode }) {
  return <h2 className="mt-9 border-t border-[#e9ebf1] pt-7 font-display text-[21px] font-bold tracking-[-0.02em] text-[#07080c]">{children}</h2>;
}

function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 font-display text-[16px] font-bold text-[#07080c]">{children}</h3>;
}

function UL({ children }: { children: ReactNode }) {
  return <ul className="mt-3 space-y-2 text-[14.5px] leading-relaxed text-[#3f4760]">{children}</ul>;
}

function LI({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-[9px] h-1.5 w-1.5 shrink-0 bg-[#ff6922]" />
      <span>{children}</span>
    </li>
  );
}

function OL({ children }: { children: ReactNode }) {
  return <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14.5px] leading-relaxed text-[#3f4760] marker:font-bold marker:text-[#c2410c]">{children}</ol>;
}

function Code({ children }: { children: ReactNode }) {
  return <code className="mono border border-[#dfe2ea] bg-[#f4f5f8] px-1.5 py-0.5 text-[12.5px] text-[#0c1530]">{children}</code>;
}

function Pre({ children, label }: { children: string; label?: string }) {
  return (
    <div className="mt-3 overflow-hidden border border-[#dfe2ea]">
      {label && <div className="border-b border-[#1c2230] bg-[#0c1530] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-white/60">{label}</div>}
      <pre className="mono overflow-x-auto bg-[#07080c] p-4 text-[12.5px] leading-relaxed text-[#f4f6fb]">{children}</pre>
    </div>
  );
}

function Note({ tone = "info", children }: { tone?: "info" | "tip" | "warn"; children: ReactNode }) {
  const cls = tone === "warn" ? "warn-box" : tone === "tip" ? "ok-box" : "info-box";
  return (
    <div className={`${cls} mt-4 text-[13.5px]`}>
      {children}
    </div>
  );
}

function A({ href, children }: { href: string; children: ReactNode }) {
  const cls = "font-semibold text-[#c2410c] underline decoration-[#ffb38f] decoration-2 underline-offset-2 hover:text-[#07080c]";
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={cls}>
      {children}
    </a>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="mt-4 overflow-x-auto border border-[#dfe2ea]">
      <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-[#dfe2ea] bg-[#f4f5f8]">
            {head.map((h) => (
              <th key={h} className="px-3 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#5d657a]">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-[#e9ebf1] last:border-b-0">
              {row.map((cell, j) => (
                <td key={j} className="px-3 py-2.5 align-top leading-relaxed text-[#3f4760]">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function packLabel(value: string): string {
  return BUILD_PACKS.find((b) => b.value === value)?.label ?? value;
}

const deployMethodsTable = (
  <Table
    head={["Build method", "What it does", "Best for"]}
    rows={[
      ["Nixpacks (auto)", BUILD_PACKS.find((b) => b.value === "nixpacks")?.hint ?? "", "Most apps — Node.js, Python, PHP, Go, Ruby, Rust, Java, .NET"],
      ["Railpack (auto)", BUILD_PACKS.find((b) => b.value === "railpack")?.hint ?? "", "Projects that build cleanly with modern buildpack detection"],
      ["Static site", "Runs an optional build, then serves the output folder with a web server.", "HTML sites, Vite/React/Vue SPAs, Astro, Gatsby, docs sites"],
      ["Dockerfile", "Builds and runs the Dockerfile in your repository.", "Custom runtimes, unusual dependencies, full control over the image"],
    ]}
  />
);

export const DOC_PAGES: Record<string, DocPageContent> = {
  "": {
    title: "Tattah Cloud documentation",
    description: "Everything you need to deploy websites, APIs and full-stack apps on Tattah Cloud — from your first deploy to custom domains, databases and billing.",
    body: (
      <>
        <P>
          Tattah Cloud is a Ghanaian app platform by Tattah Technologies. You connect a Git repository, pick what kind of app you are deploying, and Tattah Cloud builds,
          hosts and serves it over HTTPS — billed in cedis by card or MoMo through Paystack.
        </P>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href="/docs/quickstart" className="card hover-card block">
            <div className="font-display text-[16px] font-bold text-[#07080c]">Quickstart →</div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5d657a]">Deploy your first app in five steps.</p>
          </Link>
          <Link href="/docs/app-types" className="card hover-card block">
            <div className="font-display text-[16px] font-bold text-[#07080c]">Supported app types →</div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5d657a]">Next.js, Vite, Astro, Node, Python, PHP, Go, Ruby, Dockerfiles and more.</p>
          </Link>
          <Link href="/docs/deployment-settings" className="card hover-card block">
            <div className="font-display text-[16px] font-bold text-[#07080c]">Deployment settings →</div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5d657a]">Ports, root and publish directories, commands, health checks and SPAs.</p>
          </Link>
          <Link href="/docs/domains-and-https" className="card hover-card block">
            <div className="font-display text-[16px] font-bold text-[#07080c]">Domains &amp; HTTPS →</div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5d657a]">Your free URL, custom domains and automatic certificates.</p>
          </Link>
        </div>

        <H2>How it works</H2>
        <OL>
          <li>
            <strong>Point at a repository.</strong> Pick one of your GitHub repos or paste any HTTPS Git URL (GitHub, GitLab, Bitbucket and more).
          </li>
          <li>
            <strong>Choose an app type.</strong> Pick a preset — or let Tattah Cloud read the repository and suggest one for you.
          </li>
          <li>
            <strong>We build and host it.</strong> Each app runs in its own container with its own HTTPS URL, logs and environment variables.
          </li>
          <li>
            <strong>Attach a domain and manage it.</strong> Add custom domains, connect a managed PostgreSQL database and redeploy whenever you change settings.
          </li>
        </OL>

        <H2>What&apos;s included</H2>
        <UL>
          <LI>Free <Code>*.apps.tattahtech.com</Code> subdomain with automatic HTTPS on every app.</LI>
          <LI>Static websites, single-page apps, full-stack frameworks, APIs and Dockerfiles.</LI>
          <LI>Build and runtime logs, environment variables and one-click redeploys.</LI>
          <LI>Managed PostgreSQL on the same private network as your apps.</LI>
          <LI>Teams, custom domains, daily database backups and email receipts on paid plans.</LI>
          <LI>Passkey sign-in, active session controls and login alerts to keep your account safe.</LI>
        </UL>

        <Note>
          Need a hand? Email <A href="mailto:info@tattahtech.com">info@tattahtech.com</A> or call <A href="tel:+233248252770">024 825 2770</A>. We reply within one business
          day.
        </Note>
      </>
    ),
  },

  quickstart: {
    title: "Quickstart",
    description: "Go from an empty dashboard to a live HTTPS app in a few minutes.",
    body: (
      <>
        <P>This walkthrough takes a repository and gets it running on Tattah Cloud with a live HTTPS URL.</P>

        <H2>1. Create your account</H2>
        <P>
          Sign up at <A href="/signup">/signup</A> with your email and a password, or with GitHub. Then open <strong>Settings</strong> and connect GitHub — this lets the app
          form list your repositories and unlocks private repositories.
        </P>

        <H2>2. Create a new app</H2>
        <P>
          From <A href="/dashboard">your dashboard</A>, choose <strong>New app</strong>. Give it a name and pick your repository:
        </P>
        <UL>
          <LI>
            <strong>My GitHub repositories</strong> — choose from the repos GitHub shares with us. The branch defaults to the repo&apos;s default branch.
          </LI>
          <LI>
            <strong>Paste a URL</strong> — paste any HTTPS Git URL, for example <Code>https://github.com/you/your-site.git</Code>.
          </LI>
        </UL>

        <H2>3. Choose what you are deploying</H2>
        <P>
          Tattah Cloud reads the repository root (and <Code>package.json</Code> when present) and highlights the app type that fits. You can also pick one yourself:
          Next.js, Vite/React/Vue SPA, Astro/Docusaurus, Gatsby, plain HTML, Node.js, Python, PHP/Laravel, Go, Ruby, Dockerfile or anything else.
        </P>
        <Note tone="tip">Sensible defaults are filled in for you — port, build method and output folder. You only need Advanced settings if your project needs something different.</Note>

        <H2>4. Create and deploy</H2>
        <P>
          Click <strong>Create app &amp; deploy</strong>. The app page shows live status — provisioning, deploying, then running — and streams the build output. When it
          finishes you get a URL like <Code>https://my-shop-a1b2.apps.tattahtech.com</Code>.
        </P>

        <H2>5. Going live</H2>
        <UL>
          <LI>
            <strong>Environment variables</strong> — add secrets and configuration on the app page. Changes redeploy the app automatically.
          </LI>
          <LI>
            <strong>Custom domains</strong> — attach your own domain on Starter and above. Add a DNS record, then add the domain in the app; HTTPS is issued automatically.
          </LI>
          <LI>
            <strong>Redeploys</strong> — click <strong>Redeploy</strong> any time after pushing new commits to your branch, or turn on <strong>Auto-deploy on push</strong> in
            Deployment settings so every push deploys automatically.
          </LI>
        </UL>

        <H3>Example: a Vite or React single-page app</H3>
        <Pre label="New app settings">{`App type: Vite / React / Vue SPA
Build method: Static site
Port: 80
Root directory: (blank)
Publish directory: dist
Single-page app (SPA): checked
Build command: (leave blank — detected)`}</Pre>
        <P>
          For a Create React App project the detected publish directory is <Code>build</Code>; for Vite it is <Code>dist</Code>. See <A href="/docs/app-types">Supported app types</A>{" "}
          and <A href="/docs/deployment-settings">Deployment settings</A> for the full list.
        </P>
      </>
    ),
  },

  "app-types": {
    title: "Supported app types",
    description: "The presets Tattah Cloud offers, what each one sets, and how automatic detection picks one for your repository.",
    body: (
      <>
        <P>
          Every new app starts from a preset that sets a build method, port and output folder for a kind of project. The preset is only a starting point — everything can
          be overridden in Advanced settings, both when creating the app and later on the app page.
        </P>

        <H2>Presets</H2>
        <Table
          head={["App type", "Build method", "Port", "Defaults"]}
          rows={APP_PRESETS.map((p) => [
            <span key="l">
              <strong className="text-[#07080c]">{p.label}</strong>
              <span className="mt-0.5 block text-[12px] text-[#5d657a]">{p.blurb}</span>
            </span>,
            packLabel(p.buildPack),
            String(p.port),
            p.publishDirectory
              ? `Publish ${p.publishDirectory}${p.isSpa ? " · SPA" : ""}`
              : p.dockerfileLocation
                ? `Dockerfile: ${p.dockerfileLocation}`
                : "Detected commands",
          ])}
        />

        <H2>Auto-detection</H2>
        <P>
          When you pick a GitHub repository, Tattah Cloud inspects the repository root and, if there is a <Code>package.json</Code>, its dependencies. You can rerun the
          check at any time with <strong>Auto-detect from repo</strong>.
        </P>
        <UL>
          <LI>
            <Code>next</Code> → <strong>Next.js</strong>; <Code>astro</Code> → <strong>Astro</strong>; <Code>gatsby</Code> → <strong>Gatsby</strong>.
          </LI>
          <LI>
            Vite, React Scripts, Angular and Vue CLI projects → <strong>Vite / React / Vue SPA</strong>, with the right publish directory and SPA mode.
          </LI>
          <LI>
            Express, Fastify, Koa, Hono, NestJS, SvelteKit or any other <Code>package.json</Code> → <strong>Node.js</strong>.
          </LI>
          <LI>
            <Code>requirements.txt</Code>, <Code>pyproject.toml</Code>, <Code>Pipfile</Code> or <Code>manage.py</Code> → <strong>Python</strong>; <Code>composer.json</Code>,{" "}
            <Code>artisan</Code> or <Code>index.php</Code> → <strong>PHP</strong>; <Code>go.mod</Code> → <strong>Go</strong>; <Code>Gemfile</Code> → <strong>Ruby</strong>.
          </LI>
          <LI>
            Just an <Code>index.html</Code> → <strong>Plain HTML website</strong>.
          </LI>
          <LI>
            A <Code>Dockerfile</Code> with no recognised project → <strong>Dockerfile</strong>. If both exist, the language preset wins and the Dockerfile is mentioned as a
            note — choose Dockerfile yourself if you prefer it.
          </LI>
        </UL>
        <Note>
          Detection is a suggestion. If your project is unusual — a custom build script, a different output folder, a non-standard port — pick the closest preset and adjust
          it in Advanced settings.
        </Note>

        <H2>Other languages and frameworks</H2>
        <P>
          Choose <strong>Anything else</strong> (Nixpacks auto-detection) for languages without a dedicated preset, such as Rust, Java/Kotlin or .NET. Nixpacks also detects
          most of these automatically. If your project needs system packages, a custom runtime or a specific base image, choose <strong>Dockerfile</strong> instead and add
          a Dockerfile that starts your app on a port.
        </P>
        <Note tone="warn">
          Docker Compose files are not supported as an app type yet. If your repository uses Compose, write a Dockerfile for the service you want to expose and set the app
          type to Dockerfile.
        </Note>

        <H2>Monorepos</H2>
        <P>
          If your app lives in a subfolder, set <strong>Root directory</strong> in Advanced settings — for example <Code>apps/web</Code>. Install, build and start commands,
          the Dockerfile path and the publish directory are all resolved from that folder. Open the <A href="/docs/deployment-settings">Deployment settings</A> guide for
          details.
        </P>
      </>
    ),
  },

  "deployment-settings": {
    title: "Deployment settings",
    description: "Build methods, ports, directories, commands and health checks — and how to change them after your app is created.",
    body: (
      <>
        <P>
          Deployment settings tell Tattah Cloud how to turn your repository into a running app. The defaults from your app type work for most projects; the rest of this
          page covers what each option does when you need to tune it.
        </P>

        <H2>Build methods</H2>
        {deployMethodsTable}

        <H2>Port</H2>
        <P>
          For container apps (Nixpacks, Railpack, Dockerfile), this is the port your app listens on inside the container. Tattah Cloud routes HTTPS traffic to it. Make
          sure your server binds to <Code>0.0.0.0</Code> and uses the port you set here.
        </P>
        <UL>
          <LI>
            Next.js and Node.js servers typically use <Code>3000</Code>.
          </LI>
          <LI>
            Flask, FastAPI, Django and Laravel typically use <Code>8000</Code>.
          </LI>
          <LI>
            Go and Ruby/Rails default to <Code>3000</Code> in the presets — change it if your app listens elsewhere or reads <Code>PORT</Code>.
          </LI>
          <LI>
            Static sites are always served on port <Code>80</Code>; the build does not need a port.
          </LI>
        </UL>

        <H2>Directories</H2>
        <H3>Root directory</H3>
        <P>
          The folder all commands run in. Leave blank for the repository root, or set a relative path such as <Code>apps/web</Code> for a monorepo.
        </P>
        <H3>Publish directory (static sites only)</H3>
        <P>
          The folder produced by your build that contains <Code>index.html</Code> and assets — <Code>dist</Code> for Vite/Astro, <Code>build</Code> for Create React
          App, <Code>public</Code> for Gatsby, or <Code>.</Code> for a plain HTML site with no build step.
        </P>
        <H3>Single-page app (SPA)</H3>
        <P>
          When enabled on a static site, every unknown route returns <Code>index.html</Code> instead of a 404. Turn this on for React, Vue, Svelte and other client-side
          routers so refreshing <Code>/dashboard</Code> still loads your app.
        </P>
        <H3>Dockerfile path (Dockerfile apps only)</H3>
        <P>
          Location of the Dockerfile relative to the root directory. The default is <Code>Dockerfile</Code>; use <Code>docker/prod.Dockerfile</Code> or similar if yours
          lives elsewhere.
        </P>

        <H2>Commands</H2>
        <UL>
          <LI>
            <strong>Install command</strong> — overrides the dependency install step, e.g. <Code>pnpm install --frozen-lockfile</Code>.
          </LI>
          <LI>
            <strong>Build command</strong> — overrides the build step, e.g. <Code>npm run build</Code> or <Code>yarn build</Code>.
          </LI>
          <LI>
            <strong>Start command</strong> — overrides how the container starts, e.g. <Code>node server.js</Code> or <Code>gunicorn app:app</Code>.
          </LI>
        </UL>
        <P>
          Leave a command blank to let the build method detect it. Static sites only use install and build commands; Dockerfile apps ignore all three and use the
          Dockerfile&apos;s own entrypoint.
        </P>

        <H2>Health check</H2>
        <P>
          Add a path such as <Code>/api/health</Code> that returns a 200 response when your app is ready. After deploy Tattah Cloud checks it and can restart containers
          that stop responding. Leave it blank if your app has no health endpoint — roots that require authentication or return redirects are not good health paths.
        </P>

        <H2>Auto-deploy on push</H2>
        <P>
          Turn on <strong>Auto-deploy on push</strong> in <strong>Deployment settings</strong> to deploy automatically whenever commits are pushed to the app&apos;s branch.
          For GitHub repositories, Tattah Cloud adds the webhook to your repository when your GitHub account is connected with admin access. If it can&apos;t add it
          automatically, copy the payload URL and secret shown on the app page into your repository&apos;s webhook settings (content type{" "}
          <Code>application/json</Code>, push events), then save.
        </P>

        <H2>Changing settings later</H2>
        <P>
          Open your app from the dashboard and go to <strong>Deployment settings</strong>. Change the app type or any field, then click <strong>Save &amp; redeploy</strong>.
          The new configuration is saved and a fresh deployment starts straight away. Environment variable changes also trigger a redeploy automatically.
        </P>
        <Note>
          The repository URL and branch are fixed when an app is created. To deploy a different repository or branch, create a new app. To deploy the latest commits from
          your current branch, click <strong>Redeploy</strong> — or turn on <strong>Auto-deploy on push</strong> above.
        </Note>
      </>
    ),
  },

  "environment-variables": {
    title: "Environment variables",
    description: "Add secrets and configuration at build time or runtime, and keep them out of your repository.",
    body: (
      <>
        <P>
          Environment variables are injected into your container when it builds or runs. Use them for database URLs, API keys, feature flags and anything that changes
          between local and production.
        </P>

        <H2>Adding variables during creation</H2>
        <P>
          Open <strong>Advanced settings</strong> on the New app form and use the Environment variables box. Add one <Code>KEY=VALUE</Code> per line:
        </P>
        <Pre label="Environment variables">{`DATABASE_URL=postgres://zo:secret@db.internal:5432/app
NODE_ENV=production
BUILD: NEXT_PUBLIC_API_URL=https://api.example.com
BUILD: VITE_API_URL=https://api.example.com`}</Pre>
        <P>
          Prefix a key with <Code>BUILD:</Code> to also make it available while the app is being built. Values are stored with the app and can be edited later.
        </P>

        <H2>Runtime vs build time</H2>
        <Table
          head={["When you need it", "Example", "Where to add it"]}
          rows={[
            ["Only while your app runs", "Database URLs, secret API keys, session secrets", "Runtime variable (no prefix)"],
            ["At runtime and during the build step", "Frontend public URLs baked into a bundle", "Prefix with BUILD: (or tick Build-time in the dashboard)"],
          ]}
        />
        <P>
          Frontend frameworks like Vite, Next.js, Create React App and Astro inline <Code>NEXT_PUBLIC_*</Code>, <Code>VITE_*</Code> and <Code>PUBLIC_*</Code> values at
          build time — mark those as build-time variables so they are present when the bundle is generated. Changing a variable is not enough on its own if the value was
          baked into a static build; the automatic redeploy after saving takes care of that.
        </P>

        <H2>Editing on the app page</H2>
        <P>
          Open your app and find the <strong>Environment variables</strong> section. Add a new key and value, edit an existing one or remove a key. Each change is applied to
          the app and triggers a new deployment, so keep the value ready before saving.
        </P>

        <H2>Connecting a database</H2>
        <OL>
          <li>Create a managed PostgreSQL database from the Databases page.</li>
          <li>Open the database once it is running and copy its connection string.</li>
          <li>
            Add it to your app as <Code>DATABASE_URL</Code> (or the variable your framework expects) and let the app redeploy.
          </li>
        </OL>
        <P>
          See <A href="/docs/databases">Managed PostgreSQL</A> for the full walkthrough.
        </P>

        <Note tone="warn">
          Never commit secrets to your repository. Anything stored in Git can be read by anyone with repo access, and public repos are visible to the world. Rotate a key
          immediately if you think it leaked.
        </Note>
      </>
    ),
  },

  "private-repos": {
    title: "Private repositories",
    description: "Deploy private GitHub repositories with automatically managed read-only deploy keys.",
    body: (
      <>
        <P>
          Tattah Cloud can build private GitHub repositories. You connect your GitHub account once, and for each private repo we add a read-only deploy key that is removed
          when you delete the app.
        </P>

        <H2>Connect GitHub</H2>
        <OL>
          <li>
            Open <A href="/dashboard/settings">Settings</A> and click <strong>Connect GitHub</strong> (or <strong>Reconnect GitHub</strong> if your access expired).
          </li>
          <li>Approve the request. Tattah Cloud uses the connection to list your repositories, check private repo details and manage deploy keys.</li>
          <li>Return to <strong>New app</strong> — your repositories now appear in the picker, with private ones labelled.</li>
        </OL>
        <Note>
          If Settings shows <strong>GitHub OAuth not configured</strong>, GitHub login has not been enabled on this installation yet. Use public repositories or contact
          support in the meantime.
        </Note>

        <H2>How deploy keys work</H2>
        <P>
          When you create an app from a private GitHub repository, Tattah Cloud generates a fresh SSH key pair for that app, registers the public key on the repository as a
          read-only deploy key, and gives the private key to the build server. The key can clone the repository but cannot push to it or read your other repos.
        </P>
        <UL>
          <LI>Each app gets its own key, so deleting one app does not affect any other.</LI>
          <LI>Deleting the app removes its deploy key from GitHub automatically.</LI>
          <LI>Reconnecting GitHub later does not break existing apps — their keys live on the repository, not in your GitHub token.</LI>
        </UL>

        <H2>Permissions required</H2>
        <P>
          GitHub only lets repository administrators add deploy keys. Your connected GitHub account needs <strong>admin access</strong> to the private repository. If you
          only have write or read access, ask an admin to create the app — or to grant you admin for that repository.
        </P>

        <H2>Private repos on other hosts</H2>
        <P>
          Deploy keys are managed for GitHub only. Private GitLab and Bitbucket repositories are not supported through the repo picker yet; public repositories on any
          HTTPS host work with <strong>Paste a URL</strong>.
        </P>
      </>
    ),
  },

  troubleshooting: {
    title: "Troubleshooting",
    description: "Fix common build and runtime problems using logs, ports, publish directories and health checks.",
    body: (
      <>
        <P>
          Most failed deploys fall into one of a few categories. Start with the error on the app page and the <strong>Build &amp; runtime logs</strong> section — it shows
          the latest build output followed by recent container logs.
        </P>

        <H2>Build failed</H2>
        <UL>
          <LI>
            <strong>Wrong root directory</strong> — in a monorepo the build cannot find your project files. Set the Root directory to the app&apos;s folder in Deployment
            settings.
          </LI>
          <LI>
            <strong>Missing or wrong lockfile</strong> — a <Code>package-lock.json</Code> with a different package manager than your project (pnpm/yarn) can fail the
            install. Set an explicit Install command, or commit the lockfile for the manager you use.
          </LI>
          <LI>
            <strong>Build command fails</strong> — run the same command locally first; type errors and missing build-time variables are common. Add build-time variables
            with the <Code>BUILD:</Code> prefix (or mark them as build-time in the dashboard).
          </LI>
          <LI>
            <strong>Unsupported runtime version</strong> — Nixpacks reads your project&apos;s version hints (for example <Code>engines</Code> in <Code>package.json</Code>)
            or a <Code>nixpacks.toml</Code>. Pin a supported version in the repo.
          </LI>
        </UL>

        <H2>App deployed but the URL shows 502 or Bad Gateway</H2>
        <P>
          The build succeeded but traffic could not reach your server. The usual cause is a port mismatch.
        </P>
        <UL>
          <LI>
            Make sure the app listens on the same port set in Deployment settings (for example <Code>3000</Code> or <Code>8000</Code>).
          </LI>
          <LI>
            Bind to <Code>0.0.0.0</Code>, not <Code>127.0.0.1</Code> / <Code>localhost</Code>, so the container can receive traffic from outside.
          </LI>
          <LI>
            Check the Start command if your framework does not use a standard start script.
          </LI>
          <LI>
            Open the runtime logs for startup errors — missing environment variables and database connection failures show up there.
          </LI>
        </UL>

        <H2>Static site shows a 404 or blank page</H2>
        <UL>
          <LI>
            <strong>404 on every page</strong> — the Publish directory does not match your build output. Check the log for where files were written and set it to{" "}
            <Code>dist</Code>, <Code>build</Code>, <Code>out</Code> or <Code>.</Code> as appropriate.
          </LI>
          <LI>
            <strong>404 only when refreshing a route</strong> — enable <strong>Single-page app (SPA)</strong> in Deployment settings.
          </LI>
          <LI>
            <strong>Blank page with JavaScript errors in the browser console</strong> — a build-time variable such as <Code>VITE_API_URL</Code> is missing. Add it as a
            build-time variable and redeploy.
          </LI>
        </UL>

        <H2>Health check fails during deploy</H2>
        <UL>
          <LI>Make sure the path returns HTTP 200 without authentication, e.g. <Code>/api/health</Code>.</LI>
          <LI>Check that the app is fully started before the check times out; slow-starting apps may need a simpler endpoint.</LI>
          <LI>Remove the health check path temporarily to confirm whether it is the only blocker.</LI>
        </UL>

        <H2>Private repo errors</H2>
        <UL>
          <LI>
            <strong>We couldn&apos;t find that repository</strong> — the repo is private and GitHub is not connected, or your account lost access. Reconnect GitHub in
            Settings.
          </LI>
          <LI>
            <strong>You need admin access</strong> — deploy keys require repository admin rights. Ask an admin to create the app.
          </LI>
          <LI>
            <strong>GitHub connection expired</strong> — click Reconnect GitHub in Settings, then try again.
          </LI>
        </UL>

        <H2>Still stuck?</H2>
        <P>
          Open a ticket from the Support page in your dashboard and include the app name, the time of the failure and the last lines of the build log. We will take a look —
          see <A href="/docs/support">Support &amp; status</A>.
        </P>
      </>
    ),
  },

  "domains-and-https": {
    title: "Domains & HTTPS",
    description: "Use your free app URL and attach custom domains with automatic Let's Encrypt certificates.",
    body: (
      <>
        <P>Every app gets a free HTTPS URL as soon as it first deploys. Paid plans can also attach your own domain names.</P>

        <H2>Your free URL</H2>
        <P>
          Each app is published at <Code>https://&lt;subdomain&gt;.&lt;app-domain&gt;</Code> — for example <Code>https://my-shop-a1b2.apps.tattahtech.com</Code>. The URL is
          generated from the app name when you create the app and is shown in a <strong>Live URL</strong> box on the app page, ready to copy. HTTPS is handled by Traefik
          with Let&apos;s Encrypt and renews automatically.
        </P>

        <H2>Custom domains by plan</H2>
        <Table
          head={["Plan", "Custom domains"]}
          rows={[
            ["Trial", "Not included"],
            ["Starter", String(PLANS.starter.customDomains)],
            ["Pro", String(PLANS.pro.customDomains)],
            ["Team", String(PLANS.team.customDomains)],
          ]}
        />
        <P>You can attach the same domain to a different app by removing it from the first app, then adding it to the new one.</P>

        <H2>Adding a custom domain</H2>
        <OL>
          <li>
            Copy the target shown on your app page&apos;s <strong>Custom domains</strong> section — your app&apos;s <Code>&lt;subdomain&gt;.&lt;app-domain&gt;</Code>{" "}
            address, or the server IP <Code>184.196.254.1</Code>.
          </li>
          <li>
            At your DNS provider, create a <Code>CNAME</Code> record for the domain (for example <Code>www.myshop.com</Code>) pointing to{" "}
            <Code>&lt;subdomain&gt;.&lt;app-domain&gt;</Code>. If your provider does not allow CNAME at the apex (root) domain, use an <Code>ALIAS</Code>/
            <Code>ANAME</Code> record if available, or an <Code>A</Code> record pointing to <Code>184.196.254.1</Code>.
          </li>
          <li>Wait for DNS to resolve (often a few minutes, sometimes up to a few hours).</li>
          <li>
            Enter the domain in the <strong>Custom domains</strong> form on the app page and click <strong>Add domain</strong>.
          </li>
        </OL>
        <P>
          HTTPS is requested automatically once DNS points at Tattah Cloud. If the certificate does not appear within a few minutes of DNS resolving, remove and re-add
          the domain, and double-check that the CNAME/A record has no extra proxy or conflicting record.
        </P>

        <H2>www and apex</H2>
        <P>
          Tattah Cloud does not merge <Code>myshop.com</Code> and <Code>www.myshop.com</Code> automatically. Add the hostname you want to serve as a custom domain (you can
          add both if your plan allows it), and configure a redirect at your DNS provider or host if you want one to forward to the other.
        </P>

        <Note>
          Adding or removing a domain updates the app&apos;s routing without a rebuild. Removing a domain stops traffic on it immediately — keep the DNS record until you
          are sure you no longer need it.
        </Note>
      </>
    ),
  },

  databases: {
    title: "Managed PostgreSQL",
    description: "Create a one-click PostgreSQL database on the same private network as your apps and connect it with an environment variable.",
    body: (
      <>
        <P>
          Tattah Cloud runs managed PostgreSQL instances next to your apps. They are created, backed up and restarted from the dashboard, with no database server to
          install or patch yourself.
        </P>

        <H2>Availability by plan</H2>
        <Table
          head={["Plan", "Databases", "Daily backups"]}
          rows={[
            ["Trial", String(PLANS.trial.databases), "—"],
            ["Starter", String(PLANS.starter.databases), "Not included"],
            ["Pro", String(PLANS.pro.databases), "Included"],
            ["Team", String(PLANS.team.databases), "Included"],
          ]}
        />

        <H2>Create a database</H2>
        <OL>
          <li>
            Open <A href="/dashboard/databases">Databases</A> from the dashboard sidebar.
          </li>
          <li>
            Enter a name (for example <Code>shop-prod</Code>) in <strong>New PostgreSQL database</strong> and click <strong>Create database</strong>.
          </li>
          <li>Wait for the status to become running. The page refreshes automatically while it is being created.</li>
          <li>Open the database to copy its connection string and credentials.</li>
        </OL>

        <H2>Connect an app</H2>
        <OL>
          <li>Copy the connection string shown on the database page.</li>
          <li>
            Open your app and add it under <strong>Environment variables</strong> as <Code>DATABASE_URL</Code> (or the variable name your framework uses).
          </li>
          <li>The app redeploys with the new variable. Run your migrations as part of your build or start command if needed.</li>
        </OL>
        <Pre label="Example">{`DATABASE_URL=postgres://zo:your-password@your-db-host:5432/app`}</Pre>
        <P>
          Use the exact connection string from the database page — do not guess hostnames or ports. If your app supports SSL and the string includes an SSL mode, keep it
          as provided.
        </P>

        <H2>Backups</H2>
        <P>
          On Pro and Team plans, databases include daily automated backups with a 14-day local retention. From the database page you can review backup schedules and start a
          backup immediately before risky changes such as migrations.
        </P>

        <H2>Stopping and deleting</H2>
        <P>
          The database page lets you stop or start the instance and delete it. Deleting a database permanently removes its data and volumes — take a backup first if you
          might need the data again. Deleting an app never deletes your databases.
        </P>

        <Note tone="warn">Keep database credentials out of source control. Treat the connection string as a secret and rotate it if it is ever exposed.</Note>
      </>
    ),
  },

  "team-and-billing": {
    title: "Team & billing",
    description: "Plans, prices, seats, team roles, Paystack payments in cedis and how trials and referrals work.",
    body: (
      <>
        <H2>Plans</H2>
        <Table
          head={["Plan", "Monthly", "Annual", "Apps", "Seats", "Per-app resources", "DBs"]}
          rows={PAID_PLANS.map((code) => {
            const p = PLANS[code];
            return [
              <span key="n">
                <strong className="text-[#07080c]">{p.name}</strong>
                <span className="mt-0.5 block text-[12px] text-[#5d657a]">{p.tagline}</span>
              </span>,
              `₵${p.priceGhs}`,
              `₵${p.annualGhs}`,
              String(p.apps),
              String(p.seats),
              `${p.memoryMb} MB · ${p.cpus} vCPU`,
              String(p.databases),
            ];
          })}
        />
        <P>
          Every paid plan starts with a <strong>7-day free trial</strong>: 1 app, 512 MB RAM, GitHub account required, no card needed. Annual billing gives you two months
          free. Custom domains are limited per plan (Starter 1, Pro 5, Team 20); Team also gets dedicated node placement.
        </P>

        <H2>Paying</H2>
        <P>Payments are processed by Paystack in Ghana cedis. From Billing &amp; plan you can pay by card or by MoMo:</P>
        <UL>
          <LI>
            <strong>Card</strong> — automatic renewal each month or year. You can cancel auto-renew at any time; your plan stays active until the end of the paid period.
          </LI>
          <LI>
            <strong>MoMo</strong> — a monthly payment link is sent to your account for renewal. Pay it before the due date to keep apps online.
          </LI>
        </UL>
        <P>
          When a renewal is not paid, the workspace enters a grace period and then is suspended — apps and databases stop so resources are not consumed. Pay the outstanding
          balance to restore them; configuration, environment variables and data are kept.
        </P>

        <H2>Upgrades and downgrades</H2>
        <P>
          Change plans from Billing &amp; plan. Higher plans unlock more apps, seats, custom domains, databases, resources and backups. If you downgrade, make sure your usage
          fits within the new plan&apos;s limits before renewing.
        </P>

        <H2>Referrals</H2>
        <P>
          Your workspace has an invite/referral link in <A href="/dashboard/settings">Settings</A>. When someone signs up with your link and makes their first payment,
          your workspace receives <strong>GHS 50 in credit</strong>.
        </P>

        <H2>Team</H2>
        <P>
          Invite teammates from the <A href="/dashboard/team">Team</A> page using their email address. Seats depend on your plan: Starter 1, Pro 3, Team 10.
        </P>
        <Table
          head={["Role", "Can do"]}
          rows={[
            ["Owner", "Everything, including billing, workspace settings and deleting the workspace."],
            ["Admin", "Create and manage apps, databases, domains, environment variables, team invites and support tickets."],
            ["Member", "View apps, logs and resources in the workspace; cannot change deployment or billing settings."],
          ]}
        />
        <P>Pending invites expire automatically, and an invited email must be used when creating the account to accept the invite.</P>
      </>
    ),
  },

  security: {
    title: "Account security",
    description: "Passkeys, passwords, password reset, active sessions and login alerts on Tattah Cloud.",
    body: (
      <>
        <P>
          Tattah Cloud supports passkeys (Face ID, Touch ID, Windows Hello and security keys), passwords, GitHub sign-in and email password resets. Manage all of them from{" "}
          <A href="/dashboard/settings">Settings</A> → <strong>Security</strong>.
        </P>

        <H2>Passkeys</H2>
        <P>
          A passkey lets you sign in with your device instead of typing a password. It is stored on your device (or synced through iCloud Keychain / Google Password
          Manager), never sent to Tattah Cloud, and cannot be phished.
        </P>
        <OL>
          <LI>
            Go to <strong>Settings → Security → Passkeys</strong> and give the passkey a name such as <em>iPhone</em> or <em>Work laptop</em>.
          </LI>
          <LI>
            Click <strong>Add a passkey</strong> and approve the prompt on your device.
          </LI>
          <LI>
            On the login page, click <strong>Sign in with a passkey</strong>. Enter your email first if the device holds passkeys for more than one account.
          </LI>
        </OL>
        <UL>
          <LI>
            <strong>Synced</strong> means the passkey is backed up across your devices (for example iCloud or Google). <strong>This device</strong> means it is bound to
            the device that created it.
          </LI>
          <LI>Passkeys can be removed individually from Settings → Security.</LI>
          <LI>If your account has no password yet (you joined with GitHub), your last passkey cannot be removed until you set a password.</LI>
        </UL>

        <H2>Passwords</H2>
        <UL>
          <LI>Passwords must be at least 8 characters. Use a unique password you do not reuse elsewhere — a password manager helps.</LI>
          <LI>
            Change your password from <strong>Settings → Security → Change password</strong>. You need your current password; changing it signs out all other devices.
          </LI>
          <LI>Signed up with GitHub and have no password? Use <strong>Set a password</strong> to add email and password sign-in to the same account.</LI>
        </UL>

        <H2>Forgot password</H2>
        <OL>
          <LI>
            On the <A href="/login">login page</A>, click <strong>Forgot password?</strong>
          </LI>
          <LI>Enter your account email. If the address has an account, we send a one-time reset link that expires after one hour.</LI>
          <LI>Open the link, choose a new password and sign in. The link works once, and resetting signs out every existing session.</LI>
        </OL>
        <Note>
          For your protection the request page always shows the same message whether or not an account exists. If the email does not arrive within a few minutes, check your
          spam folder. If password reset email is not available on this installation, contact support to recover your account.
        </Note>

        <H2>Active sessions</H2>
        <P>
          <strong>Settings → Security → Active sessions</strong> lists every signed-in browser with its device, sign-in method, IP address and last activity. Click{" "}
          <strong>Revoke</strong> to sign out a single device, or <strong>Sign out all other devices</strong> if you signed in somewhere you no longer trust. If you
          don&apos;t recognise a session, revoke it and change your password.
        </P>

        <H2>Login notifications and alerts</H2>
        <P>
          When email delivery is enabled, Tattah Cloud emails you about new sign-ins to your account. You can turn login notification emails on or off in{" "}
          <strong>Settings → Security → Email notifications</strong>. Security alerts for password changes, password resets and passkey additions or removals are always
          sent and cannot be turned off.
        </P>

        <H2>Account hygiene</H2>
        <UL>
          <LI>Add more than one way to sign in — for example a password plus a passkey — so losing one device never locks you out.</LI>
          <LI>Review active sessions after signing in on shared or public computers, and log out when finished.</LI>
          <LI>Use the GitHub connection only with an account protected by two-factor authentication.</LI>
          <LI>Contact support immediately if you see sign-ins or changes you do not recognise.</LI>
        </UL>
      </>
    ),
  },

  support: {
    title: "Support & status",
    description: "Open a support ticket, check platform status and reach the Tattah Technologies team.",
    body: (
      <>
        <P>Tattah Cloud is built and supported in Accra by Tattah Technologies. When something goes wrong, we are easy to reach.</P>

        <H2>Support tickets</H2>
        <OL>
          <LI>
            Open <A href="/dashboard/support">Support</A> in your dashboard.
          </LI>
          <LI>Create a ticket with a clear subject, category and priority.</LI>
          <LI>
            Reply in the ticket thread — the conversation and any updates from our team stay together in one place. You can reopen or follow up until the issue is
            resolved.
          </LI>
        </OL>
        <P>
          The fastest way to get a deployment fixed is to include the app name, what changed, and the last lines of the build or runtime log from the app page.
        </P>

        <H2>Direct contact</H2>
        <UL>
          <LI>
            Email: <A href="mailto:info@tattahtech.com">info@tattahtech.com</A>
          </LI>
          <LI>
            Phone / WhatsApp: <A href="tel:+233248252770">024 825 2770</A>
          </LI>
          <LI>Address: Accra, Ghana</LI>
        </UL>
        <P>We reply within one business day. For urgent production outages, create a high-priority ticket and call us.</P>

        <H2>Platform status</H2>
        <P>
          The <A href="/status">System status</A> page shows the current state of the platform — API, deployments, databases and incidents. When there is planned maintenance
          or a known issue, we post it there as soon as we have confirmed it.
        </P>

        <H2>Before you write in</H2>
        <UL>
          <LI>
            Check the <A href="/docs/troubleshooting">Troubleshooting</A> guide for build failures, 502 errors, static-site 404s and private repo problems.
          </LI>
          <LI>Try a fresh redeploy to rule out a transient build issue.</LI>
          <LI>Note the exact time (Ghana time) the issue started and anything you changed just before.</LI>
        </UL>
      </>
    ),
  },
};

export function getDocPage(slug: string): DocPageContent | null {
  return DOC_PAGES[slug] ?? null;
}
