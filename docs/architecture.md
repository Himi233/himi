# Architecture

Himi is a server-rendered personal website frontend. It is a standalone project: all public pages render on demand in Node, while a separate `himi-api` service owns persistent data and authentication. This document describes the current code boundaries; tests enforce the most important ones.

## Runtime model

- **Full-site SSR.** Astro is configured with `output: "server"` and the `@astrojs/node` standalone adapter. HTML pages are never prerendered. Only explicitly opt-in static endpoints (`robots.txt`, `shell-styles/[sheet].css.ts`, `widget-data/[name].json.ts`) use `prerender = true`.
- **Build output.** `pnpm build` writes browser assets to `dist/client/` and the Node entry point to `dist/server/entry.mjs`. The app serves static files from `dist/client` and renders pages from `dist/server`.
- **Node BFF.** Browsers interact with this origin only. The Node layer validates input, calls `himi-api` from the server, and passes `Set-Cookie` headers through. Cookies and credentials are explicit adapter inputs; they are never stored in process-level singletons.
- **Production binding.** The Node server listens on `127.0.0.1` behind a reverse proxy. Production configuration rejects a non-loopback `HOST`.

## Source layout

```text
src/
  pages/                    route shells, 404/500 pages, static endpoints
  middleware.ts             request ID, service wiring, locale, guards, security headers
  host/                     composition root (runtime.ts, services.ts)
  modules/<name>/
    domain/                 models, pure rules, ports.ts when the module has an external boundary
    application/            services, pages/*.astro, Svelte islands in components/
    infrastructure/         port adapters and DTO/domain/error mapping
    index.ts                public exports and assembly factory (required with infrastructure)
  shared/
    ui/                     layouts, atoms, molecules, organisms, shell scripts, media helpers
    infrastructure/http/    HttpClient built on ky
    contracts/              self-contained cross-module types and constants
  crosscutting/             i18n, logger, error, guards, content, site/theme runtime
  generated/                content snapshots and image manifest (ignored, never edited)
  styles/                   global.css and app/** tokens, font faces, Markdown styles
  assets/fonts/             bundled font files
build/integration/          Astro integration for fonts and icon collections (build only)
scripts/                    content sync, image generation, font check, docs check
tests/unit/                 Vitest suites and the minimal content fixture
```

`src/` may contain only `assets`, `crosscutting`, `generated`, `host`, `modules`, `pages`, `shared` and `styles`; top-level files are limited to `env.d.ts` and `middleware.ts`. Removed compatibility directories and aliases must not be reintroduced.

## Dependency rules

The architecture test asserts these directions:

```text
pages → modules/<name>/application → modules/<name>/domain
                                   → shared/contracts
                                   → crosscutting (shared helpers used by orchestration)
modules/<name>/infrastructure → modules/<name>/domain + shared/infrastructure + crosscutting
modules/<name>/index.ts       → public factory for composition
host → RuntimeDependencies + module index.ts factories + shared/infrastructure/http
```

- **Only infrastructure makes outbound HTTP requests.** `shared/infrastructure` and module `infrastructure` own that responsibility. Only `src/shared/infrastructure/http/` may import `ky`.
- **Ports exist only where there is a real boundary.** When a module needs an external service or a replaceable data source, it declares an interface in `domain/ports.ts`. Application factories receive the port as a constructor parameter. Infrastructure implements it, maps wire DTOs to domain types and maps failures; it must not leak transport errors to pages.
- **Composition happens in `host/`.** Module factories instantiate ports and inject them into application services. Modules with an `infrastructure/` directory must also expose `domain/ports.ts` and `index.ts`. Pages read `Astro.locals.services` and never construct adapters. Static-content or pure-rule modules do not invent empty ports.
- **No framework DI for server services.** Do not use Svelte `setContext`/`getContext` as a container. `createServices(env, overrides)` is called per request; request data such as the request ID is passed explicitly.
- **Cross-module imports** go through `shared/contracts` or a module's `index.ts`. Deep imports into another module's application/domain/infrastructure are forbidden.
- **Self-contained contracts.** `shared/contracts` contains types and constants only; it must not import modules, infrastructure, crosscutting or host.
- **Build code stays out of runtime.** `build/integration/**` serves only the Astro build; `src/**` must not import it.
- **UI boundary.** Browser components never read server-only state or call HTTP directly. Requests go through page actions/route handlers and application services.
- **Single icon implementation.** `shared/ui/atoms/Icon.svelte` is the only icon component; icon collections are generated locally at build time, with no runtime Iconify API calls.

## Request lifecycle

