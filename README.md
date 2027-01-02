# Himi

[![CI](https://github.com/Himi233/himi/actions/workflows/ci.yml/badge.svg)](https://github.com/Himi233/himi/actions/workflows/ci.yml)
[简体中文](README.zh-CN.md)

Himi is the frontend of a personal website. Every public page is rendered on the server with Astro, interactive pieces are Svelte islands, and the Node server acts as a BFF for the separate `himi-api` backend. Content and images are validated and materialized before the app runs.

## Highlights

- **Full-site SSR** — `output: "server"` with the `@astrojs/node` standalone adapter; pages are never prerendered.
- **Explicit boundaries** — pages are thin route shells; one-file use cases depend on application ports, local implementations live in infrastructure, and the host assembles modules once at startup. Only the shared HTTP folder imports `ky`.
- **Composable shell** — navigation, banners, sidebars, music controls, search, display settings, lightboxes and Swup transitions share one UI implementation.
- **Local-first assets** — content, fonts and icons are bundled or generated at build time. No third-party analytics or runtime font/icon CDNs.
- **Two languages** — interface copy and content pages render in `zh-CN` or `en` from the request's `Accept-Language`.
- **A minimal, verifiable pipeline** — dependency versions are pinned, CI checks Astro, TypeScript, Biome, Vitest and the production build, and documentation has a hygiene check.

## Tech stack

Astro 7 · Svelte 5 · TypeScript 6 (strict) · Tailwind CSS 4 · `ky` 2 · `markdown-it` · `sharp` · Vitest · Biome

## Requirements

- Node.js **≥ 26.13.0** (CI uses 26.13.0)
- pnpm **11.28.2**

## Quick start

```bash
git clone https://github.com/Himi233/himi.git
cd himi
pnpm install

# Run with the minimal test content fixture (POSIX shell)
CONTENT_DIR=tests/fixtures/content pnpm dev

# Windows PowerShell
$env:CONTENT_DIR = "tests/fixtures/content"
pnpm dev
```

The dev server listens on `http://127.0.0.1:4321`. Copy `.env.example` to `.env` to override runtime settings. With no `CONTENT_DIR`, the sync scripts look for a sibling content checkout at `../himi-content`; any directory following the same layout works. See [Content and images](#content-and-images).

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Sync content, build images, start the Astro dev server |
| `pnpm check` | Sync generated inputs, run `astro check` and `biome check .` |
| `pnpm test` | Run the Vitest suite (no network access) |
| `pnpm build` | Produce `dist/client/` and `dist/server/`, then check generated font assets |
| `pnpm start` | Start the built SSR server (`dist/server/entry.mjs`), loading `.env` if present |
| `pnpm content:sync` | Validate and materialize the content directory |
| `pnpm content:validate` | Validate content without writing files |
| `pnpm content:check` | Validate and fail if generated content differs from the source |
| `pnpm images:build` | Generate responsive WebP/AVIF variants and the image manifest |
| `pnpm fonts:check` | Verify shipped WOFF2 files and the font budget |
| `pnpm docs:check` | Check repository text for private machine data or credentials |
| `pnpm lint` / `pnpm format` | Run Biome checks / apply formatting |

Generated content, images, build output and `.env` are ignored by Git. Do not edit materialized files by hand.

## Routes

| Route | Description |
| --- | --- |
| `/` | Home page: banner, profile introduction and latest-articles section (empty until the articles API exists) |
| `/archive/` | Article archive (empty state; the article list API is not implemented yet) |
| `/tools/` | Tool catalog rendered from the `projects` content configuration, with client-side category filtering |
| `/about/` | Server-rendered Markdown page with a skills section at `/about/#skills` |
| `/healthz/` | JSON health check |
| `/robots.txt` | Prerendered at build time |
| `/sitemap-index.xml`, `/sitemap-0.xml` | Generated at build time |
| `/shell-styles/<sheet>.css`, `/widget-data/<name>.json` | Prerendered shell assets |
| `/media/images/**` | Build-generated responsive images |

`/projects/` and `/skills/` intentionally have no routes and return 404. Account, admin, article detail and management pages are not implemented in this frontend yet.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Node listen address. In production it must be `127.0.0.1`. |
| `PORT` | `4321` | Node listen port (1–65535). |
| `HIMI_API_BASE_URL` | `http://127.0.0.1:8080` | Base URL of the upstream `himi-api`; server-side use only. |
| `HIMI_API_MOCK` | `false` | When `true`, requests are answered by registered in-memory handlers instead of the network. |
| `NODE_ENV` | `development` | Set to `production` for production validation and log levels. |
| `CONTENT_DIR` | `../himi-content` | Build-time content directory; can also be passed as `--content-dir`. |

Runtime settings are read once at startup; restart the Node process after changing them. The Node server is expected to sit behind a reverse proxy that terminates TLS and serves static assets.

## Content and images

`himi-content` (or any equivalent content directory) is the single source of truth. The sync pipeline validates and writes generated snapshots into ignored directories, and copies public assets:

- Configuration whitelist: `config/site.yaml`, `profile.yaml`, `projects.yaml`, `skills.yaml`, `music.yaml` and `footer.html`.
- Data modules under `data/*.ts` for skills, projects, music, timeline, anime, compass, devices, friends and games; typed TypeScript is loaded with Node's native type stripping and serialized to JSON.
- Markdown under `content/**/*.md` (with `content/spec/about.md` required) becomes `documents.json`. Other files in `content/` and `assets/` are copied to `public/content/` and `public/assets/`.
- Images are then pre-generated by `sharp` into multiple WebP/AVIF widths under `public/media/images/`, with a manifest for the UI helpers. Pages do not use Astro's on-demand `/_image` endpoint.
- CI and unit tests use the small, non-personal fixture in [`tests/fixtures/content`](tests/fixtures/content).

See [docs/architecture.md](docs/architecture.md#content-and-images) for mappings, validation rules and supported image profiles.

## Architecture

```text
src/
  pages/                 Astro route shells and static endpoints
  middleware.ts          Request ID, services, locale, guards, security headers
  host/                  Composition root, startup singleton, request context
  modules/<name>/        domain › application/ports + use-cases + components › pages · infrastructure implementations
  shared/                UI shell, HTTP client, contracts
  crosscutting/          i18n, logging, errors, guards, content access, site/theme runtime
  generated/             Ignored build inputs (content, image manifest)
  styles/                Global CSS entry and semantic tokens
  assets/fonts/          Bundled fonts
build/integration/       Build-time Astro integration (fonts, icons), not imported at runtime
scripts/                 Content sync, image generation, font and docs checks
```

Dependency direction is enforced by tests. Read [docs/architecture.md](docs/architecture.md) before changing module boundaries, and [docs/development.md](docs/development.md) for local workflows and CI. Business modules start with the short module brief described under “Extending a module” in the architecture document.

## Starting business work

Before starting a business module, read [`AGENTS.md`](AGENTS.md), [`docs/architecture.md`](docs/architecture.md) (especially “Extending a module”), and [`docs/development.md`](docs/development.md). Read them alongside the team's product requirements baseline, API contract and infrastructure handover, which are maintained outside this repository. The minimum module brief covers use cases, domain rules and data ownership, application ports and implementations, shared contract/API changes, pages and guards, persistence/migrations and rollback, and tests. Agree the API contract before changing code.

## Contributing, security and license

- Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).
- Report vulnerabilities privately — see [SECURITY.md](SECURITY.md).
- Project code is released under the [MIT License](LICENSE) © 2026 Himi233.
- The active shared UI shell (`src/shared/ui/`) and the visual design are inspired by and derived from **Shirone** (MIT). Third-party packages, fonts and icon sets keep their own licenses. The frozen `himi-web` repository is a historical reference only, not a runtime dependency. See [NOTICE.md](NOTICE.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [`LICENSES/`](LICENSES/). In particular, `@fancyapps/ui` is **not** MIT-licensed; review its terms before commercial use.
