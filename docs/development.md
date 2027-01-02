# Development guide

## Setup

Requirements: Node.js 26.13.0 (or newer within the `>=26.13.0` engine range) and pnpm 11.28.2.

```bash
pnpm install
cp .env.example .env   # optional; adjust HOST, PORT and HIMI_API_BASE_URL if needed
```

On Windows PowerShell, use `pnpm.cmd` in place of `pnpm` and set environment variables with `$env:NAME = "value"`.

The repository includes a small content fixture for development and tests. Run with it unless you have the companion content checkout:

```bash
# POSIX shell
CONTENT_DIR=tests/fixtures/content pnpm dev

# Windows PowerShell
$env:CONTENT_DIR = "tests/fixtures/content"
pnpm.cmd dev
```

Without `CONTENT_DIR`, content sync looks for `../himi-content`. A real content directory must follow the layout documented in [architecture.md](architecture.md#content-and-images). `pnpm dev` starts Astro on `http://127.0.0.1:4321` after syncing content and generating images.

## Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Sync content, generate images, start Astro dev server |
| `pnpm check` | Sync/generate inputs, run `astro check` and `biome check .` |
| `pnpm test` | Run Vitest once; tests inject fetch mocks and do not use the network |
| `pnpm build` | Build `dist/client/` and `dist/server/`; finish with the font check |
| `pnpm start` | Start the built server from `dist/server/entry.mjs`, loading `.env` when present |
| `pnpm content:sync` | Validate and materialize content |
| `pnpm content:validate` | Validate content without writing |
| `pnpm content:check` | Fail when generated content differs from source |
| `pnpm images:build` | Generate responsive image variants and the image manifest |
| `pnpm fonts:check` | Check emitted WOFF2 assets and the font budget |
| `pnpm docs:check` | Scan tracked text files for machine-specific paths, private network details and credential patterns |
| `pnpm lint` | Run Biome checks |
| `pnpm format` | Format with Biome |
| `pnpm test:watch` | Run Vitest in watch mode (still starts by syncing content) |

`dev`, `check`, `test` and `build` run the content sync and image build first. `start` does not regenerate anything, so run `pnpm build` first. Generated directories (`src/generated`, `public/assets`, `public/content`, `public/media` and the generated site config) are ignored by Git and must not be edited.

## Running the production build locally

```bash
pnpm build
HOST=127.0.0.1 PORT=4321 node dist/server/entry.mjs
```

Then open `http://127.0.0.1:4321/` or check:

```bash
curl -s -o /dev/null -w 'home=%{http_code}\n' http://127.0.0.1:4321/
curl -s http://127.0.0.1:4321/healthz/
curl -s -o /dev/null -w 'tools=%{http_code}\n' http://127.0.0.1:4321/tools/
curl -s -o /dev/null -w 'old_projects=%{http_code}\n' http://127.0.0.1:4321/projects/
```

Use `curl.exe` in Windows PowerShell if `curl` is aliased to `Invoke-WebRequest`. In production, bind to loopback and put a TLS-terminating reverse proxy in front. Configure the proxy to serve emitted static files directly and forward page requests to Node.

## Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Must remain loopback when `NODE_ENV=production` |
| `PORT` | `4321` | Integer from 1 to 65535 |
| `HIMI_API_BASE_URL` | `http://127.0.0.1:8080` | `http` or `https`; trailing slashes are removed |
| `HIMI_API_MOCK` | `false` | Accepts `true/false`, `1/0`, `yes/no`, `on/off` |
| `NODE_ENV` | `development` | Production enables `info` log level and loopback validation |
| `CONTENT_DIR` | `../himi-content` | Build-time content directory |

Configuration is read once at startup by `src/host/runtime.ts`; restart the Node process after changing runtime settings. Keep `.env` local; `.env.example` documents supported variables.

## Tests and quality gates

`tests/unit/` contains Vitest suites covering configuration, i18n, guards, the HTTP client, architecture boundaries, content sync, static images, Markdown rendering, page modules and shell behaviors. Key invariants:

- top-level source layout, module public factories and startup-only host composition;
- application/domain do not import infrastructure, HTTP or `ky`;
- application use cases depend on `application/ports.ts` rather than content sources or site configuration;
- only `shared/infrastructure/http` imports `ky`;
- all public pages use the shared `AppLayout`;
- `src/**` does not import build integration code.

HTTP tests must inject `fetchImpl` or mock handlers. When adding behavior, extend the relevant suite instead of weakening existing assertions. Architecture and docs checks are part of normal changes, not optional cleanup.

The CI workflow `.github/workflows/ci.yml` runs for pushes to `main`, pull requests targeting `main` and manual dispatches:

1. `pnpm install --frozen-lockfile`
2. `pnpm docs:check`
3. `pnpm check`
4. `pnpm test`
5. `pnpm build`

It uses the fixture content directory and never deploys. Pull request dependency review and CodeQL run in separate workflows. Dependabot proposes dependency updates; review lockfile changes and generated notices before merging.

Known accepted risk: nine Dependabot alerts remain for transitive `domutils` and `css-what` copies pulled in by `svgo` 2.8.4 (through `microbundle`/`rollup-plugin-postcss`) and `svgo` 4.1.0 (through Astro). The patched lines require incompatible ESM-major upgrades of those tools; do not add unsafe overrides. Re-check when Astro and the build toolchain allow those upgrades.

## Content and images

- To change the content schema, update `scripts/content/pipeline.mjs`, validation/types, the output consumers, tests and [architecture.md](architecture.md#content-and-images).
- To add an image profile or content path, update `scripts/images/build-static-images.mjs`, page width call sites, tests and the architecture document.
- Don't commit copied real content into fixtures. `tests/fixtures/content` is synthetic, minimal and deterministic.
- Run `pnpm content:validate` when changing content and `pnpm content:check` when you need to confirm the materialized output matches the source.

## Static endpoints

`shell-styles/[sheet].css.ts`, `widget-data/[name].json.ts` and `robots.txt.ts` export `prerender = true`; they are generated into `dist/client/`. Do not apply `prerender` to regular pages without a deliberate change to the SSR architecture. Reverse-proxy templates must statically serve these prefixes and excluded suffixes. Confirm `/robots.txt` and a generated shell stylesheet request return 200 after a build.

## CI and repository automation

- `ci.yml`: validation only (see above).
- `content-validate.yml`: reusable `workflow_call` workflow exposing the content validation command to a content repository. Public checkouts require no token for their own repository; cross-repository callers must grant access explicitly.
- `codeql.yml`: static analysis for JavaScript/TypeScript on pushes, pull requests and a weekly schedule.
- `dependency-review.yml`: flag newly introduced high-severity vulnerable dependencies in pull requests.

Node scripts are ESM (`.mjs`). Keep imports and generated paths deterministic, avoid network calls in checks, and never write secrets or full request/response bodies to logs.

## Workflow for changes

1. Open a focused branch and make the complete change set, including tests and docs.
2. Run the relevant gates together: `pnpm docs:check`, `pnpm check`, `pnpm test`, `pnpm build` (plus content-only checks when relevant).
3. Inspect `git status` and `git diff --check`; do not commit generated output, `.env`, logs or tool caches.
4. Open a pull request. Wait for green checks before merging. Keep changes reviewable; avoid unrelated rewrites in a module migration.
5. Do not add deployment automation. Releases are manual and must remain independent of CI.

## Licensing and attribution

When adding a dependency, font, icon set, image or copied code, record its source and license in `THIRD_PARTY_NOTICES.md` and, when required, copy the license text into `LICENSES/`. In particular, do not describe third-party assets as MIT simply because this repository is MIT; check their actual terms. `@fancyapps/ui` uses its own commercial license and needs special attention for commercial deployments.

## Troubleshooting

- **Wrong Node version or missing Astro executable:** confirm `node --version` is 26.13.0 and reinstall dependencies.
- **`CONFIG_INVALID`:** check `PORT` is an integer in range, `HIMI_API_BASE_URL` is `http(s)`, boolean variables are recognized values, and production `HOST` is loopback.
- **Port already in use:** identify and stop the conflicting local process; do not expose a different port publicly.
- **Content sync fails:** read the reported file/key path and compare it with the schema in [architecture.md](architecture.md#content-and-images). Use the fixture to distinguish a content problem from a code problem.
- **Peer dependency warnings:** TypeScript is pinned to 6.x for compatibility; runtime and build dependencies are exact-pinned. Review lockfile changes explicitly.
- **Old routes return 404:** `/projects/` and `/skills/` are not routes. Browse `/tools/` and `/about/#skills` instead.