1. The reverse proxy terminates TLS and forwards dynamic requests to Node on `127.0.0.1:4321`; static asset paths may be served directly from `dist/client/`.
2. `src/middleware.ts` creates a request ID (a UUID), places it on `locals.requestId`, adds the `X-Request-Id` response header, and calls `createServices(process.env, { requestId })`.
3. The middleware resolves `locale` from `Accept-Language` (`zh-CN` by default, `en` optional), evaluates route guards, and calls `next()`. It then adds `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers.
4. The route shell in `src/pages/` renders a module page inside `shared/ui/layouts/AppLayout.astro`. Home, articles, tools and about each have their own module page. Home and about read typed content through ports; tools builds a view model for its Svelte catalog; articles shows an empty state until the API is available.
5. Public pages send `Cache-Control: no-cache`. `/healthz/` returns JSON with `no-store`. Unmatched routes use `404.astro`; unhandled errors use `500.astro` with fixed localized copy and no stack traces or internal addresses.

Locale dictionaries live in `src/crosscutting/i18n/dictionaries/{zh-CN,en}.ts`. `translate(locale, key)` and `translator(locale)` are the only translation entry points. Every key must exist in both languages.

## HTTP client and outbound pipeline

`src/shared/infrastructure/http/client.ts` wraps `ky` and is the single HTTP implementation. `createHttpClient` returns `request` and `get`.

- **Per-upstream policy.** `upstream: HttpUpstreamPolicy` provides `name`, `timeoutMs`, `retryLimit` and `retryableStatusCodes`. Defaults are 8 seconds and two retries. Only `GET`/`HEAD` are retried; retryable statuses are `408`, `429`, `500`, `502`, `503`, `504` and network failures. Timeouts are not retried. `POST`, `PUT`, `PATCH` and `DELETE` are never retried.
- **Order of operations.** Prepare the request and `X-Request-Id` header → execute with upstream policy (or resolve a mock) → normalize the response/error → emit a redacted log line.
- **Request ID.** An explicit `X-Request-Id` header wins; otherwise the per-call `requestId`, the client-bound BFF request ID, or none is used. The selected ID is forwarded on the request and included in the log metadata.
- **Authentication.** Adapters pass required headers such as `Cookie` or `Authorization` explicitly. The shared client performs no global credential injection and does not persist cookies.
- **Errors.** `ApiError` carries `kind` (`http`, `network`, `timeout`, `parse`, `mock`), status and an optional `ProblemDetails`. `204` returns `undefined`. Missing JSON on a successful response is a parse error. Messages are for server diagnostics only; `expose` is always `false`.
- **Redacted logging.** When a `Logger` is supplied, the client logs only upstream name, method, normalized path, outcome, mode, duration, request ID, status and error kind. It never logs headers, query values, request bodies or response bodies. A logging failure never changes the request result.
- **Mock mode.** `HIMI_API_MOCK=true` bypasses the network. Handlers are keyed by `"METHOD /path"` (for example `"GET /health"`). A missing handler produces `ApiError { kind: "mock", status: 503 }`.
- **No heavy middleware stack.** There is no global circuit breaker, rate limiter or generic hook registry. Add a policy to this client only when a concrete requirement exists; module-specific mapping stays in the adapter.

The application depends on a domain port, not on `HttpClient`. Tests for application services use in-memory fakes; HTTP tests inject `fetchImpl` or mock handlers and never touch the network.

## Content and images

### Content sync

The content directory is the single source of truth. The default is `../himi-content`, overridable with `CONTENT_DIR` or `--content-dir`. Do not hand-edit generated files:

- `src/generated/content/{config,data}/*.json` and `documents.json`
- `src/crosscutting/site/generated-user-config.ts`
- `public/assets/**`, `public/content/**` copied from the content directory

`scripts/content/pipeline.mjs` implements validation, mapping and manifest generation; `sync.mjs` is the CLI. `dev`, `check`, `test` and `build` invoke the sync first; `start` does not.

- **Configuration whitelist:** `config/site.yaml`, `profile.yaml`, `projects.yaml`, `skills.yaml`, `music.yaml` and `footer.html`. Defaults are deep-merged with the source (objects merge recursively, arrays replace). Unknown keys, unknown config files, wrong types, duplicate categories or duplicate names fail the sync.
- **Data modules:** `data/*.ts` for skills, projects, music, timeline, anime, compass, devices, friends and games. Node's native type stripping loads them without executing arbitrary third-party code; validated data is serialized as JSON.
- **Documents:** `content/**/*.md` becomes `documents.json`, keyed by the POSIX path relative to `content/`. `content/spec/about.md` is required.
- **Resources:** `assets/**` maps to `public/assets/**` (URL `/assets/...`); non-Markdown files under `content/` map to `public/content/**`. Relative document asset URLs that escape `content/` resolve to an empty string.
- **Manifest:** `manifest.json` records a schema version, source digest, item counts and file list. A later sync removes public files that are no longer produced and refuses to overwrite unrelated existing files.
- **Checks:** `content:validate` is read-only. `content:check` fails when generated files differ from the source. CI uses `tests/fixtures/content`; a real content checkout is required for a production build with personal content.

### Static images

`scripts/images/build-static-images.mjs` uses `sharp` to generate responsive WebP/AVIF variants from materialized `public/assets/images/**` into `public/media/images/**`. It also writes `src/generated/images/manifest.ts`. Both outputs are ignored and regenerated by `dev`, `check`, `test`, `build` and the standalone `images:build` script.

`shared/ui/media/static-images.ts` resolves image sets through `getStaticImageSet(src, widths)`. The manifest provides fallback URLs, WebP/AVIF candidates and dimensions. Unknown images fall back to their original URL. The app does not use `getImage` or expose `/_image`.

The image profiles are defined in the script's `sourceProfiles`: banners use `1280/1600/1920` on desktop and `640/828/1080` on mobile (WebP + AVIF); avatars `128/256/384/512`; music covers `64/128`; article covers `320/480/640` (WebP). `og-cover` images are skipped.

### Static endpoints and deployment handoff

`shell-styles/[sheet].css.ts`, `widget-data/[name].json.ts` and `robots.txt.ts` are build-time static files under `dist/client`. A reverse proxy should serve `/media/`, `/shell-styles/`, `/widget-data/`, `/robots.txt`, `/sitemap-*.xml`, `/favicon/` and content assets directly with appropriate caching, and forward everything else to Node. If a new runtime `.xml`, `.json` or `.txt` route is added, update the proxy rule that distinguishes static suffixes from SSR routes.

## Errors, logging and security baseline

- `AppError` is the shared error base (`code`, `status`, `expose`); `ApiError` extends it.
- `createLogger({ level })` emits JSON lines with `{ time, level, message, meta? }`. Callers must never pass cookies, tokens, passwords, raw request bodies or unnecessary personal data in `meta`.
- Error pages use localized fixed copy and never reveal stack traces, internal addresses or configuration.
- Security headers are applied centrally by middleware. Auth/session validation, CSRF, CSP and protected-route `noindex` rules belong to the future authentication and administration work; they are not implemented yet.
- Client storage is limited to UI preferences such as appearance and display settings. No session or sensitive data is stored in browser storage.
- CI is verification-only: install with a frozen lockfile, documentation hygiene, check, tests, then build. There is no deployment workflow. Supply-chain checks run as separate GitHub workflows (CodeQL, dependency review).

## Extending a module

1. Agree on the API contract before code; add shared request/response types or constants to `src/shared/contracts/` if they cross boundaries. Wire DTOs stay in `infrastructure/`.
2. Create `src/modules/<name>/`:
   - `domain/`: entities, value objects, validation and rules; add `domain/ports.ts` when the module needs an external capability.
   - `infrastructure/`: implement ports with the shared `HttpClient` when HTTP is needed; map DTOs and errors. Omit it for pure static or rule-based modules.
   - `application/`: services created by factories that accept ports; `pages/*.astro`; `components/` for stateful islands; no infrastructure or HTTP imports.
   - `index.ts`: public exports and assembly factory when infrastructure exists. Do not export adapters for deep use by other modules.
3. Wire the factory in `src/host/services.ts` using `RuntimeDependencies`, and add the service to `Services`.
4. Add a thin route shell under `src/pages/`. Pass request-specific values explicitly from middleware/service factories.
5. Add both locale strings. Register guards in `src/crosscutting/guards/guards.ts` when a route needs protection.
6. Add Vitest coverage for rules, adapters/services and route behavior. Run `pnpm check`, `pnpm test`, `pnpm build`, and `pnpm docs:check` when documentation changes.
7. Update this document and `docs/development.md` when structure, configuration or commands change.

## Current boundaries

Implemented: public home, article empty state, tools catalog, about page, shared shell, bilingual rendering, static content/image pipeline, health endpoint, SSR deployment model and infrastructure tests.

Not implemented: article list/detail/pagination backed by the API, custom permalinks, tool management/search, account and authentication, admin/RBAC pages, server-backed music state, search, RSS, categories/tags, comments, CSP, rate limiting and end-to-end browser tests. These belong to future product work; the frontend currently avoids fabricating data for them.
